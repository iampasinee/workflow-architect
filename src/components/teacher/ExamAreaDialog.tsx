import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { canManageExamArea, examSeatRosterIds, formatExamArea, planExamArea } from '../../services/examArea';
import { availableExamSeats, fullLayout, seatsInLayout } from '../../services/examLayout';
import { examSection, formatSectionAcademicPeriod } from '../../services/sectionIdentity';
import { overlappingRoomReservations, resolveEligibleExamStudents, sameExamReservation } from '../../services/examWizard';
import { rowLabel } from '../../services/roomState';
import type { ExamLayout, ExamSession, Room } from '../../types';
import { useExamClock } from '../../utils/useExamClock';
import { Modal } from '../common/Modal';

const fields = [['firstRow', 'เริ่มที่แถว'], ['rows', 'จำนวนแถว'], ['columns', 'จำนวนคอลัมน์']] as const;

interface Props {
  exam: ExamSession;
  room: Room;
  onClose: () => void;
}

export function ExamAreaDialog({ exam, room, onClose }: Props) {
  const now = useExamClock();
  const { courses, students, roomState, roomReservations, seatAssignments, updateExamArea } = useApp();
  const [layout, setLayout] = useState(exam.layout || fullLayout(room));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const section = examSection(exam, courses);
  const course = courses.find(({ id }) => id === exam.courseId);
  const roster = resolveEligibleExamStudents(exam, courses, students);
  const ids = examSeatRosterIds(roster, exam.importedStudentIds);
  const current = seatAssignments.filter(({ examId }) => examId === exam.id);
  const plan = planExamArea(exam, room, roomReservations, ids, current, layout);
  const changes = plan.assignments?.filter(({ studentId, seatNo }) => current.find((item) => item.studentId === studentId)?.seatNo !== seatNo) || [];
  const protectedExam = !canManageExamArea(exam, now);
  const physicallyUnused = new Set(roomState.rooms.find(({ id }) => id === room.id)?.unusedPositions?.map(({ row, column }) => `${row}:${column}`));
  const reserved = overlappingRoomReservations(roomReservations, exam, exam.id);
  const proposed = new Set(seatsInLayout(room, layout).map(({ seatNo }) => seatNo));
  const available = new Set(availableExamSeats(room).map(({ seatNo }) => seatNo));
  const seatByCode = new Map(room.seats.map((seat) => [seat.seatNo, seat]));
  const changed = !sameExamReservation({ ...exam, layout: exam.layout || fullLayout(room) }, { ...exam, layout });

  async function save() {
    if (!plan.assignments || protectedExam || !changed || !reason.trim() || busy) return;
    setBusy(true);
    try {
      if (await updateExamArea(exam.id, layout, plan.assignments, reason)) onClose();
    } finally { setBusy(false); }
  }

  return <Modal isOpen busy={busy} onClose={onClose} title="จัดการพื้นที่จัดสอบในห้อง" maxWidth="4xl"
    footer={<>
      <button type="button" disabled={busy} onClick={onClose} className="rounded-xl border px-4 py-2 text-sm">ยกเลิก</button>
      <button type="button" disabled={busy || protectedExam || !changed || !plan.assignments || !reason.trim()} onClick={() => void save()}
        className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">ยืนยันบันทึกพื้นที่</button>
    </>}>
    <div className="space-y-4 text-sm">
      <div className="rounded-xl border border-gray-200 bg-slate-50 p-3">
        <h3 className="text-base font-bold">{exam.examName || course?.courseCode}</h3>
        <p>{course?.courseCode} {course?.courseName} · ตอนเรียน {section?.sectionNo} · {formatSectionAcademicPeriod(section)}</p>
        <p className="mt-1">{exam.examDate} · {exam.startTime}–{exam.endTime} · {room.labName} · ผู้เข้าสอบ {ids.length} คน</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border p-3"><strong>พื้นที่เดิม</strong><p>{formatExamArea(exam.layout)} · จัดแล้ว {current.length} ที่นั่ง</p></div>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3"><strong>พื้นที่เสนอ</strong><p>{formatExamArea(layout)} · พร้อมสอบ {availableExamSeats(room, layout).length} เครื่อง</p></div>
      </div>
      <fieldset disabled={busy || protectedExam} className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-1 font-semibold">ขอบเขตพื้นที่</legend>
        {fields.map(([field, label]) => <label key={field} className="text-xs font-semibold">{label}
          <input type="number" min={1} step={1} value={layout[field] || ''} onChange={(event) => setLayout({ ...layout, [field]: Number(event.target.value) })}
            className="mt-1 block w-full rounded-xl border border-gray-300 p-2 text-sm" />
        </label>)}
      </fieldset>
      {(protectedExam || plan.error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">
        {protectedExam ? 'สถานะการสอบไม่อนุญาตให้แก้พื้นที่' : plan.error}
      </p>}
      <div>
        <h3 className="font-semibold">ผังห้องและที่นั่งที่จัดไว้</h3>
        <p className="text-xs text-gray-600">การจองซ้อนตรวจขอบเขตเป็นแถว จึงแสดงแถวของรอบอื่นเป็นพื้นที่ที่ถูกจอง</p>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-gray-200 p-2">
          <table className="border-separate border-spacing-1 text-center text-xs">
            <tbody>{Array.from({ length: room.rows }, (_, index) => {
              const row = index + 1;
              return <tr key={row}><th scope="row" className="p-2 font-mono">{rowLabel(row)}</th>
                {Array.from({ length: room.columns }, (_, colIndex) => {
                  const column = colIndex + 1;
                  const seatNo = rowLabel(row) + column;
                  const seat = seatByCode.get(seatNo);
                  const other = reserved.some((reservation) => !reservation.layout ||
                    row >= reservation.layout.firstRow && row < reservation.layout.firstRow + reservation.layout.rows);
                  const assignment = current.find((item) => item.seatNo === seatNo);
                  const state = !seat ? (physicallyUnused.has(`${row}:${column}`) ? 'ทางเดิน / เว้นตำแหน่ง' : 'ช่องว่าง')
                    : other ? 'จองโดยรอบอื่น' : !seat.machineNo ? 'ไม่มีเครื่อง' : !available.has(seatNo) ? 'เครื่องไม่พร้อม'
                    : assignment ? 'จัดแล้ว' : proposed.has(seatNo) ? 'ในพื้นที่เสนอ' : 'นอกพื้นที่เสนอ';
                  const outside = !proposed.has(seatNo);
                  const appearance = other ? 'bg-amber-100 text-amber-900' : assignment && outside ? 'bg-amber-50 text-amber-900'
                    : assignment ? 'bg-emerald-100 text-emerald-900'
                    : proposed.has(seatNo) ? 'bg-blue-100 text-blue-900' : 'bg-slate-100 text-slate-600';
                  return <td key={column} className={`min-w-24 rounded-lg p-2 ${appearance}`}>
                    <span className="block font-mono font-semibold">{seatNo}</span><span>{state}</span>
                    {assignment && outside && <span className="block">นอกพื้นที่เสนอ</span>}
                    {assignment && <span className="block">{students.find(({ id }) => id === assignment.studentId)?.studentCode || 'มีผู้เข้าสอบ'}</span>}
                  </td>;
                })}
              </tr>;
            })}</tbody>
          </table>
        </div>
      </div>
      {changes.length > 0 && <section className="rounded-xl border border-amber-200 bg-amber-50 p-3">
        <h3 className="font-semibold">ตรวจการเปลี่ยนที่นั่ง {changes.length} คน ก่อนบันทึก</h3>
        <ul className="mt-2 max-h-32 space-y-1 overflow-auto">{changes.map(({ studentId, seatNo }) => <li key={studentId}>
          {students.find(({ id }) => id === studentId)?.fullName || studentId} · <span className="font-mono">
            {current.find((item) => item.studentId === studentId)?.seatNo || 'ยังไม่จัด'} → {seatNo}
          </span>
        </li>)}</ul>
      </section>}
      <label className="block text-xs font-semibold">เหตุผลที่เปลี่ยนพื้นที่ *
        <input value={reason} disabled={busy || protectedExam} onChange={(event) => setReason(event.target.value)}
          className="mt-1 block w-full rounded-xl border border-gray-300 p-2 text-sm" />
      </label>
    </div>
  </Modal>;
}
