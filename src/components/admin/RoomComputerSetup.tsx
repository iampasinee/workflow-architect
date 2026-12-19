import React, { useId, useState } from 'react';
import { Eye, Monitor, Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  physicalRoomStatusLabels,
  readinessLabels,
  resolveExamRoom,
  positionKey,
  roomPositions,
  seatCode,
  withinRoomLayout,
} from '../../services/roomState';
import type { ComputerDeviceRecord, DeviceReadiness, PhysicalRoomRecord, RoomAction, RoomActionResult, RoomPosition, RoomPositionEdit, RoomSeatRecord, RoomState } from '../../types/rooms';
import type { Room } from '../../types';
import { availableExamSeats } from '../../services/examLayout';
import { Modal } from '../common/Modal';

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-500';
const buttonClass = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-40';
const primaryClass = `${buttonClass} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`;
type EditorKind = 'room' | 'computer';
const emptyForm = { floorId: '', physicalRoomId: '', roomId: '', seatId: '', computerCode: '', serialNumber: '', ipAddress: '', macAddress: '', status: 'ready' };

function Field({ label, children }: { key?: React.Key; label: string; children: React.ReactNode }) {
  const id = useId();
  return <div className="space-y-1 text-xs font-semibold text-slate-700"><label htmlFor={id} className="block">{label}</label>{React.cloneElement(children as React.ReactElement<{ id?: string }>, { id })}</div>;
}

function Status({ status }: { status: DeviceReadiness }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-1 text-[11px] ${status === 'ready' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : status === 'maintenance' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-100 text-slate-600'}`}>{readinessLabels[status]}</span>;
}

function DataTable({ headings, children, emptyMessage }: { headings: string[]; children: React.ReactNode; emptyMessage?: string }) {
  return <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full text-left text-xs [&_td]:px-4 [&_td]:py-3"><thead className="bg-slate-50 text-slate-500"><tr>{headings.map((label) => <th key={label} className="whitespace-nowrap px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{children}{emptyMessage && <tr><td colSpan={headings.length} className="h-28 text-center text-slate-500">{emptyMessage}</td></tr>}</tbody></table></div>;
}

export const RoomComputerSetup: React.FC = () => {
  const { roomState: state, rooms, manageRooms, activeAdminRoute } = useApp();
  return <RoomComputerSetupView state={state} rooms={rooms} manageRooms={manageRooms} activeAdminRoute={activeAdminRoute} />;
};

export function RoomComputerSetupView({ state, rooms, manageRooms, activeAdminRoute, busy, realCapacity }: {
  state: RoomState;
  rooms: Room[];
  manageRooms: (action: RoomAction) => RoomActionResult | Promise<RoomActionResult>;
  activeAdminRoute: string;
  busy?: boolean;
  realCapacity?: ReadonlyMap<string, number>;
}) {
  const [tab, setTab] = useState<'rooms' | 'layout' | 'computers'>(activeAdminRoute === 'A5' ? 'computers' : 'rooms');
  const [floorId, setFloorId] = useState(state.floors[0]?.id || '');
  const [selectedPhysicalRoomId, setSelectedPhysicalRoomId] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [editor, setEditor] = useState<{ kind: EditorKind; id?: string } | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<Extract<RoomAction, { type: 'delete' }> | null>(null);
  const [detail, setDetail] = useState<{ kind: 'physicalRoom' | 'computer'; id: string } | null>(null);
  const [dimensions, setDimensions] = useState({ rows: 5, columns: 8 });
  const [positionEdits, setPositionEdits] = useState<RoomPositionEdit[]>([]);
  const [selectedPosition, setSelectedPosition] = useState<RoomPosition | null>(null);
  const [reviewReduction, setReviewReduction] = useState(false);
  const [layoutError, setLayoutError] = useState('');
  const [isEditingLayout, setIsEditingLayout] = useState(false);
  const selectedPhysicalRoom = state.physicalRooms.find((room) => room.id === selectedPhysicalRoomId);
  const selectedRoom = state.rooms.find((room) => room.physicalRoomId === selectedPhysicalRoomId);
  const roomSeats = (id: string) => state.seats.filter((seat) => seat.roomId === id);
  const roomComputers = (id: string) => state.computers.filter((device) => state.seats.some((seat) => seat.id === device.seatId && seat.roomId === id));
  const projectedRoom = rooms.find((room) => room.id === selectedRoom?.id);
  const gridDimensions = isEditingLayout ? dimensions : selectedRoom;
  const roomDevices = selectedRoom ? roomComputers(selectedRoom.id) : [];
  const devicesBySeat = new Map<string | null, ComputerDeviceRecord>(roomDevices.map((device) => [device.seatId, device] as const));
  const seatsByPosition = new Map<string, RoomSeatRecord>((selectedRoom ? roomSeats(selectedRoom.id) : []).map((seat) => [positionKey(seat), seat] as const));
  const unusedPositions = new Map(selectedRoom?.unusedPositions?.map(position => [positionKey(position), position.kind || 'unused'] as const));
  const editsByPosition = new Map(positionEdits.map((position) => [positionKey(position), position.kind]));
  const grid = selectedRoom && gridDimensions ? roomPositions(gridDimensions).map((position) => {
    const key = positionKey(position);
    const seat = seatsByPosition.get(key);
    const device = seat && devicesBySeat.get(seat.id);
    const edit = isEditingLayout && editsByPosition.get(key);
    const kind = edit || (seat || !withinRoomLayout(position, selectedRoom) ? 'seat' : unusedPositions.get(key) ?? 'unset');
    return { ...position, key, seat, device, kind, label: seatCode(position.row, position.column) };
  }) : [];
  const selectedCell = grid.find((cell) => selectedPosition && cell.key === positionKey(selectedPosition));
  const physicalCount = grid.filter(({ kind }) => kind === 'seat').length;
  const emptyCount = grid.filter(({ kind, device }) => kind === 'seat' && !device).length;
  const floorText = (id?: string) => {
    const floor = state.floors.find((item) => item.id === id);
    return floor ? `ชั้น ${floor.floorNumber}` : 'ยังไม่กำหนดชั้น';
  };
  const devicePath = (seatId: string | null) => {
    const seat = state.seats.find((item) => item.id === seatId);
    const room = state.rooms.find((item) => item.id === seat?.roomId);
    return { seat, room, ...(room ? resolveExamRoom(state, room) : {}) };
  };
  const changeFloor = (id: string) => {
    setFloorId(id);
    setSelectedPhysicalRoomId('');
    setLayoutError('');
    setIsEditingLayout(false);
  };
  const changeRoom = (physicalRoomId: string) => {
    setSelectedPhysicalRoomId(physicalRoomId);
    setLayoutError('');
    setIsEditingLayout(false);
    const room = state.rooms.find((item) => item.physicalRoomId === physicalRoomId);
    setDimensions({ rows: room?.rows || 5, columns: room?.columns || 8 });
  };
  const showRoomLayout = (physicalRoom: PhysicalRoomRecord) => {
    setFloorId(physicalRoom.floorId);
    changeRoom(physicalRoom.id);
    setTab('layout');
    setSearch('');
    setStatus('');

  };
  const beginLayoutEdit = (position?: RoomPosition) => {
    if (!selectedRoom) return;
    setDimensions({ rows: selectedRoom.rows, columns: selectedRoom.columns });
    setSelectedPosition(position || null);
    setPositionEdits([]);
    setLayoutError('');
    setIsEditingLayout(true);
  };
  const cancelLayoutEdit = () => {
    setDimensions({ rows: selectedRoom?.rows || 5, columns: selectedRoom?.columns || 8 });
    setLayoutError('');
    setIsEditingLayout(false);
  };
  const commitLayout = async () => {
    if (!selectedRoom || busy) return;
    const positions = positionEdits.filter((position) => withinRoomLayout(position, dimensions));
    const result = await manageRooms({ type: 'layout', roomId: selectedRoom.id, ...dimensions, positions });
    setReviewReduction(false);
    setLayoutError(result.error || '');
    if (result.success) setIsEditingLayout(false);
  };

  function submitLayout(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedRoom) return;
    if (dimensions.rows < selectedRoom.rows || dimensions.columns < selectedRoom.columns ||
      positionEdits.some((position) => position.kind !== 'seat' && seatsByPosition.has(positionKey(position)))) {
      setReviewReduction(true);
    } else commitLayout();
  }

  function editSelectedPosition(kind: RoomPositionEdit['kind']) {
    if (!selectedCell || selectedCell.device) return;
    const { row, column, key } = selectedCell;
    setPositionEdits((current) => [...current.filter((position) => positionKey(position) !== key), { row, column, kind }]);
    setLayoutError('');
  }

  const openEditor = (kind: EditorKind, id?: string, seatId?: string, physicalRoom?: PhysicalRoomRecord) => {
    setError('');
    setEditor({ kind, id });
    const examRoom = state.rooms.find((item) => item.id === id);
    const examRoomPath = examRoom ? resolveExamRoom(state, examRoom) : undefined;
    const device = state.computers.find((item) => item.id === id);
    const seat = state.seats.find((item) => item.id === (seatId || device?.seatId));
    const deviceRoom = state.rooms.find((item) => item.id === seat?.roomId);
    const deviceRoomPath = deviceRoom ? resolveExamRoom(state, deviceRoom) : undefined;
    setForm({
      ...emptyForm,
      floorId: examRoomPath?.floor?.id || deviceRoomPath?.floor?.id || physicalRoom?.floorId || floorId,
      physicalRoomId: examRoom?.physicalRoomId || physicalRoom?.id || '',
      roomId: deviceRoom?.id || '',
      seatId: seat?.id || '',
      computerCode: device?.computerCode || '',
      serialNumber: device?.serialNumber || '',
      ipAddress: device?.ipAddress || '',
      macAddress: device?.macAddress || '',
      status: kind === 'room' ? examRoom?.status || 'ready' : device?.status || 'ready',
    });
  };


  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor || busy) return;
    const common = { id: editor.id, status: form.status as DeviceReadiness };
    const action: RoomAction = editor.kind === 'room'
          ? { ...common, type: 'room', floorId: form.floorId, physicalRoomId: form.physicalRoomId }
          : { ...common, type: 'computer', floorId: form.floorId, roomId: form.roomId, seatId: form.seatId || null, computerCode: form.computerCode, serialNumber: form.serialNumber, ipAddress: form.ipAddress, macAddress: form.macAddress };
    const result = await manageRooms(action);
    if (result.success) {
      setEditor(null);
      if (editor.kind === 'room' && form.physicalRoomId) {
        setFloorId(form.floorId);
        setSelectedPhysicalRoomId(form.physicalRoomId);
        setDimensions({
          rows: currentExamRoom?.rows || 5,
          columns: currentExamRoom?.columns || 8,
        });
        setIsEditingLayout(false);
        setTab('layout');
      }
    } else {
      setError(result.error || 'บันทึกไม่สำเร็จ');
    }
  };

  const remove = (entity: Extract<RoomAction, { type: 'delete' }>['entity'], id: string) => {
    setError('');
    setConfirm({ type: 'delete', entity, id });
  };
  async function confirmDelete() {
    if (!confirm || busy) return;
    const result = await manageRooms(confirm);
    if (result.success) setConfirm(null);
    else setError(result.error || 'ลบไม่สำเร็จ');
  }
  const filteredPhysicalRooms = state.physicalRooms.filter((physicalRoom) => {
    const examRoom = state.rooms.find((room) => room.physicalRoomId === physicalRoom.id);
    return (!floorId || physicalRoom.floorId === floorId)
      && (!status || examRoom?.status === status)
      && physicalRoom.roomCode.toLowerCase().includes(search.trim().toLowerCase());
  });
  const filteredComputers = state.computers.filter((device) => {
    const path = devicePath(device.seatId);
    return (!device.seatId || path.floor?.id === floorId) && (!selectedPhysicalRoomId || path.physicalRoom?.id === selectedPhysicalRoomId) && (!status || device.status === status) && [device.computerCode, device.serialNumber, device.ipAddress, device.macAddress].some((value) => value.toLowerCase().includes(search.trim().toLowerCase()));
  });
  const currentExamRoom = state.rooms.find((room) => room.id === editor?.id);
  const currentDevice = state.computers.find((device) => device.id === editor?.id);
  const currentDevicePath = devicePath(currentDevice?.seatId || null);
  const formRooms = state.rooms.filter((room) => {
    const path = resolveExamRoom(state, room);
    return path.floor?.id === form.floorId && (room.status === 'ready' || room.id === currentDevicePath.room?.id);
  });
  const formSeats = state.seats.filter((seat) => seat.roomId === form.roomId && !state.computers.some((device) => device.seatId === seat.id && device.id !== editor?.id));

  const computerActions = (id: string) => <div className="flex justify-end gap-1">
    {[{ label: 'ดูรายละเอียด', icon: Eye, run: () => setDetail({ kind: 'computer' as const, id }) }, { label: 'แก้ไข', icon: Pencil, run: () => openEditor('computer', id) }, { label: 'ลบ', icon: Trash2, run: () => remove('computers', id) }].map(({ label, icon: Icon, run }) => <button key={label} type="button" title={label} aria-label={label} onClick={run} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"><Icon className="h-4 w-4" /></button>)}
  </div>;

  return <div className="space-y-5 text-left">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
      <div><h1 className="flex items-center gap-2 text-xl font-bold text-slate-900"><Monitor className="h-9 w-9 rounded-xl bg-blue-600 p-2 text-white" />ห้องสอบและเครื่องคอมพิวเตอร์</h1><p className="mt-2 text-xs text-slate-500">จัดการผังที่นั่งและเครื่องคอมพิวเตอร์ของห้องสอบชั้น 4</p></div>
      {tab === 'computers' && <button onClick={() => openEditor('computer')} className={primaryClass}><Plus size={16} />เพิ่มเครื่องคอมพิวเตอร์</button>}
    </header>

    <Modal isOpen={reviewReduction} title="ยืนยันการเปลี่ยนผัง" onClose={() => setReviewReduction(false)} footer={<>
      <button type="button" className={buttonClass} onClick={() => setReviewReduction(false)}>กลับไปตรวจผัง</button>
      <button type="button" disabled={busy} className={primaryClass} onClick={commitLayout}>ยืนยันบันทึกผัง</button>
    </>}>
      <p className="text-sm">ผังใหม่มี {physicalCount} ที่นั่ง ระบบจะตรวจเครื่องที่ผูกอยู่ การจอง และประวัติการสอบก่อนนำที่นั่งออก</p>
    </Modal>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
      ['ชั้น', 4],
      ['ที่นั่งทั้งหมด', state.seats.length],
      ['ห้องสอบทั้งหมด', state.rooms.length],
      ['เครื่องคอมพิวเตอร์ทั้งหมด', state.computers.length],
    ].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-blue-700">{value}</p></div>)}</div>

    <div role="tablist" aria-label="จัดการห้องสอบ" className="flex flex-wrap gap-1 border-b border-slate-200">{([{ id: 'rooms', label: 'ห้องสอบ' }, { id: 'layout', label: 'ผังที่นั่งและเครื่อง' }, { id: 'computers', label: 'เครื่องคอมพิวเตอร์' }] as const).map(({ id, label }) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setSearch(''); setStatus(''); }} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}>{label}</button>)}</div>

    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      {tab !== 'layout' && <div className="min-w-48 flex-1"><Field label="ค้นหา"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tab === 'rooms' ? 'ค้นหารหัสห้อง...' : 'หมายเลขเครื่อง / Serial Number / IP Address / MAC Address'} className={inputClass} /></Field></div>}
      {tab !== 'rooms' && <div className="min-w-40 flex-1 sm:flex-none"><Field label={tab === 'layout' ? 'ห้อง' : 'ห้องสอบ'}><select disabled={!floorId} value={selectedPhysicalRoomId} onChange={(event) => changeRoom(event.target.value)} className={inputClass}><option value="">{tab === 'layout' ? 'เลือกห้อง' : 'ทุกห้องสอบ'}</option>{state.physicalRooms.filter((physicalRoom) => physicalRoom.floorId === floorId && (tab === 'layout' || state.rooms.some((room) => room.physicalRoomId === physicalRoom.id))).map((physicalRoom) => <option key={physicalRoom.id} value={physicalRoom.id}>{physicalRoom.roomCode}{tab === 'layout' && !state.rooms.some((room) => room.physicalRoomId === physicalRoom.id) ? ' — ยังไม่เปิดเป็นห้องสอบ' : ''}</option>)}</select></Field></div>}
      {tab !== 'layout' && <div className="min-w-40 flex-1 sm:flex-none"><Field label={tab === 'rooms' ? 'สถานะห้อง' : 'สถานะ'}><select value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass}><option value="">ทุกสถานะ</option>{Object.entries(readinessLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field></div>}
      <button className={buttonClass} onClick={() => { changeFloor(state.floors[0]?.id || ''); setSearch(''); setStatus(''); }}>ล้างตัวกรอง</button>
    </div>

    {tab === 'rooms' && <DataTable headings={['รหัสห้อง', 'ชั้น', 'สถานะห้องสอบ', 'ผังห้อง', 'จำนวนที่นั่ง', 'จำนวนเครื่อง', 'การดำเนินการ']} emptyMessage={!filteredPhysicalRooms.length ? state.physicalRooms.length ? 'ไม่พบห้องที่ตรงกับตัวกรอง' : 'ยังไม่มีห้องในระบบ' : undefined}>{filteredPhysicalRooms.map((physicalRoom) => {
      const floor = state.floors.find((item) => item.id === physicalRoom.floorId);
      const examRoom = state.rooms.find((room) => room.physicalRoomId === physicalRoom.id);
      return <tr key={physicalRoom.id}>
        <td>
          <button
            type="button"
            aria-label={`เปิดผังห้อง ${physicalRoom.roomCode}`}
            onClick={() => showRoomLayout(physicalRoom)}
            className="rounded-md font-bold text-blue-700 underline decoration-blue-200 underline-offset-4 hover:text-blue-900 hover:decoration-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            {physicalRoom.roomCode}
          </button>
        </td>
        <td>{floorText(floor?.id)}</td>
        <td>{examRoom && <Status status={examRoom.status} />}</td>
        <td>{examRoom ? <button type="button" className="text-blue-600 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600" onClick={() => showRoomLayout(physicalRoom)}>{examRoom.rows} × {examRoom.columns}</button> : '—'}</td>
        <td>{examRoom ? roomSeats(examRoom.id).length : '—'}</td>
        <td>{examRoom ? roomComputers(examRoom.id).length : '—'}</td>
        <td>
          <div className="flex min-w-max items-center justify-end gap-2">
            <button type="button" onClick={() => setDetail({ kind: 'physicalRoom', id: physicalRoom.id })} className={buttonClass}>ดูรายละเอียด</button>
            {examRoom && (
              <button type="button" onClick={() => showRoomLayout(physicalRoom)} className={primaryClass}>จัดการห้องสอบ</button>
            )}
            {examRoom && <button type="button" onClick={() => openEditor('room', examRoom.id)} className={buttonClass}>แก้ไขสถานะห้องสอบ</button>}
            {realCapacity && !examRoom && <button type="button" className={primaryClass}
              disabled={physicalRoom.status !== 'active' || floor?.status !== 'active'}
              onClick={() => openEditor('room', undefined, undefined, physicalRoom)}>ตั้งเป็นห้องสอบ</button>}
            {realCapacity && examRoom && !roomSeats(examRoom.id).length && <button type="button" className={buttonClass}
              onClick={() => remove('rooms', examRoom.id)}>ลบการตั้งเป็นห้องสอบ</button>}
          </div>
        </td>
      </tr>;
    })}</DataTable>}

    {tab === 'layout' && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {!selectedPhysicalRoom || !selectedRoom ? (
        <p className="p-8 text-center text-sm text-slate-500">เลือกห้องเพื่อจัดการผังที่นั่ง</p>
      ) : <>
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
          <div>
            <p className="text-xs font-semibold text-blue-700">ห้องที่เลือก</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{selectedPhysicalRoom.roomCode}</h2>
            <p className="mt-1 text-xs text-slate-500">{floorText(selectedPhysicalRoom.floorId)} · {roomSeats(selectedRoom.id).length} ที่นั่ง · {roomComputers(selectedRoom.id).length} เครื่อง</p>
          </div>
          {!isEditingLayout && <button type="button" onClick={() => beginLayoutEdit()} className={buttonClass}><Pencil className="h-4 w-4" />แก้ไขผัง</button>}
        </div>

        {isEditingLayout ? (
          <form onSubmit={submitLayout} className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="จำนวนแถว"><input className={inputClass} type="number" min="0" max="100" required value={dimensions.rows} onChange={(event) => setDimensions({ ...dimensions, rows: Number(event.target.value) })} /></Field>
              <Field label="จำนวนคอลัมน์"><input className={inputClass} type="number" min="0" max="100" required value={dimensions.columns} onChange={(event) => setDimensions({ ...dimensions, columns: Number(event.target.value) })} /></Field>
              <div className="flex gap-2">
                <button type="button" onClick={cancelLayoutEdit} className={buttonClass}>ยกเลิก</button>
                <button type="submit" disabled={busy} className={primaryClass}>บันทึกผัง</button>
              </div>
              <span className="py-2 text-xs text-slate-500">ผังใหม่ {dimensions.rows * dimensions.columns} ตำแหน่ง · {physicalCount} ที่นั่งจริง</span>
            </div>
            <p className="text-xs text-slate-500">เลือกตำแหน่งในผังเพื่อเปลี่ยนประเภท กำหนด 0 × 0 เพื่อล้างผังที่ไม่มีการอ้างอิง</p>
            {selectedCell && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm" aria-label="ปรับตำแหน่งที่เลือก">
              <strong className="font-mono">{selectedCell.label}</strong>
              {selectedCell.device ? <span>มีเครื่อง {selectedCell.device.computerCode} ผูกอยู่</span> : <>
                <button type="button" className={buttonClass} disabled={selectedCell.kind === 'seat'} onClick={() => editSelectedPosition('seat')}>กำหนดเป็นที่นั่ง</button>
                <button type="button" className={buttonClass} disabled={selectedCell.kind === 'unused'} onClick={() => editSelectedPosition('unused')}>กำหนดเป็นพื้นที่ว่าง</button>
                {realCapacity && <button type="button" className={buttonClass} disabled={selectedCell.kind === 'aisle'} onClick={() => editSelectedPosition('aisle')}>กำหนดเป็นทางเดิน</button>}
              </>}
            </div>}
          </form>
        ) : (
          <dl aria-label="สรุปผังและความจุ" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['จำนวนแถว', selectedRoom.rows], ['จำนวนคอลัมน์', selectedRoom.columns],
              ['ตำแหน่งในผัง', selectedRoom.rows * selectedRoom.columns], ['ที่นั่งจริง', physicalCount], ['เครื่องทั้งหมด', roomDevices.length],
              ['เครื่องพร้อมใช้งาน', roomDevices.filter((device) => device.status === 'ready').length],
              ['เครื่องบำรุงรักษา', roomDevices.filter((device) => device.status === 'maintenance').length],
              ['เครื่องปิดใช้งาน', roomDevices.filter((device) => device.status === 'inactive').length],
              ['ที่นั่งไม่มีเครื่อง', emptyCount], ['พื้นที่ว่าง / ทางเดิน', grid.filter(({ kind }) => kind === 'unused' || kind === 'aisle').length],
              ['ตำแหน่งที่ยังไม่กำหนด', grid.filter(({ kind }) => kind === 'unset').length],
              [realCapacity ? 'ความจุตามทะเบียนเครื่อง' : 'ความจุสอบพร้อมจัดสรร',
                realCapacity ? realCapacity.get(selectedRoom.id) ?? 0 : projectedRoom ? availableExamSeats(projectedRoom).length : 0],
            ].map(([label, count]) => <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <dt className="text-xs text-slate-600">{label}</dt><dd className="font-mono text-base font-semibold">{count}</dd>
            </div>)}
          </dl>
        )}

        {layoutError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{layoutError}</p>}
        <div className="rounded-xl bg-slate-100 p-3 text-center text-xs font-semibold text-slate-600">ด้านหน้าห้อง / กระดาน</div>
        {!grid.length ? (
          <p className="p-8 text-center text-sm text-slate-500">ยังไม่มีตำแหน่งในผัง</p>
        ) : (
          <div className="max-h-[55vh] overflow-auto pb-3" tabIndex={0} aria-label="เลื่อนผังที่นั่ง">
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${gridDimensions?.columns}, minmax(104px, 1fr))` }}>
              {grid.map((cell) => {
                const { device, seat, label, kind, key } = cell;
                const description = kind === 'aisle' ? 'ทางเดิน' : kind === 'unused' ? 'พื้นที่ว่าง / ทางเดิน' : kind === 'unset' ? 'ยังไม่กำหนดตำแหน่ง' : device?.computerCode || 'ไม่มีเครื่อง';
                return <button key={key} type="button" aria-pressed={isEditingLayout ? selectedCell?.key === key : undefined}
                  aria-label={`${label} ${description}${device ? ` ${readinessLabels[device.status]}` : ''}`}
                  onClick={() => {
                    if (isEditingLayout) setSelectedPosition(cell);
                    else if (seat) openEditor('computer', device?.id, seat.id);
                    else beginLayoutEdit(cell);
                  }}
                  className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs focus-visible:outline-2 focus-visible:outline-blue-600 aria-pressed:ring-2 aria-pressed:ring-blue-600 ${
                    kind !== 'seat' ? 'border-dashed border-slate-300 bg-slate-50 text-slate-500' :
                    device?.status === 'ready' ? 'border-emerald-200 bg-emerald-50' :
                    device?.status === 'maintenance' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-100'
                  }`}>
                  <strong className="font-mono">{label}</strong>{kind === 'seat' && <Monitor size={15} />}
                  <span className={device ? 'max-w-full break-all font-mono' : ''}>{description}</span>{device && <Status status={device.status} />}
                </button>;
              })}
            </div>
          </div>
        )}
      </>}
    </section>}

    {tab === 'computers' && <DataTable headings={['หมายเลขเครื่อง', 'ชั้น', 'ห้อง / ที่นั่ง', 'Serial Number', 'IP Address', 'MAC Address', 'สถานะ', 'การดำเนินการ']} emptyMessage={!filteredComputers.length ? state.computers.length ? 'ไม่พบข้อมูลที่ตรงกับตัวกรอง' : 'ยังไม่มีเครื่องคอมพิวเตอร์' : undefined}>{filteredComputers.map((device) => { const path = devicePath(device.seatId); return <tr key={device.id}><td className="font-semibold">{device.computerCode}</td><td>{floorText(path.floor?.id)}</td><td className="whitespace-nowrap">{path.room ? `${path.physicalRoom?.roomCode || 'ยังไม่ระบุ'} / ${path.seat?.seatCode}` : 'ยังไม่กำหนด'}</td><td>{device.serialNumber || <span className="text-amber-700">ยังไม่ระบุ</span>}</td><td className="font-mono">{device.ipAddress}</td><td className="whitespace-nowrap font-mono">{device.macAddress}</td><td><Status status={device.status} /></td><td>{computerActions(device.id)}</td></tr>; })}</DataTable>}

    <Modal isOpen={Boolean(editor)} onClose={() => setEditor(null)} title={`${editor?.id ? 'แก้ไข' : 'เพิ่ม'}${editor?.kind === 'room' ? 'ห้องสอบ' : 'เครื่องคอมพิวเตอร์'}`} maxWidth="640"><form onSubmit={submit} className="space-y-4">
        {editor?.kind === 'computer' && <div className="grid gap-3 sm:grid-cols-2">{(['computerCode', 'serialNumber', 'ipAddress', 'macAddress'] as const).map((key) => <Field key={key} label={({ computerCode: 'หมายเลขเครื่อง', serialNumber: 'Serial Number', ipAddress: 'IP Address', macAddress: 'MAC Address' })[key]}><input required={key !== 'serialNumber' || !currentDevice || Boolean(currentDevice.serialNumber)} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className={inputClass} /></Field>)}</div>}
        <Field label="ชั้น"><input value="ชั้น 4" readOnly className={inputClass} /></Field>
        {editor?.kind === 'room' && <Field label="ห้อง"><input className={inputClass} value={state.physicalRooms.find((physical) => physical.id === form.physicalRoomId)?.roomCode || ''} readOnly /></Field>}
        {editor?.kind === 'computer' && <><Field label="ห้องสอบ"><select disabled={!form.floorId} required={Boolean(form.floorId)} value={form.roomId} onChange={(event) => setForm({ ...form, roomId: event.target.value, seatId: '' })} className={inputClass}><option value="">เลือกห้องสอบ</option>{formRooms.map((room) => <option key={room.id} value={room.id}>{resolveExamRoom(state, room).physicalRoom?.roomCode || 'ยังไม่ระบุ'}</option>)}</select></Field><Field label="ที่นั่ง"><select disabled={!form.roomId} required={Boolean(form.roomId)} value={form.seatId} onChange={(event) => setForm({ ...form, seatId: event.target.value })} className={inputClass}><option value="">เลือกที่นั่งว่าง</option>{formSeats.map((seat) => <option key={seat.id} value={seat.id}>{seat.seatCode}</option>)}</select></Field>{editor.id && <button type="button" className={buttonClass} onClick={() => setForm({ ...form, floorId: '', roomId: '', seatId: '' })}>นำเครื่องออกจากที่นั่ง</button>}</>}
      <Field label="สถานะ"><select className={inputClass} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{Object.entries(readinessLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<div className="flex justify-end gap-2 border-t pt-4"><button type="button" onClick={() => setEditor(null)} className={buttonClass}>ยกเลิก</button><button type="submit" className={primaryClass}>บันทึก</button></div>
    </form></Modal>

    <Modal isOpen={Boolean(confirm)} busy={busy} onClose={() => setConfirm(null)} title="ยืนยันการลบ"><p className="text-sm">ยืนยันลบข้อมูลนี้หรือไม่? ระบบจะตรวจสอบการอ้างอิงก่อนลบ</p>{error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<div className="mt-4 flex justify-end gap-2"><button disabled={busy} onClick={() => setConfirm(null)} className={buttonClass}>ยกเลิก</button><button disabled={busy} className={primaryClass} onClick={confirmDelete}>ยืนยันลบ</button></div></Modal>

    <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title="รายละเอียด">{detail && (() => {
      const physicalRoom = detail.kind === 'physicalRoom' ? state.physicalRooms.find((item) => item.id === detail.id) : undefined;
      const examRoom = physicalRoom ? state.rooms.find((room) => room.physicalRoomId === physicalRoom.id) : undefined;
      const floor = state.floors.find((item) => item.id === physicalRoom?.floorId);
      const device = detail.kind === 'computer' ? state.computers.find((item) => item.id === detail.id) : undefined;
      const path = devicePath(device?.seatId || null);
      const entries = physicalRoom ? [['ชั้น', floorText(floor?.id)], ['รหัสห้อง', physicalRoom.roomCode], ['สถานะห้อง', physicalRoomStatusLabels[physicalRoom.status]], ['สถานะการเปิดเป็นห้องสอบ', examRoom ? 'เปิดเป็นห้องสอบแล้ว' : 'ยังไม่ได้เปิดเป็นห้องสอบ'], ['สถานะห้องสอบ', examRoom ? readinessLabels[examRoom.status] : '—'], ['ผังห้อง', examRoom ? examRoom.rows && examRoom.columns ? `${examRoom.rows} × ${examRoom.columns}` : 'ยังไม่มีผัง' : '—'], ['จำนวนที่นั่ง', examRoom ? roomSeats(examRoom.id).length : '—'], ['จำนวนเครื่องคอมพิวเตอร์', examRoom ? roomComputers(examRoom.id).length : '—']] : device ? [['หมายเลขเครื่อง', device.computerCode], ['Serial Number', device.serialNumber || 'ยังไม่ระบุ'], ['IP Address', device.ipAddress], ['MAC Address', device.macAddress], ['ชั้น', floorText(path.floor?.id)], ['ห้อง', path.physicalRoom?.roomCode || 'ยังไม่กำหนด'], ['ที่นั่ง', path.seat?.seatCode || 'ยังไม่กำหนด'], ['สถานะ', readinessLabels[device.status]]] : [];
      return <dl className="space-y-3 text-sm">{entries.map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b pb-2"><dt className="text-slate-500">{label}</dt><dd className="break-all text-right font-semibold">{value}</dd></div>)}</dl>;
    })()}</Modal>
  </div>;
};
