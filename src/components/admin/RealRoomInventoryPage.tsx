import { useEffect, useRef, useState } from 'react';
import { api, AuthError } from '../../services/realApi';
import { directoryMessage } from '../../services/realDirectory';
import { projectRooms, rowLabel } from '../../services/roomState';
import type {
  ComputerDeviceRecord, DeviceReadiness, FloorRecord, RoomAction, RoomActionResult, RoomState,
} from '../../types/rooms';
import { RoomComputerSetupView } from './RoomComputerSetup';

type RoomRow = {
  physicalRoomId: string; roomCode: string; physicalStatus: FloorRecord['status'];
  floorId: string; floorNumber: number; floorStatus: FloorRecord['status'];
  id: string | null; status: DeviceReadiness | null; rows: number | null; columns: number | null;
  version: number | null; readyCapacity: number;
};
type DeviceRow = Omit<ComputerDeviceRecord, 'ipAddress' | 'macAddress'> & {
  ipAddress: string | null; macAddress: string | null; version: number;
};
type Layout = {
  seats: { id: string; row: number; col: number; seatCode: string }[];
  unusedPositions: { row: number; col: number; kind: 'aisle' | 'unused' }[];
};

async function loadInventory(signal?: AbortSignal) {
  const [{ items: roomRows }, { items: devices }] = await Promise.all([
    api<{ items: RoomRow[] }>('/rooms', undefined, signal),
    api<{ items: DeviceRow[] }>('/devices', undefined, signal),
  ]);
  const state: RoomState = {
    version: 2, fixedFloorFour: true,
    floors: [...new Map(roomRows.map(row => [row.floorId, {
      id: row.floorId, floorNumber: row.floorNumber, status: row.floorStatus,
    }])).values()],
    physicalRooms: roomRows.map(row => ({
      id: row.physicalRoomId, roomCode: row.roomCode, floorId: row.floorId, status: row.physicalStatus,
    })),
    rooms: [], seats: [],
    computers: devices.map(row => ({ ...row, ipAddress: row.ipAddress ?? '', macAddress: row.macAddress ?? '' })),
  };
  for (const item of roomRows) {
    if (!item.id || !item.status) continue;
    const { seats, unusedPositions } = await api<Layout>('/rooms/' + item.id + '/seats', undefined, signal);
    state.rooms.push({
      id: item.id, physicalRoomId: item.physicalRoomId, status: item.status, rows: item.rows ?? 0, columns: item.columns ?? 0,
      unusedPositions: unusedPositions.map(({ row, col, kind }) => ({ row, column: col, kind })),
    });
    for (const { id, row, col, seatCode } of seats) {
      state.seats.push({ id, roomId: item.id, row, column: col, seatCode, examSeatNo: `${rowLabel(row)}${col}` });
    }
  }
  return {
    state,
    versions: new Map([...roomRows, ...devices].flatMap(row =>
      row.id && row.version ? [[row.id, row.version] as const] : [])),
    capacity: new Map(roomRows.flatMap(row => row.id ? [[row.id, row.readyCapacity] as const] : [])),
  };
}

export function RealRoomInventoryPage({ csrf, route }: { csrf: string; route: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadInventory>>>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const idempotencyKeys = useRef(new Map<string, string>());

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    loadInventory(controller.signal).then(setData).catch(failure => {
      if (!controller.signal.aborted) setError(directoryMessage(failure));
    });
    return () => controller.abort();
  }, [revision]);

  async function save(endpoint: string, body: object, id?: string) {
    if (id) return api(endpoint + '/' + id, { method: 'PUT', csrf, body, version: data?.versions.get(id) });
    const fingerprint = JSON.stringify([endpoint, body]);
    const idempotencyKey = idempotencyKeys.current.get(fingerprint) ?? crypto.randomUUID();
    idempotencyKeys.current.set(fingerprint, idempotencyKey);
    try {
      const result = await api(endpoint, { csrf, body, idempotencyKey });
      idempotencyKeys.current.delete(fingerprint);
      return result;
    } catch (failure) {
      if (failure instanceof AuthError && failure.status < 500) idempotencyKeys.current.delete(fingerprint);
      throw failure;
    }
  }

  async function dispatch(action: RoomAction) {
    if (action.type === 'room') return save('/rooms', { physicalRoomId: action.physicalRoomId, status: action.status }, action.id);
    if (action.type === 'layout') {
      const room = data?.state.rooms.find(item => item.id === action.roomId);
      if (!room) throw new AuthError(404, 'ROOM_NOT_FOUND');
      const { rows, columns, positions } = action;
      return save('/rooms', { physicalRoomId: room.physicalRoomId, status: room.status, layout: { rows, columns, positions } }, room.id);
    }
    if (action.type === 'computer') {
      const { computerCode, serialNumber, ipAddress, macAddress, status, seatId } = action;
      return save('/devices', { computerCode, serialNumber, ipAddress, macAddress, status, seatId }, action.id);
    }
    if (action.type === 'delete' && (action.entity === 'rooms' || action.entity === 'computers')) {
      return api((action.entity === 'rooms' ? '/rooms/' : '/devices/') + action.id,
        { method: 'DELETE', csrf, version: data?.versions.get(action.id) });
    }
    throw new AuthError(403, 'ROLE_DENIED');
  }

  async function manageRooms(action: RoomAction): Promise<RoomActionResult> {
    if (inFlight.current) return { success: false };
    inFlight.current = true;
    setBusy(true);
    try {
      await dispatch(action);
      try { setData(await loadInventory()); }
      catch (failure) { setError(directoryMessage(failure)); }
      return { success: true };
    } catch (failure) {
      return { success: false, error: directoryMessage(failure) };
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
    {error} <button type="button" className="underline" onClick={() => setRevision(value => value + 1)}>โหลดข้อมูลล่าสุด</button>
  </p>;
  if (!data) return <p role="status">กำลังโหลดห้องและคอมพิวเตอร์</p>;
  return <RoomComputerSetupView state={data.state} rooms={projectRooms(data.state)} activeAdminRoute={route}
    busy={busy} manageRooms={manageRooms} realCapacity={data.capacity} />;
}
