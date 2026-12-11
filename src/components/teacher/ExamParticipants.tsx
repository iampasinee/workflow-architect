import { useState } from 'react';
import type { Student } from '../../types';
import type { AcademicState } from '../../types/academic';
import type { ExamWizardState } from '../../services/examWizard';
import { Modal } from '../common/Modal';
import { ExamRosterImport } from './ExamRosterImport';

type ParticipantMode = NonNullable<ExamWizardState['participantMode']>;
const modes: Record<ParticipantMode, string> = {
  all: 'ใช้รายชื่อทั้งหมดในตอนเรียน',
  manual: 'เลือกนักศึกษาเฉพาะรายบุคคล',
  import: 'นำเข้ารายชื่อผู้มีสิทธิ์สอบ',
};

export function ExamParticipantRoster({ students, academic }: { students: Student[]; academic: AcademicState }) {
  return <div className="max-h-72 overflow-auto rounded-xl border border-gray-200">
    <table className="w-full min-w-[380px] text-left text-sm">
      <thead className="sticky top-0 bg-gray-50 text-gray-700"><tr>
        <th className="p-3">รหัสนักศึกษา</th><th className="p-3">ชื่อ-นามสกุล</th><th className="p-3">สาขาวิชา / กลุ่มเรียน</th>
      </tr></thead>
      <tbody>{students.map((student) => <tr key={student.id} className="border-t border-gray-100">
        <td className="p-3 font-mono">{student.studentCode}</td><td className="p-3">{student.fullName}</td>
        <td className="p-3">{[academic.majors.find(({ id }) => id === student.majorId)?.code,
          academic.classGroups.find(({ id }) => id === student.classGroupId)?.code].filter(Boolean).join(' / ') || '—'}</td>
      </tr>)}</tbody>
    </table>
    {!students.length && <p className="p-3 text-sm text-gray-600">ยังไม่มีรายชื่อผู้มีสิทธิ์สอบ</p>}
  </div>;
}

interface Props {
  directory: Student[];
  eligible: Student[];
  participants: Student[];
  academic: AcademicState;
  mode: ParticipantMode;
  selected?: string[];
  pending: boolean;
  error?: string;
  onPending: (pending: boolean) => void;
  onChange: (mode: ParticipantMode, ids?: string[]) => void;
}

const secondaryButton = 'rounded-xl border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50';

export function ExamParticipants({ directory, eligible, participants, academic, mode, selected = [], pending, error, onPending, onChange }: Props) {
  const [search, setSearch] = useState('');
  const [showRoster, setShowRoster] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const query = search.trim().toLowerCase();
  const displayed = eligible.filter((student) => student.studentCode.includes(query) || student.fullName.toLowerCase().includes(query));
  const selectedIds = new Set(selected);

  const selectMode = (next: ParticipantMode) => {
    if (next === 'all' && selected.length) setConfirmAll(true);
    else onChange(next, next === 'all' ? undefined : selected);
  };

  return <div className="space-y-4">
    <div><h2 className="text-lg font-bold">ผู้เข้าสอบ</h2><p className="text-sm text-gray-600">เลือกจากนักศึกษาที่มีสิทธิ์ในตอนเรียนนี้ {eligible.length} คน</p></div>
    <fieldset disabled={pending} className="grid gap-2 sm:grid-cols-3">
      <legend className="sr-only">วิธีเลือกรายชื่อ</legend>
      {(Object.entries(modes) as [ParticipantMode, string][]).map(([value, label]) =>
        <label key={value} className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-semibold ${mode === value ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-gray-200'}`}>
          <input type="radio" name="participant-mode" checked={mode === value} onChange={() => selectMode(value)} />{label}
        </label>)}
    </fieldset>
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
      <strong className="text-sm">ผู้มีสิทธิ์สอบรอบนี้ {participants.length} คน</strong>
      <div className="flex flex-wrap gap-2">
        {mode !== 'all' && <button type="button" className={secondaryButton} disabled={pending || !selected.length} onClick={() => onChange(mode, [])}>ล้างรายชื่อที่เลือก</button>}
        <button type="button" className={secondaryButton} onClick={() => setShowRoster(true)}>ดูรายชื่อผู้มีสิทธิ์สอบ</button>
      </div>
    </div>
    {mode === 'manual' && <div className="space-y-2">
      <label className="block text-xs font-semibold">ค้นหานักศึกษาด้วยรหัสหรือชื่อ
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="mt-1 block w-full rounded-xl border border-gray-300 p-2 text-sm sm:max-w-sm" />
      </label>
      <button type="button" className={secondaryButton} disabled={!displayed.length} onClick={() => onChange(mode, [...new Set([...selected, ...displayed.map(({ id }) => id)])])}>เลือกทุกคนที่แสดง</button>
      <div className="max-h-64 overflow-auto rounded-xl border border-gray-200">
        {displayed.map((student) => <label key={student.id} className="flex items-center gap-3 border-b border-gray-100 p-3 text-sm">
          <input type="checkbox" checked={selectedIds.has(student.id)} onChange={(event) =>
            onChange(mode, event.target.checked ? [...selected, student.id] : selected.filter((id) => id !== student.id))} />
          <span className="font-mono">{student.studentCode}</span><span>{student.fullName}</span>
        </label>)}
        {!displayed.length && <p className="p-3 text-sm text-gray-600">ไม่พบรายชื่อที่ตรงกับคำค้น</p>}
      </div>
    </div>}
    {mode === 'import' && <ExamRosterImport students={directory} eligible={eligible} selected={selected}
      onPending={onPending} onChange={(ids) => onChange('import', ids)} />}
    {(error || selected.some((id) => !eligible.some((student) => student.id === id))) && <p role="alert" className="text-sm text-red-700">
      {error || 'รายชื่อบางคนไม่มีสิทธิ์ในตอนเรียนแล้ว กรุณาล้างรายชื่อแล้วเลือกใหม่'}
    </p>}
    <Modal isOpen={showRoster} onClose={() => setShowRoster(false)} title="รายชื่อผู้มีสิทธิ์สอบ" maxWidth="2xl">
      <p className="mb-2 text-sm">ผู้มีสิทธิ์สอบรอบนี้ {participants.length} คน</p>
      <ExamParticipantRoster students={participants} academic={academic} />
    </Modal>
    <Modal isOpen={confirmAll} onClose={() => setConfirmAll(false)} title="เปลี่ยนไปใช้รายชื่อทั้งหมด"
      footer={<><button type="button" className={secondaryButton} onClick={() => setConfirmAll(false)}>ยกเลิก</button>
        <button type="button" className="rounded-xl bg-blue-600 px-4 py-2 text-sm text-white" onClick={() => { onChange('all'); setConfirmAll(false); }}>ยืนยันใช้รายชื่อทั้งหมด</button></>}>
      <p className="text-sm">รายชื่อเฉพาะ {selected.length} คนจะถูกล้างและใช้รายชื่อผู้มีสิทธิ์ทั้งหมดในตอนเรียน</p>
    </Modal>
  </div>;
}
