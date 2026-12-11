import type { AuditLog, ExamSession, Room, SeatAssignment } from '../types';
import type {
  ExamRoomRecord,
  PhysicalRoomRecord,
  RoomAction,
  RoomActionResult,
  RoomSeatRecord,
  RoomPosition,
  RoomState,
} from '../types/rooms';
import { getEffectiveExamStatus } from './examStatus';

export const readinessLabels = { ready: 'พร้อมใช้งาน', maintenance: 'บำรุงรักษา', inactive: 'ปิดใช้งาน' };
export const physicalRoomStatusLabels = { active: 'เปิดใช้งาน', inactive: 'ปิดใช้งาน' };

export function rowLabel(row: number): string {
  let label = '';
  for (let value = row; value > 0; value = Math.floor((value - 1) / 26)) {
    label = String.fromCharCode(65 + (value - 1) % 26) + label;
  }
  return label;
}

export const seatCode = (row: number, column: number) => `${rowLabel(row)}${String(column).padStart(2, '0')}`;
export const positionKey = ({ row, column }: RoomPosition) => `${row}:${column}`;
export const withinRoomLayout = ({ row, column }: RoomPosition, { rows, columns }: Pick<ExamRoomRecord, 'rows' | 'columns'>) =>
  Number.isSafeInteger(row) && Number.isSafeInteger(column) && row >= 1 && column >= 1 && row <= rows && column <= columns;

export const validRoomDimensions = (rows: number, columns: number) =>
  [rows, columns].every((number) => Number.isInteger(number) && number >= 0 && number <= 100) &&
  rows * columns <= 1000 && (rows === 0) === (columns === 0);

export const roomPositions = ({ rows, columns }: Pick<ExamRoomRecord, 'rows' | 'columns'>): RoomPosition[] =>
  validRoomDimensions(rows, columns)
    ? Array.from({ length: rows * columns }, (_, index) => ({ row: Math.floor(index / columns) + 1, column: index % columns + 1 }))
    : [];
const newId = (kind: string) => `${kind}_${crypto.randomUUID()}`;
const normalized = (value: string) => value.trim().toUpperCase();
export const normalizeRoomCode = (value: string) => normalized(value).replace(/\s+/g, ' ');
export const normalizeRoomSuffix = (value: string) => normalized(value).replace(/\s+/g, '');

export function generateRoomCodeFromFloor(floorNumber: number, roomSuffix: string): string {
  const suffix = normalizeRoomSuffix(roomSuffix);
  if (!Number.isInteger(floorNumber) || floorNumber < 0 || !/^[A-Z0-9-]+$/.test(suffix)) return '';
  return `B${floorNumber}-${suffix}`;
}

export function getRoomSuffixForFloor(roomCode: string, floorNumber: number): string | null {
  const code = normalizeRoomCode(roomCode);
  const prefix = `B${floorNumber}-`;
  if (!code.startsWith(prefix)) return null;
  const suffix = code.slice(prefix.length);
  return /^[A-Z0-9-]+$/.test(suffix) ? suffix : null;
}

export const normalizeMac = (value: string) => value.trim().replace(/-/g, ':').toUpperCase();
export const validIp = (value: string) => /^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(value) && value.split('.').every((part) => Number(part) <= 255);

type RoomStateV1 = {
  version: 1;
  floors: RoomState['floors'];
  rooms: Array<Omit<ExamRoomRecord, 'physicalRoomId'> & { floorId: string; roomCode: string }>;
  seats: RoomState['seats'];
  computers: RoomState['computers'];
};

function emptyState(): RoomState {
  return { version: 2, floors: [], physicalRooms: [], rooms: [], seats: [], computers: [] };
}

function physicalRoomFor(state: RoomState, floorId: string, roomCode: string, idHint?: string): PhysicalRoomRecord {
  const code = normalizeRoomCode(roomCode) || 'ยังไม่ระบุ';
  const existing = state.physicalRooms.find((room) => room.floorId === floorId && normalized(room.roomCode) === normalized(code));
  if (existing) return existing;
  const record: PhysicalRoomRecord = {
    id: idHint || newId('physical_room'),
    floorId,
    roomCode: code,
    status: floorId ? 'active' : 'inactive',
  };
  state.physicalRooms.push(record);
  return record;
}

/** Version 2 is authoritative. Version 1 and the older Room[] storage are forward-migrated without changing dependent IDs. */
export function migrateRoomState(saved: unknown, legacy: Room[]): RoomState {
  const candidate = saved as Partial<RoomState> | RoomStateV1 | null;
  if (candidate?.version === 2 && Array.isArray(candidate.physicalRooms)) return candidate as RoomState;
  if (candidate?.version === 1 && Array.isArray(candidate.rooms)) {
    const old = candidate as RoomStateV1;
    const state: RoomState = {
      version: 2,
      floors: structuredClone(old.floors),
      physicalRooms: [],
      rooms: [],
      seats: structuredClone(old.seats),
      computers: structuredClone(old.computers),
    };
    for (const room of old.rooms) {
      const physical = physicalRoomFor(state, room.floorId, room.roomCode, `physical_${room.id}`);
      const { floorId: _floorId, roomCode: _roomCode, ...rest } = room;
      state.rooms.push({ ...rest, physicalRoomId: physical.id });
    }
    return state;
  }

  const state = emptyState();
  for (const room of legacy) {
    const floorNumber = Number(String(room.floor).replace(/^ชั้น\s*/, '').trim());
    const validFloor = Number.isInteger(floorNumber) && floorNumber >= 0 && String(room.floor).trim() !== '';
    const floorId = validFloor ? `floor_legacy_${floorNumber}` : '';
    if (validFloor && !state.floors.some((floor) => floor.id === floorId)) state.floors.push({ id: floorId, floorNumber, status: 'active' });
    const physical = physicalRoomFor(state, floorId, room.labName, `physical_${room.id}`);
    const record: ExamRoomRecord = {
      id: room.id,
      physicalRoomId: physical.id,
      status: room.status === 'unavailable' ? 'inactive' : room.status,
      rows: room.rows,
      columns: room.columns,
    };
    state.rooms.push(record);
    for (const [index, binding] of room.seats.entries()) {
      const match = /^([A-Z]+)0*([1-9]\d*)$/i.exec(binding.seatNo);
      const row = match ? [...match[1].toUpperCase()].reduce((number, letter) => number * 26 + letter.charCodeAt(0) - 64, 0) : Math.floor(index / Math.max(room.columns, 1)) + 1;
      const column = match ? Number(match[2]) : index % Math.max(room.columns, 1) + 1;
      const seat: RoomSeatRecord = {
        id: `seat_legacy_${room.id}_${index}`,
        roomId: room.id,
        row,
        column,
        seatCode: seatCode(row, column),
        examSeatNo: binding.seatNo,
      };
      state.seats.push(seat);
      record.rows = Math.max(record.rows, row);
      record.columns = Math.max(record.columns, column);
      if (binding.machineNo || binding.ip || binding.mac) state.computers.push({
        id: `computer_legacy_${room.id}_${index}`,
        computerCode: binding.machineNo,
        serialNumber: '',
        ipAddress: binding.ip,
        macAddress: normalizeMac(binding.mac),
        seatId: seat.id,
        status: binding.status === 'damaged' ? 'maintenance' : binding.disabled || binding.status === 'unavailable' ? 'inactive' : 'ready',
        machineStatus: binding.status,
      });
    }
  }
  return state;
}

export function resolveExamRoom(state: RoomState, room: ExamRoomRecord) {
  const physicalRoom = state.physicalRooms.find((item) => item.id === room.physicalRoomId);
  const floor = state.floors.find((item) => item.id === physicalRoom?.floorId);
  return { physicalRoom, floor };
}

/** Read-only adapter for existing Teacher/Student flows, never persisted. */
export function projectRooms(state: RoomState): Room[] {
  return state.rooms.map((room) => {
    const { physicalRoom, floor } = resolveExamRoom(state, room);
    const available = room.status === 'ready' && physicalRoom?.status === 'active' && floor?.status === 'active';
    return {
      id: room.id,
      building: '',
      floor: floor?.floorNumber ?? 0,
      labName: physicalRoom?.roomCode || 'ยังไม่ระบุห้อง',
      status: !available ? room.status === 'maintenance' ? 'maintenance' : 'unavailable' : 'ready',
      rows: room.rows,
      columns: room.columns,
      deskOrientation: 'front',
      seats: state.seats.filter((seat) => seat.roomId === room.id).map((seat) => {
        const computer = state.computers.find((item) => item.seatId === seat.id);
        const status = !available || !computer || computer.status === 'inactive' ? 'unavailable' : computer.status === 'maintenance' ? 'damaged' : computer.machineStatus || 'online';
        return { seatNo: seat.examSeatNo, machineNo: computer?.computerCode || '', ip: computer?.ipAddress || '', mac: computer?.macAddress || '', status, disabled: !available || !computer || computer.status !== 'ready' };
      }),
    };
  });
}

export function seatHasExamReference(state: RoomState, seatId: string, exams: ExamSession[], assignments: SeatAssignment[]): boolean {
  const seat = state.seats.find((item) => item.id === seatId);
  return Boolean(seat && exams.some((exam) => exam.roomId === seat.roomId && assignments.some((item) => item.examId === exam.id && item.seatNo === seat.examSeatNo)));
}

export function applyRoomAction(state: RoomState, action: RoomAction, exams: ExamSession[] = [], assignments: SeatAssignment[] = [], audit: AuditLog[] = []): RoomActionResult {
  const fail = (error: string): RoomActionResult => ({ success: false, error });
  if (state.fixedFloorFour && (action.type === 'floor' || action.type === 'physicalRoom'
    || (action.type === 'room' && (!action.id || !state.rooms.some((room) => room.id === action.id && room.physicalRoomId === action.physicalRoomId)))
    || (action.type === 'delete' && action.entity !== 'computers'))) {
    return fail('รายชื่อชั้นและห้องสอบกำหนดไว้แล้ว');
  }
  const next = structuredClone(state);
  const activeRoom = (roomId: string) => {
    const room = state.rooms.find((item) => item.id === roomId);
    if (!room) return false;
    const { physicalRoom, floor } = resolveExamRoom(state, room);
    return room.status === 'ready' && physicalRoom?.status === 'active' && floor?.status === 'active';
  };

  if (action.type === 'floor') {
    if (action.id && !state.floors.some((item) => item.id === action.id)) return fail('ไม่พบชั้น');
    if (!Number.isInteger(action.floorNumber) || action.floorNumber < 0 || action.floorNumber > 200) return fail('หมายเลขชั้นต้องเป็นจำนวนเต็ม 0–200');
    if (!['active', 'inactive'].includes(action.status)) return fail('สถานะชั้นไม่ถูกต้อง');
    if (state.floors.some((item) => item.id !== action.id && item.floorNumber === action.floorNumber)) return fail('มีหมายเลขชั้นนี้แล้ว');
    const record = { id: action.id || newId('floor'), floorNumber: action.floorNumber, status: action.status };
    next.floors = [...next.floors.filter((item) => item.id !== record.id), record];
  } else if (action.type === 'physicalRoom') {
    const old = state.physicalRooms.find((item) => item.id === action.id);
    if (action.id && !old) return fail('ไม่พบห้องในชั้น');
    const floor = state.floors.find((item) => item.id === action.floorId);
    if (!floor || (floor.status !== 'active' && old?.floorId !== floor.id)) return fail('กรุณาเลือกชั้นที่เปิดใช้งาน');
    const roomCode = normalizeRoomCode(action.roomCode);
    if (!roomCode || roomCode.length > 80) return fail('รหัสห้องต้องมี 1–80 ตัวอักษร');
    const keepsLegacyCode = Boolean(old && normalizeRoomCode(old.roomCode) === roomCode);
    if (!keepsLegacyCode && getRoomSuffixForFloor(roomCode, floor.floorNumber) === null) return fail('รหัสห้องใหม่ต้องสร้างจากหมายเลขชั้นและรหัสย่อย/เลขห้อง');
    if (!['active', 'inactive'].includes(action.status)) return fail('สถานะห้องในชั้นไม่ถูกต้อง');
    if (state.physicalRooms.some((room) => room.id !== action.id && room.floorId === floor.id && normalized(room.roomCode) === normalized(roomCode))) return fail('มีรหัสห้องนี้ในชั้นที่เลือกแล้ว');
    if (old && old.floorId !== floor.id && state.rooms.some((room) => room.physicalRoomId === old.id)) return fail('ไม่สามารถย้ายห้องที่เปิดเป็นห้องสอบแล้วไปยังชั้นอื่นได้');
    const record = { id: action.id || newId('physical_room'), floorId: floor.id, roomCode, status: action.status };
    next.physicalRooms = [...next.physicalRooms.filter((item) => item.id !== record.id), record];
  } else if (action.type === 'room') {
    const old = state.rooms.find((item) => item.id === action.id);
    if (action.id && !old) return fail('ไม่พบห้องสอบ');
    const floor = state.floors.find((item) => item.id === action.floorId);
    const physicalRoom = state.physicalRooms.find((item) => item.id === action.physicalRoomId);
    if (!floor || !physicalRoom || physicalRoom.floorId !== floor.id) return fail('ชั้นและห้องที่เลือกไม่สัมพันธ์กัน');
    if ((!old || old.physicalRoomId !== physicalRoom.id) && (floor.status !== 'active' || physicalRoom.status !== 'active')) return fail('ห้องหรือชั้นนี้ปิดใช้งาน ไม่สามารถเปิดเป็นห้องสอบได้');
    if (state.rooms.some((room) => room.id !== action.id && room.physicalRoomId === physicalRoom.id)) return fail('ห้องนี้ถูกเปิดเป็นห้องสอบแล้ว');
    if (!Object.hasOwn(readinessLabels, action.status)) return fail('สถานะห้องสอบไม่ถูกต้อง');
    const hasDependents = Boolean(old && (state.seats.some((seat) => seat.roomId === old.id) || exams.some((exam) => exam.roomId === old.id)));
    if (old && old.physicalRoomId !== physicalRoom.id && hasDependents) return fail('ไม่สามารถเปลี่ยนห้องจริงได้ เนื่องจากห้องสอบนี้มีผังหรือประวัติการสอบอ้างอิง');
    const record = { id: action.id || newId('room'), physicalRoomId: physicalRoom.id, status: action.status, rows: old?.rows || 0, columns: old?.columns || 0 };
    next.rooms = [...next.rooms.filter((item) => item.id !== record.id), record];
  } else if (action.type === 'layout') {
    const room = next.rooms.find((item) => item.id === action.roomId);
    if (!room || !activeRoom(room.id)) return fail('กรุณาเลือกห้องสอบที่พร้อมใช้งาน');
    if (!validRoomDimensions(action.rows, action.columns)) return fail('กำหนดผัง 1–100 แถว/คอลัมน์ รวมไม่เกิน 1,000 ตำแหน่ง หรือ 0 × 0 เพื่อล้างผัง');
    const edits = action.positions || [];
    const byPosition = new Map(edits.map((position) => [positionKey(position), position.kind]));
    if (byPosition.size !== edits.length || edits.some((position) => !withinRoomLayout(position, action) ||
      (position.kind !== 'seat' && position.kind !== 'unused'))) return fail('ตำแหน่งในผังซ้ำหรืออยู่นอกขอบเขต');

    const roomExams = exams.filter((exam) => exam.roomId === room.id);
    const liveExams = roomExams.filter((exam) => getEffectiveExamStatus(exam) !== 'completed');
    const roomSeats = state.seats.filter((seat) => seat.roomId === room.id);
    const removed = roomSeats.filter((seat) => !withinRoomLayout(seat, action) || byPosition.get(positionKey(seat)) === 'unused');
    const auditSeatIds = new Set(audit.flatMap(({ fromSeatId, toSeatId }) => [fromSeatId, toSeatId]));
    for (const seat of removed) {
      const device = state.computers.find((item) => item.seatId === seat.id);
      if (device) return fail(`ไม่สามารถนำที่นั่ง ${seat.seatCode} ออกจากผังได้ มีเครื่อง ${device.computerCode} ผูกอยู่`);
      if (auditSeatIds.has(seat.id) || seatHasExamReference(state, seat.id, roomExams, assignments)) return fail(`ไม่สามารถลบที่นั่ง ${seat.seatCode} ที่มีประวัติการจัดสอบอ้างอิง`);
      if (liveExams.some(({ layout }) => !layout ||
        (seat.row >= layout.firstRow && seat.row < layout.firstRow + layout.rows && seat.column <= layout.columns))) {
        return fail(`ที่นั่ง ${seat.seatCode} อยู่ในพื้นที่ที่มีรอบสอบจองไว้`);
      }
    }
    const clipped = roomExams.find(({ layout }) => layout &&
      (layout.firstRow + layout.rows - 1 > action.rows || layout.columns > action.columns) &&
      (layout.firstRow + layout.rows - 1 <= room.rows && layout.columns <= room.columns));
    if (clipped?.layout) return fail(`ผังใหม่ไม่ครอบคลุมตำแหน่ง ${seatCode(clipped.layout.firstRow + clipped.layout.rows - 1, clipped.layout.columns)} ที่รอบสอบอ้างอิง`);
    if ((action.rows < room.rows || action.columns < room.columns) && liveExams.some((exam) => !exam.layout)) return fail('ไม่สามารถลดผังที่มีรอบสอบจองพื้นที่ทั้งห้อง');

    const removedIds = new Set(removed.map(({ id }) => id));
    const seatsByPosition = new Map(roomSeats.map((seat) => [positionKey(seat), seat]));
    const unused = new Set((room.unusedPositions || []).map(positionKey));
    next.seats = next.seats.filter((seat) => !removedIds.has(seat.id));
    const nextUnused: RoomPosition[] = [];
    for (const position of roomPositions(action)) {
      const { row, column } = position;
      const key = positionKey(position);
      const edit = byPosition.get(key);
      if (edit === 'unused' || (!edit && unused.has(key))) nextUnused.push(position);
      else if (!seatsByPosition.has(key) && (edit === 'seat' || !withinRoomLayout(position, room))) {
        next.seats.push({ id: newId('seat'), roomId: room.id, row, column, seatCode: seatCode(row, column), examSeatNo: `${rowLabel(row)}${column}` });
      }
    }
    if (nextUnused.length) room.unusedPositions = nextUnused;
    else delete room.unusedPositions;
    room.rows = action.rows;
    room.columns = action.columns;
  } else if (action.type === 'computer') {
    const old = state.computers.find((item) => item.id === action.id);
    if (action.id && !old) return fail('ไม่พบเครื่องคอมพิวเตอร์');
    const values = { computerCode: action.computerCode.trim(), serialNumber: action.serialNumber.trim(), ipAddress: action.ipAddress.trim(), macAddress: normalizeMac(action.macAddress) };
    const legacyStatusUpdate = old && !old.serialNumber && old.status !== action.status && old.seatId === action.seatId &&
      old.computerCode === values.computerCode && old.ipAddress === values.ipAddress && normalizeMac(old.macAddress) === values.macAddress;
    if (!values.computerCode || (!values.serialNumber && !legacyStatusUpdate) || values.computerCode.length > 80 || values.serialNumber.length > 120) return fail('กรุณาระบุหมายเลขเครื่องและ Serial Number ให้ครบถ้วน');
    if (!validIp(values.ipAddress)) return fail('IP Address ไม่ถูกต้อง กรุณาระบุ IPv4');
    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(values.macAddress)) return fail('MAC Address ไม่ถูกต้อง');
    for (const key of ['computerCode', 'serialNumber', 'ipAddress', 'macAddress'] as const) {
      if (values[key] && state.computers.some((item) => item.id !== action.id && normalized(key === 'macAddress' ? normalizeMac(item[key]) : item[key]) === normalized(values[key]))) return fail(`${({ computerCode: 'หมายเลขเครื่อง', serialNumber: 'Serial Number', ipAddress: 'IP Address', macAddress: 'MAC Address' })[key]} ซ้ำในระบบ`);
    }
    if (!Object.hasOwn(readinessLabels, action.status)) return fail('สถานะเครื่องไม่ถูกต้อง');
    if (action.seatId) {
      const seat = state.seats.find((item) => item.id === action.seatId);
      const room = state.rooms.find((item) => item.id === seat?.roomId);
      const path = room ? resolveExamRoom(state, room) : undefined;
      if (!seat || !room || !path.floor || seat.roomId !== action.roomId || path.floor.id !== action.floorId) return fail('ชั้น ห้อง และที่นั่งไม่สัมพันธ์กัน');
      if (!activeRoom(room.id) && old?.seatId !== seat.id) return fail('ห้องหรือชั้นนี้ไม่พร้อมสำหรับการกำหนดเครื่องใหม่');
      if (state.computers.some((item) => item.id !== action.id && item.seatId === action.seatId)) return fail('ที่นั่งนี้มีเครื่องคอมพิวเตอร์แล้ว');
    } else if (!old) return fail('กรุณาเลือกที่นั่งสำหรับเครื่องใหม่');
    else if (action.floorId || action.roomId) return fail('กรุณาเลือกที่นั่ง หรือนำเครื่องออกจากที่นั่งอย่างชัดเจน');
    if (old && (audit.some((event) => event.fromDeviceId === old.id || event.toDeviceId === old.id) ||
      (old.seatId && seatHasExamReference(state, old.seatId, exams, assignments))) && (old.seatId !== action.seatId || Object.keys(values).some((key) => {
      if (key === 'serialNumber' && !old.serialNumber) return false;
      return values[key as keyof typeof values] !== old[key as keyof typeof values];
    }))) return fail('เครื่องนี้มีประวัติการจัดสอบอ้างอิง ไม่สามารถย้ายหรือเปลี่ยนข้อมูลประจำเครื่องได้');
    const record = { ...values, id: action.id || newId('computer'), seatId: action.seatId, status: action.status, machineStatus: old?.status === action.status ? old.machineStatus : undefined };
    next.computers = [...next.computers.filter((item) => item.id !== record.id), record];
  } else {
    if (!state[action.entity].some((item) => item.id === action.id)) return fail('ไม่พบข้อมูล');
    if (action.entity === 'floors') {
      if (state.physicalRooms.some((room) => room.floorId === action.id)) return fail('ไม่สามารถลบชั้นที่มีห้องในชั้นอ้างอิง');
      next.floors = next.floors.filter((item) => item.id !== action.id);
    } else if (action.entity === 'physicalRooms') {
      if (state.rooms.some((room) => room.physicalRoomId === action.id)) return fail('ไม่สามารถลบห้องในชั้นที่เปิดเป็นห้องสอบแล้ว กรุณาปิดใช้งานแทน');
      next.physicalRooms = next.physicalRooms.filter((item) => item.id !== action.id);
    } else if (action.entity === 'rooms') {
      if (state.seats.some((seat) => seat.roomId === action.id) || exams.some((exam) => exam.roomId === action.id)) return fail('ไม่สามารถลบห้องสอบที่มีที่นั่งหรือประวัติการสอบอ้างอิง กรุณาปิดใช้งานแทน');
      next.rooms = next.rooms.filter((item) => item.id !== action.id);
    } else {
      const device = state.computers.find((item) => item.id === action.id)!;
      if (audit.some((event) => event.fromDeviceId === device.id || event.toDeviceId === device.id) ||
        (device.seatId && seatHasExamReference(state, device.seatId, exams, assignments))) return fail('ไม่สามารถลบเครื่องที่มีประวัติการจัดสอบอ้างอิง');
      next.computers = next.computers.filter((item) => item.id !== action.id);
    }
  }
  return { success: true, state: next };
}
