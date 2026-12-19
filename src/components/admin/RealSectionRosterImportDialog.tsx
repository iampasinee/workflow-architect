import { useRef, useState, type FormEvent } from 'react';
import type { Course, Section } from '../../types';
import type { AcademicState } from '../../types/academic';
import { classGroupsForCohort } from '../../services/academicState';
import { api, AuthError } from '../../services/realApi';
import { directoryMessage } from '../../services/realDirectory';
import { loadRoster, rosterPath } from '../../services/realRoster';
import { rosterHeader } from '../../services/rosterImport';
import { getAdmissionYearOptions } from '../../utils/academicYear';
import { periodSelectClass } from '../common/AcademicPeriodFields';
import { ImportFilePicker } from '../common/ImportFilePicker';
import { Modal } from '../common/Modal';
import { AcademicCascadeView, emptyAcademicSelection } from './AcademicCascade';

type Row = {
  line: number; studentCode: string; fullName: string; email: string; status: string; errorCode: string | null;
};
type Preview = { reviewToken: string; sourceDigest: string; rows: Row[] };
type Result = { created: number; enrolled: number };
const labels: Record<string, string> = {
  NEW_VALID: 'สร้างข้อมูลนักศึกษาและเพิ่มเข้าตอนเรียน',
  ELIGIBLE: 'พร้อมเพิ่ม',
  EXISTING_MEMBERSHIP: 'อยู่ในตอนเรียนแล้ว',
  DUPLICATE_IN_FILE: 'แถวซ้ำในไฟล์',
};
const template = '\uFEFF' + rosterHeader.join(',') + '\r\n1,6709999990011,s6709999990011@email.kmutnb.ac.th,สมชาย ตัวอย่าง\r\n';
const primary = 'rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';

export function RealSectionRosterImportDialog({ course, section, csrf, academicState, onClose, onChanged }: {
  course: Course;
  section: Section;
  csrf: string;
  academicState?: AcademicState;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [academic, setAcademic] = useState(emptyAcademicSelection);
  const [year, setYear] = useState('');
  const [group, setGroup] = useState('');
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<Preview>();
  const [result, setResult] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const id = section.id!;
  const path = rosterPath(id) + '/imports';
  const hasScope = Boolean(academic.majorId && year);
  const ready = file && (!academicState || hasScope || !academic.majorId && !year);
  const invalid = preview?.rows.filter(row => row.errorCode).length ?? 0;
  const additions = preview?.rows.filter(row => row.status === 'ELIGIBLE' || row.status === 'NEW_VALID').length ?? 0;

  function invalidate() {
    setPreview(undefined);
    setError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || !file || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      if (preview) {
        const { reviewToken, sourceDigest } = preview;
        setResult(await api<Result>(path + '/commit', { csrf, body: { reviewToken, digest: sourceDigest } }));
        onChanged();
        return;
      }
      const { section: latest } = await loadRoster(id);
      const form = new FormData();
      form.set('file', file);
      if (academicState && hasScope) {
        form.set('majorId', academic.majorId);
        form.set('admissionYear', year);
        if (group) form.set('classGroupId', group);
      }
      setPreview(await api<Preview>(path + '/preview', { csrf, body: form, version: latest.version }));
    } catch (failure) {
      setPreview(undefined);
      setError(!academicState && failure instanceof AuthError && failure.code === 'IMPORT_FORMAT_UNSUPPORTED'
        ? 'กรุณาเลือกไฟล์ CSV' : directoryMessage(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <Modal isOpen busy={busy} onClose={onClose} title="นำเข้ารายชื่อเข้าตอนเรียน" maxWidth="4xl">
    <form className="space-y-4" onSubmit={submit}>
      <p className="text-sm font-semibold">{course.courseCode} — {course.courseName} · ตอนเรียนที่ {section.sectionNo}</p>
      {result ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
        {academicState && `สร้างข้อมูลนักศึกษา ${result.created} คน · `}เพิ่มสมาชิก {result.enrolled} คน
      </p> : <>
        {academicState && <fieldset disabled={busy} className="space-y-2 rounded-xl border border-slate-200 p-3">
          <legend className="text-sm font-semibold">ข้อมูลวิชาการสำหรับนักศึกษาใหม่</legend>
          <p className="text-xs text-slate-600">เลือกสาขาวิชาและปีที่เข้าศึกษาเมื่อต้องการสร้างข้อมูลนักศึกษาใหม่จากไฟล์นี้</p>
          <AcademicCascadeView academicState={academicState} value={academic}
            onChange={next => { setAcademic(next); setGroup(''); invalidate(); }} />
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold">ปีที่เข้าศึกษา<select value={year} className={periodSelectClass}
              onChange={event => { setYear(event.target.value); setGroup(''); invalidate(); }}>
              <option value="">เลือกปีที่เข้าศึกษา</option>{getAdmissionYearOptions().map(value => <option key={value}>{value}</option>)}
            </select></label>
            <label className="text-xs font-semibold">กลุ่มเรียน (ถ้ามี)<select value={group} className={periodSelectClass}
              onChange={event => { setGroup(event.target.value); invalidate(); }}>
              <option value="">ไม่กำหนดกลุ่มเรียน</option>
              {classGroupsForCohort(academicState, academic.majorId, Number(year), true).map(item =>
                <option key={item.id} value={item.id}>{item.code}</option>)}
            </select></label>
          </div>
        </fieldset>}
        <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-600">{academicState
            ? 'CSV แบบ UTF-8, XLSX ชีตแรก หรือ PDF แบบตารางข้อความ สูงสุด 10 MB'
            : 'CSV แบบ UTF-8 สูงสุด 10 MB ใช้รหัสของนักศึกษาที่มีข้อมูลในระบบ'}</p>
          <a download="ตัวอย่างรายชื่อตอนเรียน.csv" className="block text-sm font-semibold text-blue-700 underline"
            href={'data:text/csv;charset=utf-8,' + encodeURIComponent(academicState ? template : 'student_id\r\n6709999990011\r\n')}>ดาวน์โหลดตัวอย่าง CSV</a>
          {academicState && <a download="ตัวอย่างรายชื่อตอนเรียน.xlsx" className="block text-sm font-semibold text-blue-700 underline"
            href={`${import.meta.env.BASE_URL}section-roster-template.xlsx`}>ดาวน์โหลดตัวอย่าง XLSX</a>}
          <ImportFilePicker label="เลือกไฟล์รายชื่อตอนเรียน" accept={academicState ? '.csv,.xlsx,.pdf' : '.csv'}
            fileName={file?.name ?? ''} busy={busy} onChoose={value => { setFile(value); invalidate(); }} />
        </section>
        {busy && <p role="status" className="text-sm">กำลังประมวลผลไฟล์</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {preview && <>
          <p className="text-sm" aria-live="polite">ทั้งหมด {preview.rows.length} แถว · พร้อมเพิ่ม {additions} คน · ข้อผิดพลาด {invalid} แถว</p>
          <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
            <table aria-label="ตัวอย่างรายชื่อตอนเรียน" className="w-full min-w-[480px] text-left text-xs">
              <thead className="sticky top-0 bg-slate-100"><tr>{['แถว', 'รหัสและชื่อ', 'อีเมล', 'ผลตรวจ'].map(label =>
                <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
              <tbody>{preview.rows.map(row => <tr key={row.line} className="border-t border-slate-200 [&>td]:p-2">
                <td className="font-mono">{row.line}</td><td><span className="font-mono">{row.studentCode}</span> {row.fullName}</td><td>{row.email || '—'}</td>
                <td className={row.errorCode ? 'text-red-700' : 'text-slate-700'}>{row.errorCode
                  ? directoryMessage(new AuthError(422, row.errorCode)) : labels[row.status]}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </>}
      </>}
      <div className="flex justify-end gap-2 border-t pt-3">
        {result ? <button type="button" className={primary} onClick={onClose}>เสร็จสิ้น</button> : <>
          <button type="button" className="rounded-xl px-4 py-2 text-sm font-semibold" disabled={busy} onClick={onClose}>ยกเลิก</button>
          {preview && <button type="button" className="rounded-xl border px-4 py-2 text-sm" disabled={busy} onClick={invalidate}>ตรวจไฟล์อีกครั้ง</button>}
          <button className={primary} disabled={busy || !ready || Boolean(preview && (invalid || !academicState && !additions))}>
            {preview ? 'ยืนยันนำเข้า' : 'ตรวจไฟล์'}</button>
        </>}
      </div>
    </form>
  </Modal>;
}
