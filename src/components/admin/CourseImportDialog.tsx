import { useId, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { courseCsvHeaders, reviewCourseImport, type CourseImportRow } from '../../services/courseImport';
import { readCsvFile } from '../../services/csvImport';
import { Modal } from '../common/Modal';
import { AcademicCascade, emptyAcademicSelection } from './AcademicCascade';

const template = '\uFEFF' + courseCsvHeaders.join(',') + '\r\nSAMPLE-101,รายวิชาตัวอย่าง\r\n';
const labels = {
  NEW_VALID: 'รายวิชาใหม่',
  EXISTING_MATCH: 'รายวิชาที่มีอยู่แล้ว',
  DUPLICATE_IN_FILE: 'รายการซ้ำในไฟล์',
  CONFLICT: 'ข้อมูลขัดแย้ง',
  INVALID: 'ข้อมูลไม่ถูกต้อง',
};

interface CourseImportDialogProps {
  onClose: () => void;
}

export function CourseImportDialog({ onClose }: CourseImportDialogProps) {
  const { academicState, courses, importCourses } = useApp();
  const fileInputId = useId();
  const [selection, setSelection] = useState(emptyAcademicSelection);
  const [table, setTable] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(null);

  const preview = useMemo((): { rows: CourseImportRow[]; error?: string } => {
    if (!table) return { rows: [] };
    try {
      return { rows: reviewCourseImport(table, courses, academicState, selection) };
    } catch (cause) {
      return { rows: [], error: cause instanceof Error ? cause.message : 'ตรวจสอบไฟล์ไม่สำเร็จ' };
    }
  }, [table, courses, academicState, selection]);
  const counts = preview.rows.reduce((totals, row) => {
    totals[row.status] += 1;
    return totals;
  }, { NEW_VALID: 0, EXISTING_MATCH: 0, DUPLICATE_IN_FILE: 0, CONFLICT: 0, INVALID: 0 });
  const invalidCount = counts.CONFLICT + counts.INVALID;
  const faculty = academicState.faculties.find((item) => item.id === selection.facultyId);
  const ready = !busy && preview.rows.length > 0 && !invalidCount;

  async function selectFile(file?: File) {
    if (!file) return;
    setTable(null);
    setError('');
    setFileName(file.name);
    setBusy(true);
    try {
      if (!/\.csv$/i.test(file.name)) throw new Error('กรุณาเลือกไฟล์ CSV (.csv)');
      setTable(await readCsvFile(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'อ่านไฟล์ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!ready || !table) return;
    const committed = importCourses(table, selection);
    if (committed.success) setResult({ created: committed.created ?? 0, skipped: committed.skipped ?? 0 });
    else setError(committed.error || 'นำเข้ารายวิชาไม่สำเร็จ');
  }

  return <Modal isOpen busy={busy} onClose={onClose} title="นำเข้ารายวิชา" maxWidth="4xl" footer={result
    ? <button type="button" onClick={onClose} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">เสร็จสิ้น</button>
    : <>
      <button type="button" disabled={busy} onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">ยกเลิก</button>
      <button type="button" disabled={!ready} onClick={confirm} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">
        {counts.NEW_VALID ? `ยืนยันเพิ่ม ${counts.NEW_VALID} รายวิชา` : 'ยืนยันผลตรวจรายวิชา'}
      </button>
    </>}>
    {result ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
      <p className="font-semibold">ตรวจรับรายวิชาเรียบร้อย</p>
      <p className="mt-1">เพิ่ม {result.created} รายวิชา · ข้าม {result.skipped} รายการ</p>
    </div> : <div className="space-y-5 text-left">
      <section className="space-y-3">
        <p className="text-sm font-semibold text-slate-800">เลือกคณะที่รับผิดชอบรายวิชาในไฟล์</p>
        <AcademicCascade value={selection} onChange={(next) => { setSelection(next); setError(''); }} depth={1} required />
      </section>
      <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold">ไฟล์รายวิชา</p>
        <p className="text-xs text-slate-600">ใช้ CSV แบบ UTF-8 ขนาดไม่เกิน 10 MB ระบุรหัสและชื่อวิชาตามหัวคอลัมน์ในไฟล์ตัวอย่าง</p>
        <a download="ตัวอย่างนำเข้ารายวิชา.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(template)} className="inline-block text-sm font-semibold text-blue-700 underline">ดาวน์โหลดไฟล์ตัวอย่าง CSV</a>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <input id={fileInputId} type="file" accept=".csv" disabled={busy} className="peer sr-only"
            onChange={(event) => { void selectFile(event.target.files?.[0]); event.target.value = ''; }} />
          <label htmlFor={fileInputId} className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600 peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
            เลือกไฟล์นำเข้ารายวิชา
          </label>
          <span className="break-all text-slate-600">{fileName || 'ยังไม่ได้เลือกไฟล์'}</span>
        </div>
      </section>
      {busy && <p role="status" className="text-sm">กำลังอ่านไฟล์…</p>}
      {(error || preview.error) && <p role="alert" className="text-sm text-red-700">{error || preview.error}</p>}
      {preview.rows.length > 0 && <section className="space-y-3">
        {faculty && <p className="text-xs text-slate-600">คณะที่รับผิดชอบ · {faculty.name}</p>}
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          {[
            ['จำนวนรายการทั้งหมด', preview.rows.length],
            [labels.NEW_VALID, counts.NEW_VALID],
            [labels.EXISTING_MATCH, counts.EXISTING_MATCH],
            [labels.DUPLICATE_IN_FILE, counts.DUPLICATE_IN_FILE],
            ['รายการที่ต้องแก้ไข', invalidCount],
          ].map(([label, count]) => <div key={label} className="flex justify-between gap-2 rounded-lg bg-slate-50 p-2"><dt>{label}</dt><dd className="font-bold">{count}</dd></div>)}
        </dl>
        {invalidCount > 0 && <p role="alert" className="text-sm text-red-700">กรุณาแก้ไข {invalidCount} รายการก่อนนำเข้า</p>}
        <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
          <table aria-label="ตัวอย่างรายวิชาที่นำเข้า" className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50"><tr>{['รายการ', 'รหัสวิชา', 'ชื่อวิชา', 'ผลตรวจ'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
            <tbody>{preview.rows.map(({ rowNumber, input, status, error: rowError }) => <tr key={rowNumber} className="border-t border-slate-200 [&>td]:p-2">
              <td>{rowNumber}</td><td className="break-all">{input.code || '—'}</td><td className="break-words">{input.name || '—'}</td>
              <td className={rowError ? 'text-red-700' : status === 'NEW_VALID' ? 'text-emerald-700' : 'text-slate-600'}>
                {labels[status]}{rowError && <div className="mt-1">{rowError}</div>}
              </td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>}
    </div>}
  </Modal>;
}
