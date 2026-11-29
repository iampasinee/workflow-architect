import type { Student } from '../types';
import type { AcademicState } from '../types/academic';
import type { MockAuthUser } from '../types/auth';
import { normalizeAuthEmail, normalizeStudentCode, parseStudentUniversityEmail } from './authState';
import { normalizeStudentName, studentAcademicError, studentIdentityError, type StudentImportContext } from './studentMaster';

export const rosterHeader = ['ลำดับ', 'เลขประจำตัวนักศึกษา', 'อีเมล', 'ชื่อ - สกุล'];
const headerKey = (text: string) => text.trim().toLowerCase().replace(/[\s_-]/g, '');

function rosterRows(table: string[][]) {
  const headers = (table[0] || []).map(headerKey);
  const code = headers.findIndex((key) => ['studentcode', 'studentid', 'เลขประจำตัวนักศึกษา', 'รหัสนักศึกษา'].includes(key));
  const name = headers.findIndex((key) => ['fullname', 'ชื่อสกุล', 'ชื่อนามสกุล'].includes(key));
  let email = headers.findIndex((key) => ['email', 'อีเมล', 'อีเมล์'].includes(key));
  if (email < 0 && code === 1 && name === 3 && !headers[2]) email = 2;
  if (Math.min(code, name, email) < 0) throw new Error('ไม่พบหัวคอลัมน์รหัสนักศึกษา อีเมล หรือชื่อ-สกุล กรุณาตรวจสอบไฟล์ตามตัวอย่าง');
  const admissionYear = headers.findIndex((key) => ['admissionyear', 'ปีที่เข้าศึกษา'].includes(key));
  const rows = table.slice(1).map((row, index) => {
    return {
      line: index + 2, studentCode: normalizeStudentCode(row[code] || ''),
      fullName: normalizeStudentName(row[name] || ''), email: normalizeAuthEmail(row[email] || ''),
      admissionYear: (row[admissionYear] || '').trim(),
    };
  });
  if (!rows.length) throw new Error('ไฟล์นี้ไม่มีรายชื่อนักศึกษา');
  return rows;
}

export function reviewRoster(table: string[][], students: Student[]) {
  const seen = new Set<string>();
  return rosterRows(table).map((row) => {
    let error = '';
    if (!/^\d{10,15}$/.test(row.studentCode) || !row.fullName) error = 'รหัสหรือชื่อไม่ครบ';
    else if (row.email !== 's' + row.studentCode + '@email.kmutnb.ac.th') error = 'อีเมลไม่ตรงกับรหัสนักศึกษา';
    else if (seen.has(row.studentCode)) error = 'รหัสซ้ำในไฟล์';
    seen.add(row.studentCode);
    const matches = students.filter((student) => normalizeStudentCode(student.studentCode) === row.studentCode);
    return { ...row, student: matches[0], error: error || (matches.length !== 1 ? 'ไม่พบรายชื่อที่ตรงกันเพียงคนเดียวในตอนเรียน' : '') };
  });
}

export const importRowLabels = {
  NEW_VALID: 'พร้อมเพิ่ม',
  EXISTING_MATCH: 'มีข้อมูลตรงกันในระบบ',
  DUPLICATE_IN_FILE: 'แถวซ้ำในไฟล์',
  IDENTITY_CONFLICT: 'ข้อมูลตัวตนขัดแย้ง',
  INVALID_ROW: 'ข้อมูลไม่ถูกต้อง',
  ADMISSION_YEAR_CONFLICT: 'ปีที่เข้าศึกษาขัดแย้ง',
};
type ImportRowStatus = keyof typeof importRowLabels;

function groupByIdentity<T>(records: T[], keyOf: (record: T) => string) {
  const index = new Map<string, T[]>();
  for (const record of records) {
    const key = keyOf(record);
    const group = index.get(key);
    if (group) group.push(record);
    else index.set(key, [record]);
  }
  return index;
}

export function reviewNewStudents(
  table: string[][], students: Student[], accounts: MockAuthUser[], academic: AcademicState, scope: StudentImportContext,
) {
  const rows = rosterRows(table);
  const academicError = studentAcademicError(academic, scope);
  const byCode = new Map<string, (typeof rows)[number]>();
  const byEmail = new Map<string, string>();
  const codeConflicts = new Set<string>();
  const emailConflicts = new Set<string>();
  for (const row of rows) {
    const first = byCode.get(row.studentCode);
    if (row.studentCode && !first) byCode.set(row.studentCode, row);
    if (first && (first.email !== row.email || first.fullName !== row.fullName ||
        (first.admissionYear || String(scope.admissionYear)) !== (row.admissionYear || String(scope.admissionYear)))) {
      codeConflicts.add(row.studentCode);
    }
    if (row.email && byEmail.has(row.email) && byEmail.get(row.email) !== row.studentCode) emailConflicts.add(row.email);
    if (row.email) byEmail.set(row.email, row.studentCode);
  }
  const existingByCode = groupByIdentity(students, (student) => normalizeStudentCode(student.studentCode));
  const existingByEmail = groupByIdentity(students, (student) => normalizeAuthEmail(student.email));
  const accountsByEmail = groupByIdentity(accounts, (account) => normalizeAuthEmail(account.email));
  return rows.map((row) => {
    const result = (status: ImportRowStatus, error = '') => ({ ...row, status, error });
    const matches = [...new Set([...(existingByCode.get(row.studentCode) || []), ...(existingByEmail.get(row.email) || [])])];
    const existing = matches[0];
    if (codeConflicts.has(row.studentCode) || emailConflicts.has(row.email)) {
      return result('IDENTITY_CONFLICT', 'รหัสหรืออีเมลซ้ำแต่ข้อมูลในไฟล์ไม่ตรงกัน');
    }
    if (matches.length > 1 ||
        (existing && (normalizeStudentCode(existing.studentCode) !== row.studentCode || normalizeAuthEmail(existing.email) !== row.email ||
          normalizeStudentName(existing.fullName) !== row.fullName)) ||
        accountsByEmail.get(row.email)?.some((account) => account.subjectId !== existing?.id)) {
      return result('IDENTITY_CONFLICT', 'รหัส อีเมล หรือชื่อไม่ตรงกับข้อมูลในระบบ');
    }
    if (row.studentCode && byCode.get(row.studentCode) !== row) return result('DUPLICATE_IN_FILE');
    const invalid = studentIdentityError(row) || academicError;
    if (invalid) return result('INVALID_ROW', invalid);
    if ((row.admissionYear && row.admissionYear !== String(scope.admissionYear)) ||
        (existing ? existing.admissionYear !== scope.admissionYear : parseStudentUniversityEmail(row.email)?.admissionYear !== scope.admissionYear)) {
      return result('ADMISSION_YEAR_CONFLICT', 'ปีที่เข้าศึกษาไม่ตรงกับข้อมูลในไฟล์หรือข้อมูลที่มีอยู่');
    }
    if (existing && (existing.majorId !== scope.majorId || (scope.classGroupId && existing.classGroupId !== scope.classGroupId))) {
      return result('IDENTITY_CONFLICT', 'สาขาวิชาหรือกลุ่มเรียนไม่ตรงกับข้อมูลเดิม');
    }
    return result(existing ? 'EXISTING_MATCH' : 'NEW_VALID');
  });
}

export async function readRosterFile(file: File): Promise<string[][]> {
  if (file.size > 10 * 1024 * 1024) throw new Error('กรุณาเลือกไฟล์ไม่เกิน 10 MB');
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'csv') {
    const { parse } = await import('papaparse');
    const result = parse<string[]>(await file.text(), { delimiter: ',', skipEmptyLines: 'greedy' });
    if (result.errors.length) throw new Error('อ่าน CSV ไม่สำเร็จ กรุณาตรวจสอบเครื่องหมายคำพูดและคอลัมน์');
    return result.data;
  }
  if (extension === 'xlsx') {
    const { readSheet } = await import('read-excel-file/browser');
    try {
      return (await readSheet(file, 1)).map((row) => row.map((cell) => String(cell ?? '')));
    } catch {
      throw new Error('อ่านไฟล์ Excel ไม่สำเร็จ กรุณาตรวจสอบไฟล์ .xlsx และข้อมูลในชีตแรก');
    }
  }
  if (extension !== 'pdf') throw new Error('รองรับ CSV, Excel (.xlsx) และ PDF แบบข้อความ');
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task = pdf.getDocument({ data: await file.arrayBuffer(), enableXfa: false });
  try {
    const doc = await task.promise;
    const rows = [rosterHeader];
    for (let pageNo = 1; pageNo <= doc.numPages; pageNo++) {
      const page = await doc.getPage(pageNo);
      const content = await page.getTextContent();
      const lines: { y: number; parts: { x: number; text: string }[] }[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        let line = lines.find((candidate) => Math.abs(candidate.y - item.transform[5]) < 2);
        if (!line) { line = { y: item.transform[5], parts: [] }; lines.push(line); }
        line.parts.push({ x: item.transform[4], text: item.str.trim() });
      }
      let count = 0;
      for (const line of lines.sort((a, b) => b.y - a.y)) {
        const text = line.parts.sort((a, b) => a.x - b.x).map((part) => part.text).join(' ');
        if (!/^\d+(?:\s|$)|\d{4}|@/.test(text)) continue;
        const match = /^(?:(\d+)\s+)?([\d-]{10,20})\s+(\S+@\S+)\s+(.+)$/i.exec(text);
        if (!match) throw new Error('อ่านแถวข้อมูลใน PDF หน้า ' + pageNo + ' ไม่ได้ กรุณาใช้ตารางข้อความตามตัวอย่างหรือส่งออกเป็น CSV');
        rows.push([match[1] || '', match[2], match[3], match[4]]);
        count++;
      }
      if (!count) throw new Error('ไม่พบตารางข้อความใน PDF หน้า ' + pageNo + ' หากเป็นภาพสแกน กรุณาใช้ CSV หรือ Excel');
    }
    return rows;
  } catch (error) {
    if (error instanceof Error && /^(อ่านแถวข้อมูล|ไม่พบตารางข้อความ)/.test(error.message)) throw error;
    throw new Error('อ่านไฟล์ PDF ไม่สำเร็จ กรุณาใช้ PDF แบบตารางข้อความที่เปิดอ่านได้');
  } finally {
    await task.destroy();
  }
}

