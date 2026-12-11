import React, { useState } from 'react';
import type { Student } from '../../types';
import { readRosterFile, reviewRoster, rosterHeader } from '../../services/rosterImport';

interface Props {
  students: Student[];
  eligible: Student[];
  selected: string[];
  onPending: (pending: boolean) => void;
  onChange: (ids: string[]) => void;
}

export function ExamRosterImport({ students, eligible, selected, onChange, onPending }: Props) {
  const [table, setTable] = useState<string[][]>();
  const [parseError, setParseError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const sample = eligible[0]?.studentCode || '6706022510018';
  const csv = '\uFEFF' + rosterHeader.join(',') + '\r\n1,' + sample + ',s' + sample + '@email.kmutnb.ac.th,"' + (eligible[0]?.fullName || 'ชื่อ นามสกุล').replace(/"/g, '""') + '"\r\n';
  let preview: ReturnType<typeof reviewRoster> = [];
  let previewError = '';
  if (table) {
    try { preview = reviewRoster(table, students, eligible, selected); }
    catch (error) { previewError = error instanceof Error ? error.message : 'ตรวจข้อมูลในไฟล์ไม่สำเร็จ'; }
  }
  async function inspect(file?: File) {
    setTable(undefined); setMessage(''); setParseError('');
    if (!file) { onPending(false); return; }
    onPending(true);
    setBusy(true);
    try { setTable(await readRosterFile(file)); }
    catch (error) { setParseError(error instanceof Error ? error.message : 'อ่านไฟล์ไม่สำเร็จ'); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-2xl border bg-white p-4 text-sm">
    <h3 className="font-bold">นำเข้ารายชื่อผู้มีสิทธิ์สอบ</h3>
    <p className="text-xs text-gray-600">ใช้ CSV แบบ UTF-8, Excel (.xlsx ชีตแรก) หรือ PDF ตารางข้อความ เรียงคอลัมน์ ลำดับ · เลขประจำตัวนักศึกษา · อีเมล · ชื่อ - สกุล รหัสมีขีดได้ จำกัดไฟล์ละ 10 MB ระบบจับคู่กับนักศึกษาที่เปิดใช้งานในตอนเรียนนี้</p>
    <a className="block text-xs font-semibold text-blue-700 underline" download="รายชื่อผู้เข้าสอบ.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)}>ดาวน์โหลดตัวอย่าง CSV</a>
    <input type="file" aria-label="เลือกไฟล์รายชื่อผู้เข้าสอบ" accept=".csv,.xlsx,.pdf" disabled={busy} onChange={(e) => { void inspect(e.target.files?.[0]); e.target.value = ''; }} />
    {busy && <p>กำลังอ่านไฟล์…</p>}
    {(parseError || previewError) && <p role="alert" className="text-red-700">{parseError || previewError}</p>}
    {message && <p role="status" className="text-emerald-800">{message}</p>}
    {!!preview.length && <><div className="max-h-52 overflow-auto rounded-lg border"><table className="w-full text-left text-xs"><thead><tr>{['แถว', 'รหัส', 'ชื่อในไฟล์', 'ผลตรวจ'].map((h) => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{preview.map((row) => <tr key={row.line} className="border-t"><td className="p-2">{row.line}</td><td className="font-mono">{row.studentCode}</td><td>{row.fullName}</td><td className={row.error ? 'text-red-700' : ''}>{row.status}{row.error && <div>{row.error}</div>}</td></tr>)}</tbody></table></div>
      <button type="button" disabled={preview.some((row) => row.error)} className="rounded-xl bg-blue-600 px-4 py-2 text-white disabled:opacity-40" onClick={() => {
        const ids = [...new Set([...selected, ...preview.map((row) => row.student!.id)])];
        onChange(ids);
        onPending(false);
        setTable(undefined);
        setMessage(`เพิ่มรายชื่อ ${ids.length - selected.length} คน · เลือกแล้ว ${ids.length} คน`);
      }}>ยืนยันใช้รายชื่อ {preview.length} คน</button></>}
    {!busy && (parseError || table) && <button type="button" className="rounded-lg border px-3 py-2 text-xs" onClick={() => { setTable(undefined); setParseError(''); onPending(false); }}>ยกเลิกการนำเข้า</button>}
  </section>;
}

