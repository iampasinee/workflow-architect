import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { importRowLabels, readRosterFile, reviewNewStudents, rosterHeader } from '../../services/rosterImport';
import { classGroupsForCohort } from '../../services/academicState';
import { getAdmissionYearOptions } from '../../utils/academicYear';
import { Modal } from '../common/Modal';
import { AcademicCascade, emptyAcademicSelection } from './AcademicCascade';

const example = [
  rosterHeader.join(','),
  '1,67-099999-9001-1,s6709999990011@email.kmutnb.ac.th,สมชาย ตัวอย่าง',
  '2,67-099999-9002-1,s6709999990021@email.kmutnb.ac.th,กมล ตัวอย่าง',
].join('\r\n');

export function StudentImportDialog({ onClose }: { onClose: () => void }) {
  const { students, mockAuthUsers, importStudents, academicState } = useApp();
  const [selection, setSelection] = useState(emptyAcademicSelection);
  const [year, setYear] = useState('');
  const [classGroupId, setClassGroupId] = useState('');
  const [filter, setFilter] = useState('');
  const [fileName, setFileName] = useState('');
  const [table, setTable] = useState<string[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preview = useMemo(() => {
    if (!table) return { rows: [], error: '' };
    try {
      return { rows: reviewNewStudents(table, students, mockAuthUsers, academicState, {
        majorId: selection.majorId, admissionYear: Number(year), classGroupId: classGroupId || undefined,
      }), error: '' };
    } catch (cause) {
      return { rows: [], error: cause instanceof Error ? cause.message : 'ตรวจสอบตารางไม่สำเร็จ' };
    }
  }, [table, students, mockAuthUsers, academicState, selection.majorId, year, classGroupId]);
  const groups = year && selection.majorId ? classGroupsForCohort(academicState, selection.majorId, Number(year), true) : [];
  const counts = preview.rows.reduce((totals, row) => {
    totals[row.status] += 1;
    return totals;
  }, { NEW_VALID: 0, EXISTING_MATCH: 0, DUPLICATE_IN_FILE: 0, IDENTITY_CONFLICT: 0, INVALID_ROW: 0, ADMISSION_YEAR_CONFLICT: 0 });
  const shownRows = preview.rows.filter((row) => !filter || (filter === 'errors' ? row.error : row.status === filter));
  const invalidCount = preview.rows.filter((row) => row.error).length;
  const ready = !busy && preview.rows.length > 0 && !invalidCount && selection.majorId && year;

  async function selectFile(file?: File) {
    if (!file) return;
    setTable(null);
    setError('');
    setFilter('');
    setFileName(file.name);
    setBusy(true);
    try {
      setTable(await readRosterFile(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'อ่านไฟล์ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!ready || !table) return;
    const result = importStudents(table, { majorId: selection.majorId, admissionYear: Number(year), classGroupId: classGroupId || undefined });
    if (result.success) onClose();
    else setError(result.error || 'นำเข้าไม่สำเร็จ');
  }

  return <Modal isOpen busy={busy} onClose={onClose} title="นำเข้านักศึกษาใหม่" maxWidth="4xl" footer={<>
    <button type="button" disabled={busy} onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">ยกเลิก</button>
    <button type="button" disabled={!ready} onClick={confirm} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">
      {counts.NEW_VALID ? `ยืนยันเพิ่มนักศึกษา ${counts.NEW_VALID} คน` : 'ยืนยันผลตรวจรายชื่อ'}
    </button>
  </>}>
    <div className="space-y-5 text-left">
      <section className="space-y-3">
        <p className="text-sm font-semibold text-slate-800">เลือกสาขาวิชาและปีที่เข้าศึกษาสำหรับทุกคนในไฟล์นี้</p>
        <AcademicCascade value={selection} onChange={(next) => {
          if (next.majorId !== selection.majorId) setClassGroupId('');
          setSelection(next);
        }} required />
        <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-slate-700">ปีที่เข้าศึกษา
          <select aria-label="ปีที่เข้าศึกษา" value={year} onChange={(event) => { setYear(event.target.value); setClassGroupId(''); }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="">เลือกปีที่เข้าศึกษา</option>
            {getAdmissionYearOptions().map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-700">กลุ่มเรียน
          <select aria-label="กลุ่มเรียน" value={classGroupId} onChange={(event) => setClassGroupId(event.target.value)} disabled={!groups.length} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-100">
            <option value="">ไม่กำหนดกลุ่มเรียน</option>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.code}</option>)}
          </select>
        </label>
        </div>
      </section>
      <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold">ไฟล์รายชื่อนักศึกษา</p>
        <p className="text-xs text-slate-600">ใช้ CSV แบบ UTF-8, Excel (.xlsx ชีตแรก) หรือ PDF แบบตารางข้อความ ขนาดไม่เกิน 10 MB เรียงคอลัมน์ตามตัวอย่าง รหัสนักศึกษามีขีดได้</p>
        <a download="ตัวอย่างนำเข้านักศึกษา.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + example)} className="inline-block text-sm font-semibold text-blue-700 underline">ดาวน์โหลดตัวอย่าง CSV</a>
        <input type="file" aria-label="เลือกไฟล์นำเข้านักศึกษา" accept=".csv,.xlsx,.pdf" disabled={busy} className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-2" onChange={(event) => { void selectFile(event.target.files?.[0]); event.target.value = ''; }} />
      </section>
      {busy && <p role="status" className="text-sm">กำลังอ่านไฟล์…</p>}
      {(error || preview.error) && <p role="alert" className="text-sm text-red-700">{error || preview.error}</p>}
      {preview.rows.length > 0 && <section className="space-y-2">
        <p className="break-all text-sm font-semibold">{fileName} · {preview.rows.length} รายชื่อ</p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
          {(Object.entries(importRowLabels) as [keyof typeof importRowLabels, string][]).map(([status, label]) => <div key={status} className="flex justify-between gap-2 rounded-lg bg-slate-50 p-2"><dt>{label}</dt><dd className="font-bold">{counts[status]}</dd></div>)}
        </dl>
        {invalidCount > 0 && <p role="alert" className="text-sm text-red-700">ต้องแก้ไข {invalidCount} แถว กรุณาตรวจข้อมูลในไฟล์และเงื่อนไขวิชาการที่เลือก</p>}
        <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">กรองผลตรวจ
          <select value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
            <option value="">ทุกแถว</option>
            <option value="errors">แถวที่ต้องแก้ไข</option>
            {Object.entries(importRowLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
        </label>
        <div className="max-h-64 overflow-auto rounded-xl border"><table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-slate-50"><tr>{['แถว', 'รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'อีเมล', 'ผลตรวจ'].map((label) => <th key={label} className="p-2">{label}</th>)}</tr></thead>
          <tbody>{shownRows.map((row) => <tr key={row.line} className="border-t [&>td]:p-2">
            <td>{row.line}</td><td>{row.studentCode}</td><td>{row.fullName}</td><td>{row.email}</td>
            <td className={row.error ? 'text-red-700' : row.status === 'NEW_VALID' ? 'text-emerald-700' : 'text-slate-600'}>
              {importRowLabels[row.status]}{row.error && <div className="mt-1">{row.error}</div>}
            </td>
          </tr>)}{!shownRows.length && <tr><td colSpan={5} className="p-3 text-center text-slate-500">ไม่มีแถวที่ตรงกับตัวกรอง</td></tr>}</tbody>
        </table></div>
      </section>}
    </div>
  </Modal>;
}
