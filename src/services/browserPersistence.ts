import { isFullAcademicYear } from '../utils/academicPeriod';

/** Existing per-collection keys remain readable by legacy clients. Only one editing tab is supported. */
export const journalKey = 'securelab_pending_commit_v1';
export const currentAcademicYearKey = 'securelab_current_academic_year';
export const planningAcademicYearKey = 'securelab_planning_academic_year';
const keys = [
  'academic_state', 'academic_schema_version', 'academic_mock_students_v1', 'students', 'teachers',
  'admins', 'mock_auth_users_v1', 'room_state', 'courses', 'cs301_teacher_demo_v1', 'exams',
  'seat_assignments', 'submissions', 'demo_submission_attempts_v1', 'violations', 'security_rules',
  'audit_log', 'language', 'migration_originals_v1',
].map((suffix) => 'securelab_' + suffix).concat(currentAcademicYearKey, planningAcademicYearKey);

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export class PersistenceError extends Error {}
const invalid = (key: string): never => { throw new PersistenceError('ตรวจสอบข้อมูลที่จัดเก็บไม่ได้ (' + key + ')'); };

function recordList(value: unknown, key: string, fields: string[], unique = true): Record<string, unknown>[] {
  if (!Array.isArray(value)) return invalid(key);
  const ids = new Set<string>();
  for (const row of value) {
    if (!isRecord(row) || fields.some((field) => typeof row[field] !== 'string' || !row[field].trim())) invalid(key);
    if (unique && fields.includes('id')) {
      if (ids.has(row.id)) invalid(key);
      ids.add(row.id);
    }
  }
  return value;
}

export function readCollection<T>(storage: Pick<Storage, 'getItem'>, key: string, fallback: T): T {
  const raw = storage.getItem(key);
  if (raw === null) return fallback;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return invalid(key); }
  if (key === currentAcademicYearKey) {
    if (!isFullAcademicYear(value) || value >= 9999) return invalid(key);
    return value as T;
  }
  if (key === planningAcademicYearKey) {
    if (value !== null && !isFullAcademicYear(value)) return invalid(key);
    return value as T;
  }
  if (key === 'securelab_audit_log') {
    for (const event of Array.isArray(value) ? value : [value]) {
      if (isRecord(event) && event.provenance === 'frontend') {
        recordList([event], key, ['id', 'timestamp', 'actor', 'action']);
        if (!Number.isFinite(Date.parse(String(event.timestamp)))) invalid(key);
      }
    }
    return value as T; // Other evidence is retained verbatim by the legacy audit adapter.
  }
  if (key === 'securelab_academic_state' || key === 'securelab_room_state') {
    if (!isRecord(value)) return invalid(key);
    const academic = key.endsWith('academic_state');
    if (!academic && value.version !== 1 && value.version !== 2) invalid(key);
    const collections = academic ? ['faculties', 'departments', 'majors' in value ? 'majors' : 'programs']
      : ['floors', 'rooms', 'seats', 'computers', ...(value.version === 2 ? ['physicalRooms'] : [])];
    for (const field of collections) recordList(value[field], key + '.' + field, ['id']);
    if (!academic) {
      const ids = (field: string) => new Set(recordList(value[field], key, ['id']).map((row) => row.id));
      const linked = (field: string, parent: string, foreignKey: string, optional = false) => {
        const parents = ids(parent);
        if (recordList(value[field], key, ['id']).some((row) =>
          !(optional && row[foreignKey] === null) && !parents.has(row[foreignKey]))) invalid(key + '.' + foreignKey);
      };
      if (value.version === 2) {
        linked('physicalRooms', 'floors', 'floorId');
        linked('rooms', 'physicalRooms', 'physicalRoomId');
      } else linked('rooms', 'floors', 'floorId');
      linked('seats', 'rooms', 'roomId');
      linked('computers', 'seats', 'seatId', true);
      for (const room of recordList(value.rooms, key, ['id'])) {
        if (![room.rows, room.columns].every((n) => Number.isSafeInteger(n) && Number(n) >= 0)) invalid(key);
        if (room.unusedPositions === undefined) continue;
        if (!Array.isArray(room.unusedPositions)) return invalid(key + '.unusedPositions');
        const occupied = new Set(recordList(value.seats, key, ['id'])
          .filter((seat) => seat.roomId === room.id).map((seat) => `${seat.row}:${seat.column}`));
        for (const position of room.unusedPositions) {
          if (!isRecord(position) || !Number.isSafeInteger(position.row) || !Number.isSafeInteger(position.column) ||
            Number(position.row) < 1 || Number(position.row) > Number(room.rows) ||
            Number(position.column) < 1 || Number(position.column) > Number(room.columns)) invalid(key + '.unusedPositions');
          const coordinate = `${position.row}:${position.column}`;
          if (occupied.has(coordinate)) invalid(key + '.unusedPositions');
          occupied.add(coordinate);
        }
      }
    }
    if (academic && 'classGroups' in value) recordList(value.classGroups, key, ['id']);
    if (academic) {
      const parents = (field: string) => new Set(recordList(value[field], key, ['id']).map((row) => row.id));
      const facultyIds = parents('faculties');
      const departmentIds = parents('departments');
      if (recordList(value.departments, key, ['id', 'name', 'facultyId']).some((row) => !facultyIds.has(row.facultyId))
        || recordList(value[collections[2]], key, ['id', 'name', 'code', 'departmentId']).some((row) => !departmentIds.has(row.departmentId))) invalid(key);
    }
  } else if (key === 'securelab_security_rules') {
    if (!isRecord(value) || !Array.isArray(value.whitelistedUrls)) invalid(key);
  } else {
    const fields: Record<string, string[]> = {
      securelab_students: ['id', 'studentCode', 'fullName', 'email'],
      securelab_teachers: ['id', 'teacherCode', 'fullName', 'email'],
      securelab_admins: ['id', 'adminCode', 'fullName', 'email'],
      securelab_mock_auth_users_v1: ['id', 'email'],
      securelab_exams: ['id', 'courseId', 'roomId', 'examDate', 'startTime', 'endTime'],
      securelab_seat_assignments: ['examId', 'studentId', 'seatNo'],
      securelab_violations: ['id', 'examId', 'studentId'],
      securelab_submissions: ['id', 'examId', 'studentId'],
      securelab_demo_submission_attempts_v1: ['id', 'examId', 'studentId'],
    };
    const records = recordList(value, key, fields[key] || ['id']);
    for (const row of records) {
      if (key === 'securelab_courses') {
        recordList([row], key, ['courseName', 'courseCode']);
        if (row.plannedTerms !== undefined) {
          const terms = recordList(row.plannedTerms, key + '.plannedTerms', []);
          const unique = new Set<string>();
          for (const term of terms) {
            const year = term.academicYear;
            const termKey = `${year}:${term.semester}`;
            const storedSemester = term.semester;
            // Retain unsupported historical values as evidence; new commands accept only the canonical semesters.
            if (!isFullAcademicYear(year) || !(Number.isSafeInteger(storedSemester) ||
                (typeof storedSemester === 'string' && storedSemester.trim())) || unique.has(termKey)) invalid(key + '.plannedTerms');
            unique.add(termKey);
          }
        }
        const sectionIds = new Set<string>();
        for (const section of recordList(row.sections, key, [], false)) {
          if (!Number.isSafeInteger(Number(section.sectionNumber ?? section.sectionNo)) ||
            !Number.isSafeInteger(section.academicYear) || !(section.teacherId || section.primaryTeacherId)) invalid(key);
          if (section.id !== undefined) {
            if (typeof section.id !== 'string' || !section.id || sectionIds.has(section.id)) invalid(key);
            sectionIds.add(String(section.id));
          }
          if (section.rosterStatus !== undefined && section.rosterStatus !== 'pending' && section.rosterStatus !== 'configured') invalid(key);
          if (section.cohorts !== undefined) {
            for (const cohort of recordList(section.cohorts, key, ['majorId'], false)) {
              if (!Number.isSafeInteger(cohort.admissionYear) || (cohort.classGroupIds !== undefined &&
                !(Array.isArray(cohort.classGroupIds) && cohort.classGroupIds.every((id) => typeof id === 'string')))) invalid(key);
            }
          }
        }
      }
      if ('admissionYear' in row && !Number.isSafeInteger(row.admissionYear)) invalid(key);
      if (key === 'securelab_exams') {
        if (!Number.isFinite(Date.parse(row.examDate + 'T' + row.endTime)) ||
          !Number.isFinite(Date.parse(row.examDate + 'T' + row.startTime)) ||
          !isRecord(row.fileRequirements) || !Array.isArray(row.fileRequirements.acceptedExtensions) ||
          !Number.isFinite(row.fileRequirements.maxSizeMb) ||
          ('adjustedMinutes' in row && !Number.isSafeInteger(row.adjustedMinutes))) invalid(key);
        if (row.individualAdjustedMinutes !== undefined && (!isRecord(row.individualAdjustedMinutes) ||
          Object.values(row.individualAdjustedMinutes).some((minutes) => !Number.isSafeInteger(minutes)))) invalid(key);
        if (row.reopenedStudents !== undefined && (!isRecord(row.reopenedStudents) ||
          Object.values(row.reopenedStudents).some((grant) => !isRecord(grant) ||
            typeof grant.reopenedUntil !== 'string' || !Number.isFinite(Date.parse(grant.reopenedUntil))))) invalid(key);
      }
      if (['securelab_submissions', 'securelab_demo_submission_attempts_v1'].includes(key)) {
        const files = recordList(row.files, key, ['fileName'], false);
        if (files.some((file) => !Number.isFinite(file.sizeKb))) invalid(key);
      }
    }
  }
  return value as T;
}

export function openPersistence(storage: Storage) {
  const apply = (writes: Record<string, string>) => {
    for (const [key, value] of Object.entries(writes)) storage.setItem(key, value);
    storage.removeItem(journalKey);
  };
  const pending = storage.getItem(journalKey);
  if (pending !== null) {
    let writes: unknown;
    try { writes = JSON.parse(pending); } catch { return invalid(journalKey); }
    if (!isRecord(writes)) return invalid(journalKey);
    const validated: Record<string, string> = {};
    for (const [key, value] of Object.entries(writes)) {
      if (!keys.includes(key) || typeof value !== 'string') return invalid(journalKey);
      if (key === 'securelab_academic_schema_version') {
        if (!/^[5-7]$/.test(value)) invalid(key);
      } else if (key === 'securelab_language') {
        if (value !== 'th') invalid(key);
      } else if (['securelab_academic_mock_students_v1', 'securelab_cs301_teacher_demo_v1'].includes(key)) {
        if (value !== 'complete') invalid(key);
      } else if (key === 'securelab_migration_originals_v1') {
        const originals: unknown = JSON.parse(value);
        if (!isRecord(originals) || Object.values(originals).some((v) => typeof v !== 'string')) invalid(key);
      } else {
        readCollection({ getItem: () => value }, key, null);
      }
      validated[key] = value;
    }
    apply(validated);
  }
  const version = storage.getItem('securelab_academic_schema_version');
  if (version !== null && !/^[1-7]$/.test(version)) invalid('securelab_academic_schema_version');
  let firstCommit = true;
  const original = new Map(keys.map((key) => [key, storage.getItem(key)]));
  const assertCurrent = () => {
    if (storage.getItem(journalKey) !== null || keys.some((key) => storage.getItem(key) !== original.get(key))) {
      throw new PersistenceError('ข้อมูลในแท็บอื่นเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่');
    }
  };
  return {
    assertCurrent,
    commit(values: Record<string, string>) {
      const writes = Object.fromEntries(Object.entries(values).filter(([key, value]) => original.get(key) !== value));
      // Keep the source bytes of normalized legacy collections once, before the first migration write.
      if (firstCommit && !original.get('securelab_migration_originals_v1') && !('securelab_migration_originals_v1' in writes)) {
        const sources = Object.fromEntries(Object.keys(writes)
          .filter((key) => original.get(key) !== null && original.get(key) !== undefined)
          .map((key) => [key, original.get(key)]));
        writes.securelab_migration_originals_v1 = JSON.stringify(sources);
      }
      firstCommit = false;
      if (!Object.keys(writes).length) return;
      assertCurrent();
      if (Object.keys(writes).some((key) => !keys.includes(key))) invalid(journalKey);
      storage.setItem(journalKey, JSON.stringify(writes));
      apply(writes);
      for (const [key, value] of Object.entries(writes)) original.set(key, value);
    },
  };
}
