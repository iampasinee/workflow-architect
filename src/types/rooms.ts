import type { MachineStatus } from '../types';

export type DeviceReadiness = 'ready' | 'maintenance' | 'inactive';
export interface FloorRecord {
  id: string;
  floorNumber: number;
  status: 'active' | 'inactive';
}
export interface PhysicalRoomRecord {
  id: string;
  floorId: string;
  roomCode: string;
  status: 'active' | 'inactive';
}
export interface ExamRoomRecord {
  id: string;
  physicalRoomId: string;
  status: DeviceReadiness;
  rows: number;
  columns: number;
  unusedPositions?: (RoomPosition & { kind?: 'aisle' | 'unused' })[];
}
export interface RoomPosition { row: number; column: number }
export interface RoomPositionEdit extends RoomPosition { kind: 'seat' | 'unused' | 'aisle' }
export interface RoomSeatRecord extends RoomPosition {
  id: string;
  roomId: string;
  seatCode: string;
  /** Compatibility with existing exam seat assignments; never rename on resize. */
  examSeatNo: string;
}
export interface ComputerDeviceRecord {
  id: string;
  computerCode: string;
  serialNumber: string;
  ipAddress: string;
  macAddress: string;
  seatId: string | null;
  status: DeviceReadiness;
  /** Runtime simulation state is distinct from registered readiness. */
  machineStatus?: MachineStatus;
}
export interface RoomState {
  fixedFloorFour?: boolean;
  version: 2;
  floors: FloorRecord[];
  physicalRooms: PhysicalRoomRecord[];
  rooms: ExamRoomRecord[];
  seats: RoomSeatRecord[];
  computers: ComputerDeviceRecord[];
}
export type RoomAction =
  | { type: 'floor'; id?: string; floorNumber: number; status: FloorRecord['status'] }
  | { type: 'physicalRoom'; id?: string; floorId: string; roomCode: string; status: PhysicalRoomRecord['status'] }
  | { type: 'room'; id?: string; floorId: string; physicalRoomId: string; status: DeviceReadiness }
  | { type: 'layout'; roomId: string; rows: number; columns: number; positions?: RoomPositionEdit[] }
  | { type: 'computer'; id?: string; computerCode: string; serialNumber: string; ipAddress: string; macAddress: string; seatId: string | null; floorId: string; roomId: string; status: DeviceReadiness }
  | { type: 'delete'; entity: 'floors' | 'physicalRooms' | 'rooms' | 'computers'; id: string };
export interface RoomActionResult { success: boolean; error?: string; state?: RoomState }
