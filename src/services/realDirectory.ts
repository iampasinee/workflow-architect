import type { Student } from '../types';
import { api, AuthError } from './realApi';

export interface StudentRow {
  id: string;
  code: string;
  fullName: string;
  email: string;
  status: Student['accountStatus'];
  registration: 'activated' | 'not_activated';
  majorId: string;
  admissionYear: number;
  classGroupId: string | null;
  facultyName: string | null;
  departmentName: string | null;
  yearLevel: number | null;
  accountId: string | null;
  version: number;
}

export function projectStudent(row: StudentRow) {
  return {
    id: row.id, studentCode: row.code, fullName: row.fullName, email: row.email,
    majorId: row.majorId, admissionYear: row.admissionYear, classGroupId: row.classGroupId ?? undefined,
    faculty: row.facultyName ?? '', department: row.departmentName ?? '', year: row.yearLevel ?? 0,
    version: row.version, linkedAccountId: row.accountId, registered: row.registration === 'activated',
    isFirstTime: row.registration !== 'activated', accountStatus: row.status,
    faceReferenceUrl: '', faceReferenceStatus: 'missing' as const,
  };
}

export async function listAll<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null | undefined;
  do {
    const query = new URLSearchParams({ limit: '200' });
    if (cursor) query.set('cursor', cursor);
    const page = await api<{ items: T[]; nextCursor?: string | null }>(path + '?' + query, undefined, signal);
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return items;
}

const messages: Record<string, string> = {
  AUTH_REQUIRED: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
  ACADEMIC_DUPLICATE: 'มีรหัสหรืออีเมลนี้ในระบบแล้ว',
  ACADEMIC_REFERENCED: 'ข้อมูลนี้มีรายการอ้างอิงอยู่ กรุณาเปลี่ยนสถานะแทนการลบ',
  MASTER_REFERENCED: 'ข้อมูลนี้เชื่อมกับบัญชีแล้วและลบไม่ได้',
  ADMIN_REFERENCED: 'บัญชีผู้ดูแลระบบนี้มีการใช้งานหรือมีข้อมูลอ้างอิงแล้ว',
  BOOTSTRAP_ADMIN_PROTECTED: 'ระบบสงวนสถานะของบัญชีผู้ดูแลระบบคนแรก',
  ADMIN_IDENTITY_PROTECTED: 'ระบบสงวนอีเมลหลักและสิทธิ์ของบัญชีเดิม',
  LINKED_EMAIL_CHANGE_REQUIRED: 'อีเมลนี้ผูกกับบัญชีอยู่ กรุณาใช้ขั้นตอนเปลี่ยนตัวตนที่ได้รับอนุมัติ',
  INVALID_MASTER_IDENTITY: 'กรุณาตรวจสอบรหัส ชื่อ และอีเมลสถาบัน',
  INVALID_ADMISSION_YEAR: 'ปีที่เข้าศึกษาไม่ถูกต้อง',
  INVALID_ACADEMIC_PARENT: 'กรุณาเลือกคณะ ภาควิชา หรือสาขาวิชาที่สัมพันธ์กัน',
  INVALID_CLASS_GROUP: 'กลุ่มเรียนไม่ตรงกับสาขาวิชาและปีที่เข้าศึกษา',
  STUDENT_COHORT_MISMATCH: 'กลุ่มเรียนต้องตรงกับสาขาวิชาและปีที่เข้าศึกษาของนักศึกษา',
  GROUP_REASSIGNMENT_REQUIRED: 'กรุณายืนยันการย้ายนักศึกษาจากกลุ่มเรียนเดิม',
  STALE_VERSION: 'รายการมีการเปลี่ยนแปลง กรุณาโหลดข้อมูลล่าสุด',
  INVALID_CURSOR: 'ข้อมูลการแบ่งหน้าหมดอายุ กรุณาโหลดรายชื่อใหม่',
  PROVISIONING_DENIED: 'บัญชีผู้ดูแลระบบนี้ไม่มีสิทธิ์จัดเตรียมบัญชี',
  INELIGIBLE_MASTER: 'ข้อมูลบัญชีหรือสังกัดยังไม่พร้อมสำหรับการเปิดใช้งาน',
  ISSUANCE_DENIED: 'บัญชีนี้ยังออกข้อมูลเปิดใช้งานไม่ได้',
  INVALID_IMPORT_TABLE: 'อ่านตารางในไฟล์ไม่ได้ กรุณาตรวจสอบรูปแบบตามตัวอย่าง',
  IMPORT_HEADERS_REQUIRED: 'ไม่พบหัวคอลัมน์รหัสนักศึกษา อีเมล หรือชื่อและนามสกุล',
  IMPORT_LIMIT_EXCEEDED: 'ไฟล์มีจำนวนแถวหรือขนาดตารางเกินขีดจำกัด',
  PDF_TEXT_TABLE_REQUIRED: 'ไม่พบตารางข้อความใน PDF กรุณาใช้ PDF แบบข้อความ, CSV หรือ Excel',
  IMPORT_FILE_SIZE: 'กรุณาเลือกไฟล์ที่มีข้อมูลและขนาดไม่เกิน 10 MB',
  IMPORT_FORMAT_UNSUPPORTED: 'รองรับ CSV, Excel (.xlsx) และ PDF แบบข้อความ',
  STALE_IMPORT_PREVIEW: 'ข้อมูลในระบบเปลี่ยนแปลงแล้ว กรุณาตรวจไฟล์อีกครั้ง',
  IMPORT_REVIEW_REQUIRED: 'ผลตรวจหมดอายุหรือยังไม่พร้อมบันทึก กรุณาตรวจไฟล์อีกครั้ง',
  IMPORT_ACADEMIC_SCOPE_REQUIRED: 'หากต้องการสร้างข้อมูลนักศึกษาใหม่ กรุณาระบุสาขาวิชาและปีที่เข้าศึกษา',
  EMPTY_IMPORT: 'ไฟล์นี้ไม่มีรายชื่อนักศึกษา',
  COURSE_CODE_EXISTS: 'มีรหัสรายวิชานี้ในระบบแล้ว',
  COURSE_REFERENCED: 'รายวิชานี้มีตอนเรียนอ้างอิงอยู่',
  COURSE_PLAN_REFERENCED: 'กรุณาลบแผนเปิดสอนของรายวิชาก่อนลบ',
  COURSE_COHORT_REFERENCED: 'คณะหรือภาควิชาที่เลือกขัดแย้งกับกลุ่มนักศึกษาในตอนเรียน',
  INACTIVE_COURSE: 'กรุณาเลือกรายวิชาที่เปิดใช้งาน',
  INVALID_COURSE: 'กรุณาตรวจสอบรหัสและชื่อรายวิชา',
  COURSE_IMPORT_HEADERS_REQUIRED: 'ไฟล์ต้องมีหัวคอลัมน์ courseCode และ courseName ตามตัวอย่าง',
  STALE_SECTION_NUMBERS: 'หมายเลขตอนเรียนเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่เพื่อทบทวนร่าง',
  SECTION_NOT_FOUND: 'ไม่พบตอนเรียนที่เข้าถึงได้',
  SECTION_NUMBER_EXISTS: 'หมายเลขตอนเรียนซ้ำในรายวิชาและภาคการศึกษานี้',
  SECTION_EXAM_REFERENCED: 'ตอนเรียนนี้มีรอบสอบอ้างอิงอยู่',
  INACTIVE_SECTION: 'กรุณาเลือกตอนเรียนและรายวิชาที่เปิดใช้งาน',
  SECTION_MEMBERSHIP_CONFLICT: 'นักศึกษาอยู่ในตอนเรียนอื่นของรายวิชาและภาคการศึกษาเดียวกัน กรุณาใช้การย้ายตอนเรียน',
  SECTION_MEMBER_EXCLUDED: 'รายชื่ออยู่ในรายการยกเว้นของตอนเรียน',
  SECTION_MEMBER_EXISTS: 'นักศึกษาอยู่ในตอนเรียนนี้แล้ว',
  SECTION_MEMBER_NOT_FOUND: 'ไม่พบนักศึกษาในตอนเรียนนี้',
  SECTION_MOVE_OUTSIDE_PERIOD: 'กรุณาเลือกตอนเรียนปลายทางในรายวิชาและภาคการศึกษาเดียวกัน',
  INVALID_ROSTER_STUDENT: 'กรุณาเลือกรายชื่อนักศึกษาที่เปิดใช้งาน',
  STUDENT_NOT_FOUND: 'ไม่พบรหัสนักศึกษาในระบบ',
  INVALID_SECTION_COHORT: 'สาขาวิชาหรือปีที่เข้าศึกษาไม่ตรงกับข้อมูลรายวิชา',
  SECTION_COHORT_OVERLAP: 'กลุ่มนักศึกษาซ้ำกับตอนเรียนอื่นในภาคการศึกษานี้',
  DUPLICATE_COHORT: 'สาขาวิชาและปีที่เข้าศึกษาซ้ำในตอนเรียนนี้',
  DUPLICATE_COHORT_GROUP: 'กลุ่มเรียนซ้ำในตอนเรียนนี้',
  DUPLICATE_ROSTER_EXCEPTION: 'รายชื่อนักศึกษาซ้ำในรายการที่เลือก',
  ROOM_NOT_FOUND: 'ไม่พบห้องสอบหรือที่นั่งที่เลือก',
  DEVICE_NOT_FOUND: 'ไม่พบเครื่องคอมพิวเตอร์ที่เลือก',
  INACTIVE_PHYSICAL_ROOM: 'ห้องหรือชั้นนี้ยังไม่พร้อมใช้งาน',
  ROOM_REFERENCED: 'ห้องหรือที่นั่งมีผังหรือข้อมูลอ้างอิงอยู่',
  DEVICE_REFERENCED: 'เครื่องนี้มีประวัติการจัดสอบอ้างอิง',
  INVALID_ROOM_DIMENSIONS: 'ผังห้องต้องมี 1–100 แถวและคอลัมน์ รวมสูงสุด 1,000 ตำแหน่ง',
  INVALID_ROOM_POSITION: 'ตำแหน่งซ้ำหรืออยู่นอกขอบเขตผัง',
  SEAT_HAS_DEVICE: 'ไม่สามารถนำที่นั่งออกจากผังได้ เนื่องจากมีเครื่องคอมพิวเตอร์ผูกอยู่',
  INVALID_DEVICE_ADDRESS: 'กรุณาตรวจสอบ IPv4 Address และ MAC Address',
  INVALID_DEVICE_IDENTITY: 'กรุณาระบุหมายเลขเครื่องและ Serial Number',
  DEVICE_SEAT_REQUIRED: 'กรุณาเลือกที่นั่งสำหรับเครื่องใหม่',
  INVALID_ROW: 'ข้อมูลในแถวนี้ไม่ถูกต้อง',
  IDENTITY_CONFLICT: 'รหัส อีเมล หรือชื่อขัดแย้งกับข้อมูลเดิม',
  ADMISSION_YEAR_CONFLICT: 'ปีที่เข้าศึกษาขัดแย้งกับข้อมูลเดิมหรือข้อมูลที่เลือก',
  INVALID_SECTION_INSTRUCTOR: 'อาจารย์ในรายการนี้ยังไม่พร้อมสำหรับการมอบหมาย',
  DUPLICATE_SECTION_INSTRUCTOR: 'อาจารย์ผู้สอนหลักและผู้สอนร่วมต้องไม่ซ้ำกัน',
  INVALID_SECTION_NUMBER: 'หมายเลขตอนเรียนต้องเป็นจำนวนเต็มบวก',
  COURSE_NAME_CONFLICT: 'ชื่อรายวิชาขัดแย้งกับข้อมูลเดิมหรือข้อมูลในไฟล์',
  SECTION_ASSIGNMENT_CONFLICT: 'ผู้สอนในไฟล์ขัดแย้งกับข้อมูลตอนเรียนเดิมหรือแถวอื่น',
  MISSING_COURSE_APPROVAL: 'กรุณายืนยันว่าจะสร้างรายวิชาใหม่และเลือกคณะที่รับผิดชอบ',
  TEACHING_IMPORT_HEADERS_REQUIRED: 'หัวคอลัมน์แผนการสอนไม่ตรงกับไฟล์ตัวอย่าง',
  TEACHING_IMPORT_FORMAT_UNSUPPORTED: 'รองรับไฟล์แผนการสอน CSV และ Excel (.xlsx)',
};

export function directoryMessage(failure: unknown) {
  if (failure instanceof AuthError) {
    if (failure.code && messages[failure.code]) return messages[failure.code];
    if (failure.status === 413) return messages.IMPORT_FILE_SIZE;
    if (failure.status === 403) return 'บัญชีนี้ไม่มีสิทธิ์ดำเนินการ';
  }
  return 'บริการข้อมูลตอบกลับไม่สำเร็จ กรุณาลองอีกครั้ง';
}

export async function withDirectoryError<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (failure) {
    throw new Error(directoryMessage(failure), { cause: failure });
  }
}
