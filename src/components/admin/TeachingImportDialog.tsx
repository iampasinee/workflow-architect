import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { readTeachingImport, reviewTeachingImport, teachingImportHeaders, type TeachingImportTable } from '../../services/teachingImport';
import type { CourseTerm } from '../../types/course';
import { Modal } from '../common/Modal';
import { ImportFilePicker } from '../common/ImportFilePicker';
import { AcademicYearSelect, SemesterSelect } from '../common/AcademicPeriodFields';
import { AcademicCascade, emptyAcademicSelection } from './AcademicCascade';

const labels = {
  EXISTING_COURSE_MATCH: 'รายวิชาเดิมตรงกัน',
  COURSE_IDENTITY_CONFLICT: 'ข้อมูลรายวิชาขัดแย้ง',
  UNKNOWN_COURSE: 'ยังไม่มีรายวิชา',
  NEW_SECTION: 'เปิดตอนเรียนใหม่',
  EXISTING_SECTION_MATCH: 'ตอนเรียนเดิมตรงกัน',
  DUPLICATE_IN_FILE: 'แถวซ้ำในไฟล์',
  SECTION_CONFLICT: 'ข้อมูลตอนเรียนขัดแย้ง',
  INVALID: 'ข้อมูลไม่ถูกต้อง',
};
const csv = '\uFEFF' + teachingImportHeaders.join(',') + '\r\n00123,รายวิชาตัวอย่าง,1,teacher@example.edu,assistant@example.edu\r\n';
const primary = 'rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';

export function TeachingImportDialog({ term, years, onClose }: { term: CourseTerm; years: number[]; onClose: () => void }) {
  const { courses, teachers, academicState, importTeachingAssignments } = useApp();
  const [period, setPeriod] = useState(term);
  const [createMissing, setCreateMissing] = useState(false);
  const [faculty, setFaculty] = useState(emptyAcademicSelection);
  const [table, setTable] = useState<TeachingImportTable | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ createdCourses: number; createdSections: number; skipped: number } | null>(null);
  const preview = useMemo(() => {
    if (!table) return { rows: [], proposed: new Map() };
    try { return reviewTeachingImport(table, courses, teachers, academicState, { ...period, createMissing, facultyId: faculty.facultyId }); }
    catch (error) { return { rows: [], proposed: new Map(), error: error instanceof Error ? error.message : 'ตรวจสอบไฟล์ไม่สำเร็จ' }; }
  }, [table, courses, teachers, academicState, period, createMissing, faculty.facultyId]);
  const newSections = preview.rows.filter((row) => row.sectionResult === 'NEW_SECTION').length;

  async function read(file?: File) {
    if (!file) return;
    setBusy(true);
    setError('');
    setTable(null);
    setFileName(file.name);
    try { setTable(await readTeachingImport(file)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'อ่านไฟล์ไม่สำเร็จ'); }
    finally { setBusy(false); }
  }

  function confirm() {
    if (!table || !preview.rows.length || preview.rows.some((row) => row.error)) return;
    const saved = importTeachingAssignments(table, { ...period, createMissing, facultyId: faculty.facultyId });
    if (saved.success) setResult({ createdCourses: saved.createdCourses ?? 0, createdSections: saved.createdSections ?? 0, skipped: saved.skipped ?? 0 });
    else setError(saved.error || 'นำเข้าแผนการสอนไม่สำเร็จ');
  }

  return <Modal isOpen maxWidth="4xl" busy={busy} title="นำเข้าแผนการสอน" onClose={onClose} footer={
    result ? <button type="button" onClick={onClose} className={primary}>เสร็จสิ้น</button> : <>
      <button type="button" onClick={onClose} disabled={busy} className="rounded-xl px-4 py-2 text-sm font-semibold">ยกเลิก</button>
      <button type="button" onClick={confirm} disabled={busy || !preview.rows.length || preview.rows.some((row) => row.error)} className={primary}>ยืนยันนำเข้าแผนการสอน</button>
    </>
  }>
    <div className="space-y-4">
      {result ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
        สร้าง {result.createdCourses} รายวิชา · เปิด {result.createdSections} ตอนเรียน · ข้าม {result.skipped} รายการ
      </p> : <>
        <div className="grid gap-2 sm:grid-cols-2">
          <AcademicYearSelect years={years} value={period.academicYear} onChange={(value) => setPeriod({ ...period, academicYear: Number(value) })} />
          <SemesterSelect value={period.semester} onChange={(value) => { if (value) setPeriod({ ...period, semester: value }); }} />
        </div>
        <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-600">ใช้ไฟล์ CSV แบบ UTF-8 หรือ XLSX ชีตแรก ขนาดไม่เกิน 10 MB และใช้รหัสวิชาแบบข้อความ</p>
          <div className="flex flex-wrap gap-3 text-sm font-semibold text-blue-700">
            <a download="ตัวอย่างแผนการสอน.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)} className="underline">ดาวน์โหลดตัวอย่าง CSV</a>
            <a download="ตัวอย่างแผนการสอน.xlsx" href={import.meta.env.BASE_URL + 'teaching-assignment-template.xlsx'} className="underline">ดาวน์โหลดตัวอย่าง XLSX</a>
          </div>
          <ImportFilePicker label="เลือกไฟล์แผนการสอน" accept=".csv,.xlsx" fileName={fileName} busy={busy} onChoose={(file) => { void read(file); }} />
        </section>
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={createMissing} onChange={(event) => setCreateMissing(event.target.checked)} /> อนุมัติสร้างรายวิชาที่ยังไม่มีในระบบ</label>
        {createMissing && <AcademicCascade depth={1} value={faculty} onChange={setFaculty} required />}
        {busy && <p role="status" className="text-sm">กำลังอ่านไฟล์…</p>}
        {(error || ('error' in preview && preview.error)) && <p role="alert" className="text-sm text-red-700">{error || ('error' in preview && preview.error)}</p>}
        {preview.rows.length > 0 && <>
          <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            {[
              ['รายการทั้งหมด', preview.rows.length], ['รายวิชาเดิมที่ตรงกัน', preview.rows.filter((row) => row.courseResult === 'EXISTING_COURSE_MATCH').length],
              ['รายวิชาใหม่ที่เสนอ', preview.proposed.size], ['ตอนเรียนใหม่', newSections],
              ['ตอนเรียนเดิมที่ข้าม', preview.rows.filter((row) => row.sectionResult === 'EXISTING_SECTION_MATCH').length],
              ['แถวซ้ำ', preview.rows.filter((row) => row.sectionResult === 'DUPLICATE_IN_FILE').length],
              ['อาจารย์ที่ระบุไม่ได้', preview.rows.filter((row) => row.unknownTeacher).length],
              ['ข้อมูลขัดแย้ง', preview.rows.filter((row) => row.courseResult === 'COURSE_IDENTITY_CONFLICT' || row.sectionResult === 'SECTION_CONFLICT').length],
              ['รายการที่ต้องแก้ไข', preview.rows.filter((row) => row.error).length],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-2 rounded-lg bg-slate-50 p-2"><dt>{label}</dt><dd className="font-bold">{value}</dd></div>)}
          </dl>
          <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
            <table aria-label="ตัวอย่างแผนการสอน" className="w-full min-w-[720px] text-left text-xs">
              <thead className="sticky top-0 bg-slate-100"><tr>{['แถว', 'รายวิชา', 'ตอนเรียน', 'ผู้สอนหลัก', 'ผู้สอนร่วม', 'ผลตรวจ'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
              <tbody>{preview.rows.map((row) => <tr key={row.line} className="border-t border-slate-200 [&>td]:p-2">
                <td>{row.line}</td><td><strong>{row.code}</strong><p>{row.name}</p><p className="text-slate-500">
                  {row.courseResult === 'UNKNOWN_COURSE' && row.sectionResult === 'NEW_SECTION' ? 'สร้างรายวิชาใหม่' : labels[row.courseResult]}
                </p></td>
                <td className="text-right tabular-nums">{row.sectionNumber || '—'}</td><td className="break-all">{row.primary || '—'}</td>
                <td className="break-all">{row.co.join('; ') || '—'}</td><td className={row.error ? 'text-red-700' : 'text-slate-700'}>{labels[row.sectionResult]}{row.error && <p>{row.error}</p>}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </>}
      </>}
    </div>
  </Modal>;
}
