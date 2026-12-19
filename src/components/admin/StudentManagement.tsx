import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  GraduationCap,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  UserRoundCheck,
  UserRoundX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RowActionMenu } from '../common/RowActionMenu';
import { matchesStudentStatusFilters, operationalStatusLabels, StudentRosterStatusCells, StudentStatusFilterField } from '../common/StudentRosterStatus';
import { studentAccountStatus, studentIdentityError, studentIdentityMatches } from '../../services/studentMaster';
import { normalizeAuthEmail, normalizeStudentCode } from '../../services/authState';
import { Student } from '../../types';
import type { AcademicState } from '../../types/academic';
import { academicPath, deriveStudentYearLevel, formatMajorLabel, isAcademicPathActive } from '../../services/academicState';
import {
  academicSettings,
  calculateYearLevelFromAdmissionYear,
  getAdmissionCode,
  getAdmissionYearOptions,
  inferAdmissionYearFromStudentId,
  useAcademicYear,
} from '../../utils/academicYear';
import { AcademicCascadeView, AcademicSelection, emptyAcademicSelection } from './AcademicCascade';
import {
  emptyStudentAcademicFilters, matchesStudentAcademicFilters, reconcileStudentAcademicFilters,
  studentClassGroupOptions, unassignedClassGroup, type StudentAcademicFilters,
} from '../../services/studentAcademicFilter';
import { StudentImportDialog } from './StudentImportDialog';
import { Modal } from '../common/Modal';

const pageSize = 10;
const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-blue-600 disabled:bg-slate-100 disabled:text-slate-400';
const statusSelectClass = inputClass.replace('text-sm', 'min-h-10 text-xs');
const buttonClass = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-600';
type ActionResult = boolean | Promise<boolean>;
export type DirectoryStudent = Student & {
  version?: number;
  linkedAccountId?: string | null;
  registered?: boolean;
};
interface ServerStudentPage {
  items: DirectoryStudent[];
  nextCursor: string | null;
  filteredCount: number;
  globalCounts: { total: number; activated: number; suspended: number; graduatedInactive: number; };
}
export interface RealStudentSource {
  list: (search: URLSearchParams, signal: AbortSignal) => Promise<ServerStudentPage>;
  detail: (id: string) => Promise<DirectoryStudent>;
  save: (draft: Omit<Student, 'id'>, student?: DirectoryStudent) => ActionResult;
  remove: (student: DirectoryStudent) => ActionResult;
  changeStatus: (student: DirectoryStudent, status: Student['accountStatus'], reason: string) => ActionResult;
  importDialog: (close: () => void, done: () => void) => React.ReactNode;
  openAccount?: (student: DirectoryStudent) => void;
}

interface StudentFormState {
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  majorId: string;
  admissionYear: string;
  classGroupId: string;
  accountStatus: Student['accountStatus'];
  faceReferenceUrl: string;
}

const emptyForm = (): StudentFormState => ({
  studentCode: '',
  firstName: '',
  lastName: '',
  email: '',
  majorId: '',
  admissionYear: '',
  classGroupId: '',
  accountStatus: 'active',
  faceReferenceUrl: '',
});

interface StudentEditorFormProps {
  student?: Student;
  onCancel: () => void;
  onSuccess: () => void;
  secondaryLabel?: string;
}

export const StudentEditorForm: React.FC<StudentEditorFormProps> = ({
  ...props
}) => {
  const { students, academicState, addStudent, updateStudent } = useApp();
  return <StudentEditorView {...props} students={students} academicState={academicState}
    currentAcademicYear={academicSettings.currentAcademicYear}
    save={(values, id) => id ? updateStudent(id, values) : addStudent(values)} />;
};

type StudentSave = (values: Omit<Student, 'id'>, id?: string) => boolean | Promise<boolean>;

export const StudentEditorView: React.FC<StudentEditorFormProps & {
  academicState: AcademicState;
  currentAcademicYear: number;
  students: Student[];
  save: StudentSave;
  real?: boolean;
}> = ({ student, onCancel, onSuccess, secondaryLabel = 'ยกเลิก', students, academicState,
  currentAcademicYear, save, real }) => {
  const initialPath = student?.majorId ? academicPath(academicState, 'majors', student.majorId) : undefined;
  const [form, setForm] = useState<StudentFormState>(() => student ? {
    studentCode: student.studentCode,
    firstName: student.firstName || student.firstNameEn || student.fullName.split(' ')[0] || '',
    lastName: student.lastName || student.lastNameEn || student.fullName.split(' ').slice(1).join(' '),
    email: student.email,
    majorId: student.majorId || '',
    admissionYear: student.admissionYear ? String(student.admissionYear) : '',
    classGroupId: student.classGroupId || '',
    accountStatus: student.accountStatus,
    faceReferenceUrl: student.faceReferenceUrl,
  } : emptyForm());
  const [formSelection, setFormSelection] = useState<AcademicSelection>(() => ({
    facultyId: initialPath?.faculty?.id || '',
    departmentId: initialPath?.department?.id || '',
    majorId: student?.majorId || '',
  }));
  const [admissionYearEdited, setAdmissionYearEdited] = useState(Boolean(student?.admissionYear));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const matchingFormGroups = useMemo(() => academicState.classGroups.filter((group) =>
    (group.status === 'active' || group.id === form.classGroupId) &&
    group.majorId === formSelection.majorId &&
    group.admissionYear === Number(form.admissionYear)), [academicState.classGroups, formSelection.majorId, form.admissionYear, form.classGroupId]);

  const saveStudent = async () => {
    if (saving) return;
    const studentCode = normalizeStudentCode(form.studentCode);
    const email = normalizeAuthEmail(form.email);
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const admissionYear = Number(form.admissionYear);
    const major = academicState.majors.find((item) => item.id === formSelection.majorId);
    const department = academicState.departments.find((item) => item.id === major?.departmentId);
    const faculty = academicState.faculties.find((item) => item.id === department?.facultyId);
    const year = calculateYearLevelFromAdmissionYear(admissionYear, currentAcademicYear);
    if (!studentCode || !firstName || !lastName || !form.email.trim()) return setError('กรุณากรอกข้อมูลประจำตัวให้ครบถ้วน');
    if (!student || studentCode !== student.studentCode || email !== student.email) {
      const identity = { studentCode, email, fullName: `${firstName} ${lastName}` };
      const identityError = studentIdentityError(identity);
      if (identityError) return setError(identityError);
      if (students.some((item) => item.id !== student?.id && studentIdentityMatches(identity, item))) return setError('มีรหัสนักศึกษาหรืออีเมลนี้ในระบบแล้ว');
    }
    if (!major || !department || !faculty || !isAcademicPathActive(academicState, 'majors', major.id)) return setError('กรุณาเลือกคณะ ภาควิชา และสาขาวิชาที่เปิดใช้งานให้ครบถ้วน');
    if (!year.isValid) return setError(year.errorMessage || 'ปีการศึกษาที่เข้าไม่ถูกต้อง');
    const values: Omit<Student, 'id'> = {
      studentCode,
      fullName: `${firstName} ${lastName}`.trim(),
      firstName,
      lastName,
      firstNameEn: firstName,
      lastNameEn: lastName,
      email,
      majorId: major.id,
      admissionYear,
      classGroupId: form.classGroupId || undefined,
      faculty: faculty.name,
      department: department.name,
      year: year.yearLevel,
      program: major.name,
      programCode: major.code,
      faceReferenceUrl: form.faceReferenceUrl,
      faceReferenceStatus: form.faceReferenceUrl ? 'available' : 'missing',
      accountStatus: form.accountStatus,
      isFirstTime: student?.isFirstTime ?? true,
    };
    setSaving(true);
    try {
      if (await save(values, student?.id)) onSuccess();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'บันทึกข้อมูลนักศึกษาไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); saveStudent(); }}>
    <section className="space-y-3"><h3 className="font-bold text-slate-900">ข้อมูลประจำตัว</h3><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">รหัสนักศึกษา<input value={form.studentCode} onChange={(event) => { const studentCode = event.target.value; const inferredYear = inferAdmissionYearFromStudentId(normalizeStudentCode(studentCode)); setForm((current) => { const admissionYear = !admissionYearEdited && inferredYear ? String(inferredYear) : current.admissionYear; const retainedGroup = academicState.classGroups.find((group) => group.id === current.classGroupId && group.admissionYear === Number(admissionYear)); return { ...current, studentCode, admissionYear, classGroupId: retainedGroup ? current.classGroupId : '' }; }); }} className={`${inputClass} mt-1`} /><span className="mt-1 block font-normal text-slate-500">ระบบจะแนะนำปีที่เข้าศึกษาจากเลข 2 หลักแรกเมื่อรหัสนักศึกษาครบ และยังแก้ไขได้</span></label><label className="text-xs font-semibold">อีเมล<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={`${inputClass} mt-1`} /></label><label className="text-xs font-semibold">ชื่อ<input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} className={`${inputClass} mt-1`} /></label><label className="text-xs font-semibold">นามสกุล<input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} className={`${inputClass} mt-1`} /></label></div></section>
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-bold text-slate-900">ข้อมูลการศึกษา</h3>
      <AcademicCascadeView academicState={academicState}
        value={formSelection}
        onChange={(next) => {
          setFormSelection(next);
          setForm((current) => {
            const retainedGroup = academicState.classGroups.find((group) =>
              group.id === current.classGroupId && group.majorId === next.majorId);
            return { ...current, majorId: next.majorId, classGroupId: retainedGroup ? current.classGroupId : '' };
          });
        }}
        retained={student ? formSelection : undefined}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-semibold">ปีที่เข้าศึกษา<select value={form.admissionYear} onChange={(event) => {
          const admissionYear = event.target.value;
          setAdmissionYearEdited(true);
          setForm((current) => {
            const retainedGroup = academicState.classGroups.find((group) =>
              group.id === current.classGroupId && group.admissionYear === Number(admissionYear));
            return { ...current, admissionYear, classGroupId: retainedGroup ? current.classGroupId : '' };
          });
        }} className={`${inputClass} mt-1`}><option value="">เลือกปีที่เข้าศึกษา</option>{getAdmissionYearOptions(currentAcademicYear).map((year) => <option key={year} value={year}>{getAdmissionCode(year)}</option>)}</select><span className="mt-1 block font-normal text-slate-500">จัดเก็บเป็นปีการศึกษาเต็ม เช่น 67 = 2567</span></label>
        <label className="text-xs font-semibold">ชั้นปีปัจจุบัน<input readOnly value={form.admissionYear && calculateYearLevelFromAdmissionYear(Number(form.admissionYear), currentAcademicYear).isValid ? `ชั้นปี ${calculateYearLevelFromAdmissionYear(Number(form.admissionYear), currentAcademicYear).yearLevel}` : '—'} className={`${inputClass} mt-1 bg-slate-100`} /><span className="mt-1 block font-normal text-slate-500">คำนวณจากปีการศึกษาปัจจุบัน {currentAcademicYear}</span></label>
        <label className="text-xs font-semibold">กลุ่มเรียน (ไม่บังคับ)<select value={form.classGroupId} onChange={(event) => setForm({ ...form, classGroupId: event.target.value })} disabled={!formSelection.majorId || !form.admissionYear} className={`${inputClass} mt-1`}><option value="">ยังไม่กำหนด</option>{matchingFormGroups.map((group) => <option key={group.id} value={group.id}>{group.code}{group.name ? ` · ${group.name}` : ''}{group.status === 'inactive' ? ' (ปิดใช้งาน)' : ''}</option>)}</select><span className="mt-1 block font-normal text-slate-500">แสดงเฉพาะกลุ่มที่ตรงกับสาขาวิชาและปีที่เข้าศึกษา</span></label>
      </div>
    </section>
    <section className="grid gap-3 border-t pt-4 sm:grid-cols-2"><label className="text-xs font-semibold">สถานะบัญชี<select value={form.accountStatus} onChange={(event) => setForm({ ...form, accountStatus: event.target.value as Student['accountStatus'] })} className={`${inputClass} mt-1`}><option value="active">ปกติ</option><option value="suspended">ถูกระงับ</option><option value="graduated_inactive">พ้นสภาพ</option></select></label>{student && !real && <label className="text-xs font-semibold">URL ข้อมูลใบหน้าสำหรับเดโมการสอบ<input value={form.faceReferenceUrl} onChange={(event) => setForm({ ...form, faceReferenceUrl: event.target.value })} className={`${inputClass} mt-1`} /></label>}</section>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
    <div className="flex justify-end gap-2 border-t pt-4"><button type="button" disabled={saving} onClick={onCancel} className={`${buttonClass} border`}>{secondaryLabel}</button><button disabled={saving} className={`${buttonClass} bg-blue-600 text-white`}>{student ? 'บันทึกการแก้ไข' : 'บันทึกข้อมูลนักศึกษา'}</button></div>
  </form>;
};

export const StudentManagement: React.FC = () => {
  const { students, academicState, mockAuthUsers, deleteStudent, updateAccountStatus } = useApp();
  const currentAcademicYear = useAcademicYear();
  return <StudentManagementView students={students} academicState={academicState}
    currentAcademicYear={currentAcademicYear} registration={student => studentAccountStatus(student, mockAuthUsers)}
    deleteStudent={student => deleteStudent(student.id)}
    changeStatus={(student, status) => updateAccountStatus(student.id, status)} />;
};

export function StudentManagementView({
  students = [], academicState, currentAcademicYear, registration, deleteStudent, changeStatus,
  real, revision = 0,
}: {
  students?: DirectoryStudent[];
  academicState: AcademicState;
  currentAcademicYear: number;
  registration?: (student: DirectoryStudent) => { registered: boolean; faceEnrolled: boolean };
  deleteStudent?: (student: DirectoryStudent) => ActionResult;
  changeStatus?: (student: DirectoryStudent, status: Student['accountStatus'], reason: string) => ActionResult;
  real?: RealStudentSource;
  revision?: number;
}) {
  const [importOpen, setImportOpen] = useState(false);
  const [academicOpen, setAcademicOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [academicFilters, setAcademicFilters] = useState(emptyStudentAcademicFilters);
  const [statusFilter, setStatusFilter] = useState('');
  const [faceFilter, setFaceFilter] = useState('');
  const [registrationFilter, setRegistrationFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<DirectoryStudent | 'new' | null>(null);
  const [detail, setDetail] = useState<DirectoryStudent | null>(null);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ student: DirectoryStudent; action: 'delete' | 'status' } | null>(null);
  const [remote, setRemote] = useState<ServerStudentPage>();
  const [cursors, setCursors] = useState<string[]>(['']);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(Boolean(real));
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const [reason, setReason] = useState('');
  const records = real ? remote?.items ?? [] : students;
  const authStatus = (student: DirectoryStudent) => registration?.(student) ?? {
    registered: Boolean(student.registered), faceEnrolled: false,
  };
  const resolved = records.map((student) => {
    const path = student.majorId ? academicPath(academicState, 'majors', student.majorId) : undefined;
    const year = deriveStudentYearLevel(student, currentAcademicYear);
    const classGroup = academicState.classGroups.find((group) => group.id === student.classGroupId);
    return { student, path, year, classGroup, ...authStatus(student) };
  });

  const admissionYears = real ? getAdmissionYearOptions(currentAcademicYear) : [...new Set([
    ...students.map(({ admissionYear }) => admissionYear), ...academicState.classGroups.map(({ admissionYear }) => admissionYear),
  ].filter((year): year is number => Number.isSafeInteger(year)))].sort((a, b) => b - a);
  const yearLevels = real ? admissionYears.map((_, i) => i + 1)
    : [...new Set<number>(resolved.flatMap(({ year }) => year?.isValid ? [year.yearLevel] : []))].sort((a, b) => a - b);
  const effectiveFilters = useMemo(() => reconcileStudentAcademicFilters(academicState, academicFilters, currentAcademicYear),
    [academicState, academicFilters, currentAcademicYear]);
  const matchingFilterGroups = useMemo(() => studentClassGroupOptions(academicState, effectiveFilters, currentAcademicYear),
    [academicState, effectiveFilters, currentAcademicYear]);
  const activeAcademicCount = Object.values(effectiveFilters).filter(Boolean).length;
  useEffect(() => {
    if (effectiveFilters !== academicFilters) setAcademicFilters(effectiveFilters);
  }, [effectiveFilters, academicFilters]);

  function updateAcademicFilters(updates: Partial<StudentAcademicFilters>) {
    setAcademicFilters((previous) => reconcileStudentAcademicFilters(academicState, { ...previous, ...updates },
      currentAcademicYear, 'yearLevel' in updates));
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return real ? resolved : resolved.filter(({ student, path, year, classGroup, registered, faceEnrolled }) => {
      const haystack = [student.studentCode, student.fullName, student.firstName, student.lastName, student.email,
        path?.major?.code, path?.major?.name, classGroup?.code, classGroup?.name].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(query)
        && matchesStudentStatusFilters(student, { registered, faceEnrolled }, {
          status: statusFilter, registration: registrationFilter, face: faceFilter,
        })
        && matchesStudentAcademicFilters(student, path, year?.isValid ? year.yearLevel : undefined, effectiveFilters);
    });
  }, [real, resolved, search, statusFilter, faceFilter, registrationFilter, effectiveFilters]);

  const filteredCount = real ? remote?.filteredCount ?? 0 : filtered.length;
  const totalCount = real ? remote?.globalCounts.total ?? 0 : students.length;
  const totalPages = Math.max(1, Math.ceil(filteredCount / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = real ? filtered : filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const query = new URLSearchParams({ limit: String(pageSize) });
  for (const [key, value] of Object.entries({
    ...effectiveFilters, q: search.trim(), status: statusFilter,
    registration: registrationFilter === 'yes' ? 'activated' : registrationFilter === 'no' ? 'not_activated' : '',
  })) {
    if (typeof value === 'string' && value) query.set(key, value);
  }
  if (query.get('classGroupId') === unassignedClassGroup) {
    query.delete('classGroupId');
    query.set('unassigned', 'true');
  }
  const queryKey = query.toString();
  const [loadedQuery, setLoadedQuery] = useState('');
  const activeCursor = loadedQuery === queryKey ? cursors[page - 1] : '';
  useEffect(() => {
    setPage(1);
    setCursors(['']);
    setOpenActionId(null);
  }, [queryKey, faceFilter, refresh, revision]);
  useEffect(() => {
    if (!real) return;
    const controller = new AbortController();
    const args = new URLSearchParams(queryKey);
    if (activeCursor) args.set('cursor', activeCursor);
    setLoading(true);
    setFailure('');
    real.list(args, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setRemote(result);
      setLoadedQuery(queryKey);
    }).catch(cause => {
      if (!controller.signal.aborted) setFailure(cause instanceof Error ? cause.message : 'โหลดรายชื่อไม่สำเร็จ');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [real, queryKey, activeCursor, refresh, revision]);
  useEffect(() => { if (!real) setPage((current) => Math.min(current, totalPages)); }, [real, totalPages]);

  const reload = () => {
    setPage(1);
    setCursors(['']);
    setRefresh(value => value + 1);
  };
  function nextPage() {
    if (real) {
      if (!remote?.nextCursor) return;
      setCursors(previous => [...previous.slice(0, page), remote.nextCursor!]);
    }
    setPage(current => current + 1);
  }
  async function openDetail(student: DirectoryStudent) {
    try {
      setDetail(real ? await real.detail(student.id) : student);
    } catch (failure) {
      setFailure(failure instanceof Error ? failure.message : 'โหลดรายละเอียดไม่สำเร็จ');
    }
  }
  async function confirmChange() {
    if (!confirm || saving) return;
    setSaving(true);
    setConfirmError('');
    try {
      const status = confirm.student.accountStatus === 'active' ? 'suspended' : 'active';
      const result = confirm.action === 'delete'
        ? await (real?.remove ?? deleteStudent)?.(confirm.student)
        : real ? await real.changeStatus(confirm.student, status, reason)
          : await changeStatus?.(confirm.student, status, reason);
      if (result) {
        if (real) reload();
        setConfirm(null);
      }
    } catch (failure) {
      setConfirmError(failure instanceof Error ? failure.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  const openEditor = (student?: DirectoryStudent) => setEditor(student || 'new');
  const clearAcademicFilters = () => setAcademicFilters(emptyStudentAcademicFilters);
  function clearFilters() {
    setSearch('');
    setStatusFilter('');
    setRegistrationFilter('');
    setFaceFilter('');
    clearAcademicFilters();
    setPage(1);
    setOpenActionId(null);
  }

  return <div className="min-w-0 space-y-5">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600 text-white"><GraduationCap className="h-5 w-5" /></span><div><h1 className="text-xl font-bold text-slate-950">จัดการข้อมูลนักศึกษา</h1><p className="text-xs text-slate-500">{real ? 'การตรวจสอบใบหน้ายังไม่เปิดใช้' : 'การลงทะเบียนใบหน้าในหน้านี้เป็นการจำลอง'}</p></div></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setImportOpen(true)} className={`${buttonClass} border border-slate-200 bg-white`}>นำเข้ารายชื่อนักศึกษา</button>
        <button type="button" onClick={() => openEditor()} className={`${buttonClass} bg-blue-600 text-white`}><Plus className="h-4 w-4" />เพิ่มนักศึกษาใหม่</button>
      </div>
    </header>
    {importOpen && (real ? real.importDialog(() => setImportOpen(false), reload) : <StudentImportDialog onClose={() => setImportOpen(false)} />)}
    {failure && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{failure} {real && <button type="button" className="underline" onClick={reload}>ลองอีกครั้ง</button>}</p>}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[
        { label: 'นักศึกษาทั้งหมด', value: totalCount, icon: GraduationCap, color: 'text-blue-600' },
        { label: 'ลงทะเบียนแล้ว', value: real ? remote?.globalCounts.activated ?? 0 : resolved.filter((row) => row.registered).length, icon: UserRoundCheck, color: 'text-emerald-600' },
        { label: 'ถูกระงับ / พ้นสภาพ', value: real ? (remote?.globalCounts.suspended ?? 0) + (remote?.globalCounts.graduatedInactive ?? 0) : students.filter((student) => student.accountStatus !== 'active').length, icon: UserRoundX, color: 'text-red-600' },
        { label: real ? 'การตรวจสอบใบหน้า' : 'ลงทะเบียนใบหน้าแล้ว (จำลอง)', value: real ? 'ยังไม่เปิดใช้' : resolved.filter((row) => row.faceEnrolled).length, icon: Eye, color: 'text-violet-600' },
      ].map(({ label, value, icon: Icon, color }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex justify-between text-xs text-slate-500"><span>{label}</span><Icon className={`h-4 w-4 ${color}`} /></div><strong className={`mt-3 block text-2xl ${color}`}>{value}</strong></div>)}
    </div>

    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid items-end gap-3 sm:grid-cols-2 min-[85rem]:grid-cols-[minmax(12rem,1fr)_9rem_11rem_11.5rem_auto]">
        <label className="min-w-0 space-y-1 text-xs font-semibold text-slate-700">
          <span>ค้นหานักศึกษา</span>
          <span className="relative block"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหารหัส ชื่อ อีเมล สาขาวิชา หรือกลุ่มเรียน" className={`${inputClass} pl-9`} />
          </span>
        </label>
        <StudentStatusFilterField field="status" label="สถานะบัญชี" allLabel="ทุกสถานะบัญชี" value={statusFilter} onChange={setStatusFilter} selectClass={statusSelectClass} />
        <StudentStatusFilterField field="registration" label="การลงทะเบียน" allLabel="ทุกสถานะการลงทะเบียน" value={registrationFilter} onChange={setRegistrationFilter} selectClass={statusSelectClass} />
        {!real && <StudentStatusFilterField field="face" label="การลงทะเบียนใบหน้า (จำลอง)" allLabel="ทุกสถานะใบหน้า" value={faceFilter} onChange={setFaceFilter} selectClass={statusSelectClass} />}
        <button type="button" aria-expanded={academicOpen} aria-controls="student-academic-filters" onClick={() => setAcademicOpen(!academicOpen)}
          className={`${buttonClass} min-h-10 justify-self-start border border-slate-200 bg-white text-blue-700 hover:bg-blue-50`}>
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
          ตัวกรองข้อมูลการศึกษา{activeAcademicCount ? ` (${activeAcademicCount})` : ''}
          <ChevronDown aria-hidden="true" className={`h-4 w-4 ${academicOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>
      <section id="student-academic-filters" aria-labelledby="student-academic-filter-title" hidden={!academicOpen}
        className="space-y-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4">
        <div>
          <h2 id="student-academic-filter-title" className="text-sm font-bold text-slate-900">ตัวกรองข้อมูลการศึกษา</h2>
          <p className="mt-1 text-xs text-slate-600">เลือกคณะ ภาควิชา สาขาวิชา ปีที่เข้าศึกษา ชั้นปี หรือกลุ่มเรียน เพื่อกรองนักศึกษาเพิ่มเติม</p>
        </div>
        <AcademicCascadeView academicState={academicState} value={effectiveFilters} onChange={updateAcademicFilters} activeOnly={false} filter allowUnscoped />
        <div className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>ปีที่เข้าศึกษา</span><select aria-label="ปีที่เข้าศึกษา" value={effectiveFilters.admissionYear}
              onChange={(event) => updateAcademicFilters({ admissionYear: event.target.value })} className={inputClass}>
              <option value="">ทุกปีที่เข้าศึกษา</option>{admissionYears.map((year) => <option key={year} value={year}>ปีที่เข้าศึกษา {getAdmissionCode(year)}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>ชั้นปี</span><select aria-label="ชั้นปี" value={effectiveFilters.yearLevel}
              onChange={(event) => updateAcademicFilters({ yearLevel: event.target.value })} className={inputClass}>
              <option value="">ทุกชั้นปี</option>{yearLevels.map((year) => <option key={year} value={year}>ชั้นปี {year}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>กลุ่มเรียน</span><select aria-label="กลุ่มเรียน" value={effectiveFilters.classGroupId}
              onChange={(event) => updateAcademicFilters({ classGroupId: event.target.value })} className={inputClass}>
              <option value="">ทุกกลุ่มเรียน</option><option value={unassignedClassGroup}>ยังไม่กำหนด</option>
              {matchingFilterGroups.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="flex justify-end">
          <button type="button" onClick={clearAcademicFilters} disabled={!activeAcademicCount}
            className={`${buttonClass} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>ล้างตัวกรองข้อมูลการศึกษา</button>
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600" aria-live="polite">พบ {filteredCount} จาก {totalCount} รายชื่อ</p>
        <button type="button" onClick={clearFilters} disabled={!search && !statusFilter && !registrationFilter && !faceFilter && !activeAcademicCount}
          className={`${buttonClass} text-slate-700 hover:bg-slate-50`}><RotateCcw className="h-4 w-4" />ล้างตัวกรองทั้งหมด</button>
      </div>
    </section>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto"><table className="w-full min-w-[1090px] text-left text-xs"><thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-3">รหัสนักศึกษา</th><th className="px-4 py-3">ชื่อ-นามสกุล</th><th className="px-4 py-3">สาขาวิชา</th><th className="px-4 py-3">ปีที่เข้าศึกษา</th><th className="px-4 py-3">ชั้นปี</th><th className="px-4 py-3">กลุ่มเรียน</th><th className="px-4 py-3">สถานะ</th><th className="whitespace-nowrap px-3 py-3">การลงทะเบียน</th><th className="whitespace-nowrap px-3 py-3">การลงทะเบียนใบหน้า</th><th className="w-24 whitespace-nowrap px-2 py-3 text-center">การดำเนินการ</th></tr></thead>
        <tbody className="divide-y divide-slate-100">
        {(!real || (!loading && !failure)) && visible.map(({ student, path, year, classGroup, registered, faceEnrolled }) => <tr key={student.id} className="hover:bg-slate-50"><td className="px-4 py-4 font-mono font-semibold">{student.studentCode}</td><td className="px-4 py-4 font-semibold">{student.fullName}<div className="mt-1 max-w-52 break-all font-normal text-slate-500">{student.email}</div></td><td className="max-w-[320px] px-4 py-4">{path?.major ? <span className="inline-flex rounded-md bg-blue-50 px-2 py-1 font-mono text-blue-700">{path.major.code}</span> : <span className="text-amber-600">ยังไม่กำหนด</span>}</td><td className="whitespace-nowrap px-4 py-4 font-mono font-semibold">{student.admissionYear ? getAdmissionCode(student.admissionYear) : '—'}</td><td className="whitespace-nowrap px-4 py-4 font-mono">{year?.isValid ? year.yearLevel : '—'}</td><td className="whitespace-nowrap px-4 py-4">{classGroup ? <span className="rounded-md bg-violet-50 px-2 py-1 font-mono font-semibold text-violet-700">{classGroup.code}</span> : <span className="text-slate-400">ยังไม่กำหนด</span>}</td>
          <StudentRosterStatusCells status={student.accountStatus} registered={registered} faceEnrolled={faceEnrolled} faceDeferred={Boolean(real)} cellClass="px-3 py-4" />
          <td className="px-2 py-3 text-center">
            <RowActionMenu label={`การดำเนินการของ ${student.studentCode}`} open={openActionId === student.id}
              onOpenChange={(open) => setOpenActionId((current) => open ? student.id : current === student.id ? null : current)}
              actions={[
                { label: 'ดูรายละเอียด', icon: Eye, run: () => { void openDetail(student); } },
                { label: 'แก้ไขข้อมูล', icon: Pencil, run: () => openEditor(student) },
                { label: student.accountStatus === 'active' ? 'ระงับการใช้งาน' : 'เปิดใช้งาน', icon: AlertTriangle, run: () => { setReason(''); setConfirmError(''); setConfirm({ student, action: 'status' }); } },
                ...(real?.openAccount ? [{ label: 'จัดเตรียมบัญชีสอบ', icon: KeyRound, run: () => real.openAccount?.(student) }] : []),
                { label: 'ลบข้อมูล', icon: Trash2, destructive: true, run: () => { setConfirmError(''); setConfirm({ student, action: 'delete' }); } },
              ]} />
          </td></tr>)}
        {(loading || failure || !visible.length) && <tr><td colSpan={10} className="px-4 py-14 text-center text-slate-400">{loading ? 'กำลังโหลดรายชื่อ' : failure ? 'โหลดรายชื่อไม่สำเร็จ' : 'ไม่พบนักศึกษาที่ตรงกับเงื่อนไข'}</td></tr>}
        </tbody>
      </table></div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t bg-slate-50/50 px-4 py-3 text-xs text-slate-500"><span>แสดง {filteredCount ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredCount)} จาก {filteredCount} รายการ</span><div className="flex items-center gap-2"><button type="button" aria-label="หน้าก่อนหน้า" disabled={currentPage === 1 || loading} onClick={() => setPage((current) => current - 1)} className={`${buttonClass} border`}><ChevronLeft className="h-4 w-4" /></button><span>{currentPage} / {totalPages}</span><button type="button" aria-label="หน้าถัดไป" disabled={loading || currentPage === totalPages || Boolean(real && !remote?.nextCursor)} onClick={nextPage} className={`${buttonClass} border`}><ChevronRight className="h-4 w-4" /></button></div></footer>
    </section>

    <Modal isOpen={Boolean(editor)} onClose={() => setEditor(null)} title={editor === 'new' ? 'เพิ่มนักศึกษาใหม่' : 'แก้ไขข้อมูลนักศึกษา'} maxWidth="4xl">
      {editor && (real ? <StudentEditorView
        key={editor === 'new' ? 'new' : editor.id} student={editor === 'new' ? undefined : editor}
        students={records} academicState={academicState} currentAcademicYear={currentAcademicYear}
        real save={values => real.save(values, editor === 'new' ? undefined : editor)}
        onCancel={() => setEditor(null)} onSuccess={() => { setEditor(null); reload(); }}
      /> : <StudentEditorForm
        key={editor === 'new' ? 'new' : editor.id}
        student={editor === 'new' ? undefined : editor}
        onCancel={() => setEditor(null)}
        onSuccess={() => setEditor(null)}
      />)}
    </Modal>

    <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title="รายละเอียดนักศึกษา" maxWidth="640">{detail && (() => { const path = detail.majorId ? academicPath(academicState, 'majors', detail.majorId) : undefined; const year = deriveStudentYearLevel(detail, currentAcademicYear); const classGroup = academicState.classGroups.find((group) => group.id === detail.classGroupId); const auth = authStatus(detail); return <dl className="space-y-3 text-sm">{[['รหัสนักศึกษา', detail.studentCode], ['ชื่อ-นามสกุล', detail.fullName], ['อีเมล', detail.email], ['คณะ', path?.faculty?.name || '—'], ['ภาควิชา', path?.department?.name || '—'], ['สาขาวิชา', path?.major ? `[${path.major.code}] ${path.major.name}` : '—'], ['ปีที่เข้าศึกษา', detail.admissionYear ? `ปีที่เข้าศึกษา ${getAdmissionCode(detail.admissionYear)}` : '—'], ['ชั้นปี', year?.isValid ? String(year.yearLevel) : '—'], ['กลุ่มเรียน', classGroup?.code || 'ยังไม่กำหนด'], ['สถานะ', operationalStatusLabels[detail.accountStatus]], ['การลงทะเบียน', auth.registered ? 'ลงทะเบียนแล้ว' : 'ยังไม่ลงทะเบียน'], ['ใบหน้า', real ? 'ยังไม่เปิดใช้' : auth.faceEnrolled ? 'ลงทะเบียนใบหน้าแล้ว (จำลอง)' : 'ยังไม่ลงทะเบียนใบหน้า']].map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b pb-2"><dt className="text-slate-500">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>)}</dl>; })()}</Modal>

    <Modal isOpen={Boolean(confirm)} busy={saving} onClose={() => setConfirm(null)}
      title={confirm?.action === 'delete' ? 'ยืนยันการลบนักศึกษา' : 'ยืนยันการเปลี่ยนสถานะบัญชี'}>
      {confirm && <div className="space-y-4 text-sm">
        <p>ยืนยัน{confirm.action === 'delete' ? 'ลบ' : confirm.student.accountStatus === 'active' ? 'ระงับบัญชี' : 'เปิดใช้งานบัญชี'} “{confirm.student.fullName}” หรือไม่?</p>
        {real && confirm.action === 'status' && <label className="block font-semibold">เหตุผล
          <input className={inputClass} value={reason} maxLength={250} onChange={event => setReason(event.target.value)} />
        </label>}
        {confirmError && <p role="alert" className="text-red-700">{confirmError}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={saving} onClick={() => setConfirm(null)} className={`${buttonClass} border`}>ยกเลิก</button>
          <button type="button" disabled={saving || Boolean(real && confirm.action === 'status' && !reason.trim())}
            onClick={() => { void confirmChange(); }} className={`${buttonClass} bg-blue-600 text-white`}>ยืนยัน</button>
        </div>
      </div>}
    </Modal>
  </div>;
};
