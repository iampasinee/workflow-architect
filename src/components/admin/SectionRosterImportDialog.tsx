import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { classGroupsForCohort } from '../../services/academicState';
import { readRosterFile, rosterHeader } from '../../services/rosterImport';
import { sectionImportLabels, reviewSectionRosterImport } from '../../services/sectionRosterImport';
import { sectionIdOf } from '../../services/courseState';
import { getAdmissionYearOptions } from '../../utils/academicYear';
import type { Course, Section } from '../../types';
import { Modal } from '../common/Modal';
import { ImportFilePicker } from '../common/ImportFilePicker';
import { AcademicCascade, emptyAcademicSelection } from './AcademicCascade';
import { periodSelectClass } from '../common/AcademicPeriodFields';

const rosterTemplate = '\uFEFF' + rosterHeader.join(',') + '\r\n1,6709999990011,s6709999990011@email.kmutnb.ac.th,สมชาย ตัวอย่าง\r\n';

export function SectionRosterImportDialog({ course, section, onClose }: { course: Course; section: Section; onClose: () => void }) {
  const { courses, students, mockAuthUsers, academicState, importSectionRoster } = useApp();
  const [academic, setAcademic] = useState(emptyAcademicSelection);
  const [year, setYear] = useState('');
  const [group, setGroup] = useState('');
  const [table, setTable] = useState<string[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ created: number; enrolled: number } | null>(null);
  const sectionId = sectionIdOf(course.id, section);
  const preview = useMemo(() => {
    if (!table) return { rows: [] };
    try {
      return { rows: reviewSectionRosterImport(table, courses, students, mockAuthUsers, academicState, sectionId, {
        majorId: academic.majorId, admissionYear: Number(year), classGroupId: group || undefined,
      }) };
    } catch (cause) {
      return { rows: [], error: cause instanceof Error ? cause.message : 'ตรวจไฟล์ไม่สำเร็จ' };
    }
  }, [table, courses, students, mockAuthUsers, academicState, sectionId, academic.majorId, year, group]);
  const count = (status: keyof typeof sectionImportLabels) => preview.rows.filter((row) => row.status === status).length;
  const created = count('NEW_MASTER_AND_MEMBERSHIP');
  const enrolled = created + count('EXISTING_MASTER_NEW_MEMBERSHIP');

  async function read(file?: File) {
    if (!file) return;
    setBusy(true);
    setError('');
    setTable(null);
    setFileName(file.name);
    try { setTable(await readRosterFile(file)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'อ่านไฟล์ไม่สำเร็จ'); }
    finally { setBusy(false); }
  }

  function confirm() {
    if (!table || !preview.rows.length || preview.rows.some((row) => row.error)) return;
    const saved = importSectionRoster(sectionId, table, { majorId: academic.majorId, admissionYear: Number(year), classGroupId: group || undefined });
    if (saved.success) setResult({ created: saved.created ?? 0, enrolled: saved.enrolled ?? 0 });
    else setError(saved.error || 'นำเข้ารายชื่อไม่สำเร็จ');
  }

  return <Modal isOpen busy={busy} onClose={onClose} title="นำเข้ารายชื่อเข้าตอนเรียน" maxWidth="4xl" footer={
    result ? <button type="button" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white" onClick={onClose}>เสร็จสิ้น</button> : <>
      <button type="button" onClick={onClose} disabled={busy} className="rounded-xl px-4 py-2 text-sm font-semibold">ยกเลิก</button>
      <button type="button" disabled={busy || !preview.rows.length || preview.rows.some((row) => row.error)} onClick={confirm}
        className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">ยืนยันนำเข้า</button>
    </>
  }>
    <div className="space-y-4">
      <p className="text-sm font-semibold">{course.courseCode} — {course.courseName} · ตอนเรียนที่ {section.sectionNo}</p>
      {result ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">สร้างข้อมูลนักศึกษา {result.created} คน · เพิ่มสมาชิก {result.enrolled} คน</p> : <>
        <section className="space-y-2 rounded-xl border border-slate-200 p-3">
          <h3 className="text-sm font-semibold">ข้อมูลวิชาการสำหรับนักศึกษาใหม่</h3>
          <p className="text-xs text-slate-600">ระบุสาขาวิชาและปีที่เข้าศึกษาเมื่อมีรายชื่อใหม่ ระบบจะคงข้อมูลของนักศึกษาเดิม</p>
          <AcademicCascade value={academic} onChange={(next) => { setAcademic(next); setGroup(''); }} />
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold">ปีที่เข้าศึกษา<select aria-label="ปีที่เข้าศึกษา" value={year} onChange={(event) => { setYear(event.target.value); setGroup(''); }} className={periodSelectClass}>
              <option value="">เลือกปีที่เข้าศึกษา</option>{getAdmissionYearOptions().map((value) => <option key={value}>{value}</option>)}
            </select></label>
            <label className="text-xs font-semibold">กลุ่มเรียน (ถ้ามี)<select aria-label="กลุ่มเรียน" value={group} onChange={(event) => setGroup(event.target.value)} className={periodSelectClass}>
              <option value="">ไม่กำหนดกลุ่มเรียน</option>
              {classGroupsForCohort(academicState, academic.majorId, Number(year), true).map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}
            </select></label>
          </div>
        </section>
        <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-600">CSV แบบ UTF-8, XLSX ชีตแรก หรือ PDF แบบตารางข้อความ สูงสุด 10 MB</p>
          <a download="ตัวอย่างรายชื่อตอนเรียน.csv" className="block text-sm font-semibold text-blue-700 underline" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(rosterTemplate)}>ดาวน์โหลดตัวอย่าง CSV</a>
          <a download="ตัวอย่างรายชื่อตอนเรียน.xlsx" className="block text-sm font-semibold text-blue-700 underline" href={`${import.meta.env.BASE_URL}section-roster-template.xlsx`}>ดาวน์โหลดตัวอย่าง XLSX</a>
          <ImportFilePicker label="เลือกไฟล์รายชื่อตอนเรียน" accept=".csv,.xlsx,.pdf" fileName={fileName} busy={busy} onChoose={(file) => { void read(file); }} />
        </section>
        {busy && <p role="status" className="text-sm">กำลังอ่านไฟล์…</p>}
        {(error || preview.error) && <p role="alert" className="text-sm text-red-700">{error || preview.error}</p>}
        {preview.rows.length > 0 && <>
          <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            {[
              ['รายการทั้งหมด', preview.rows.length], ['ข้อมูลนักศึกษาใหม่', created], ['ข้อมูลนักศึกษาเดิมที่ตรงกัน', count('EXISTING_MASTER_NEW_MEMBERSHIP') + count('EXISTING_MEMBERSHIP')],
              ['สมาชิกใหม่', enrolled], ['สมาชิกเดิม', count('EXISTING_MEMBERSHIP')], ['แถวซ้ำ', count('DUPLICATE_IN_FILE')],
              ['ตัวตนขัดแย้ง', count('IDENTITY_CONFLICT')], ['ตอนเรียนขัดแย้ง', count('SECTION_CONFLICT')], ['ข้อมูลไม่ถูกต้อง', count('INVALID')],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-2 rounded-lg bg-slate-50 p-2"><dt>{label}</dt><dd className="font-bold">{value}</dd></div>)}
          </dl>
          <div className="max-h-64 overflow-auto rounded-xl border border-slate-200"><table aria-label="ตัวอย่างรายชื่อตอนเรียน" className="w-full min-w-[560px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-100"><tr>{['แถว', 'รหัสและชื่อ', 'อีเมล', 'ผลตรวจ'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
            <tbody>{preview.rows.map((row) => <tr key={row.line} className="border-t border-slate-200 [&>td]:p-2">
              <td>{row.line}</td><td>{row.studentCode} · {row.fullName}</td><td>{row.email}</td>
              <td className={row.error ? 'text-red-700' : 'text-slate-700'}>{sectionImportLabels[row.status]}{row.error && <p>{row.error}</p>}</td>
            </tr>)}</tbody>
          </table></div>
        </>}
      </>}
    </div>
  </Modal>;
}
