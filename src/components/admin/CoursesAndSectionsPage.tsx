import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowUpDown, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Eye,
  Filter, GraduationCap, Pencil, Plus, Search, Trash2, Upload, Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Course, Section, SectionCohort } from '../../types';
import { CourseInput, CourseSemester, CourseTerm, SectionInput } from '../../types/course';
import { AcademicState } from '../../types/academic';
import {
  cohortKey, courseDeleteError, courseOfferingSettings, courseOfferingsForTerm, findSection, sectionDeleteError, sectionRosterLabel, sectionRosterStatus,
  sectionIdOf, sectionStudentCount, sectionStudents,
} from '../../services/courseState';
import { getAdmissionCode } from '../../utils/academicYear';
import { formatMajorLabel, isAcademicPathActive } from '../../services/academicState';
import { Modal } from '../common/Modal';
import { CourseImportDialog } from './CourseImportDialog';
import { TeachingAssignmentDialog } from './TeachingAssignmentDialog';
import { SectionCohortFields, SectionRosterDialog } from './SectionRosterDialog';
import { AcademicYearSelect, SemesterSelect } from '../common/AcademicPeriodFields';
import { academicPeriodYears, formatSemester as semesterLabel } from '../../utils/academicPeriod';
import { RowActionMenu } from '../common/RowActionMenu';
import { useAcademicPeriod } from '../../utils/academicCalendar';
import { parseCourseSemester } from '../../utils/academicPeriod';
import { TeachingImportDialog } from './TeachingImportDialog';
import { SectionRosterImportDialog } from './SectionRosterImportDialog';

type Tab = 'courses' | 'offerings' | 'sections';
type SectionQuery = Record<string, string>;
type SectionPage = { ids: string[]; filteredCount: number };

type Sort = { key: string; asc: boolean };
const pageSize = 10;
const buttonClass = 'inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40';
const inputClass = 'w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-blue-600 disabled:bg-slate-100 disabled:text-slate-400';
const statusBadge = (status?: string) => <span className={`whitespace-nowrap rounded-full border px-2 py-1 text-[10px] ${status !== 'inactive' ? 'border-teal-200 bg-teal-50 text-teal-700' : 'border-slate-200 bg-slate-100 text-slate-500'}`}>{status !== 'inactive' ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}</span>;
const formatCohortLabel = (cohort: SectionCohort, academicState: AcademicState) => {
  const majorCode = academicState.majors.find((major) => major.id === cohort.majorId)?.code || '—';
  const groupCodes = (cohort.classGroupIds || []).map((groupId) => academicState.classGroups.find((group) => group.id === groupId)?.code).filter(Boolean);
  return `${majorCode} ปีที่เข้าศึกษา ${getAdmissionCode(cohort.admissionYear)}${groupCodes.length ? ` · ${groupCodes.join(' + ')}` : ' · ทั้งหมด'}`;
};

const emptyCourseForm = (facultyId = ''): CourseInput => ({ code: '', name: '', facultyId, departmentId: '', status: 'active' });
const emptySectionForm = (courseId = ''): SectionInput => ({
  courseId, sectionNumber: 1, semester: courseOfferingSettings.currentSemester,
  academicYear: 0, primaryTeacherId: '', coTeacherIds: [], cohorts: [], status: 'active',
});

export const CoursesAndSectionsPage: React.FC = () => {
  const context = useApp();
  const currentPeriod = useAcademicPeriod();
  return <CoursesAndSectionsView {...context} currentPeriod={currentPeriod} sectionActions={context} />;
};

type Context = ReturnType<typeof useApp>;
type CourseActionResult = ReturnType<Context['saveCourseRecord']>;
type CourseViewProps = Pick<Context, 'courses' | 'academicState' | 'teachers' | 'students' | 'examSessions'> & {
  currentPeriod: CourseTerm;
  saveCourseRecord: (input: CourseInput, id?: string) => CourseActionResult | Promise<CourseActionResult>;
  deleteCourse: (id: string) => boolean | Promise<boolean>;
  saveCoursePlan: (...args: Parameters<Context['saveCoursePlan']>) => CourseActionResult | Promise<CourseActionResult>;
  sectionActions?: {
    saveSectionRecord: (input: SectionInput, id?: string, version?: number) => CourseActionResult | Promise<CourseActionResult>;
    deleteSectionRecord: (id: string, version?: number) => CourseActionResult | Promise<CourseActionResult>;
    setSectionStatus: (id: string, status: 'active' | 'inactive', version?: number) => CourseActionResult | Promise<CourseActionResult>;
  };
  realSectionRoster?: (props: React.ComponentProps<typeof SectionRosterDialog>) => React.ReactNode;
  realSectionImport?: (props: React.ComponentProps<typeof SectionRosterImportDialog>) => React.ReactNode;
  courseImport?: (close: () => void) => React.ReactNode;
  sectionWizard?: (props: React.ComponentProps<typeof TeachingAssignmentDialog>) => React.ReactNode;
  teachingImporter?: (props: React.ComponentProps<typeof TeachingImportDialog>) => React.ReactNode;
  busy?: boolean;
  fetchSections?: (query: SectionQuery, signal: AbortSignal) => Promise<SectionPage>;
};

export function CoursesAndSectionsView({ courses, academicState, teachers, students, examSessions,
  saveCourseRecord, deleteCourse, saveCoursePlan, currentPeriod, sectionActions, courseImport,
  sectionWizard, teachingImporter, realSectionRoster, realSectionImport, busy, fetchSections,
}: CourseViewProps) {
  const currentYear = currentPeriod.academicYear;
  const canOpenSection = Boolean(sectionActions || sectionWizard);
  const [cancelPlanId, setCancelPlanId] = useState<string | null>(null);
  const [courseToPlan, setCourseToPlan] = useState('');
  const [tab, setTab] = useState<Tab>('courses');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState<string | null>(null);
  const [yearFilter, setYearFilter] = useState<string | null>(null);
  const [facultyFilter, setFacultyFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [cohortFilter, setCohortFilter] = useState('');
  const [sort, setSort] = useState<Sort>({ key: 'code', asc: true });
  const [page, setPage] = useState(1);
  const [courseEditor, setCourseEditor] = useState<Course | 'new' | null>(null);
  const [courseImportOpen, setCourseImportOpen] = useState(false);
  const [courseForm, setCourseForm] = useState<CourseInput>(() => emptyCourseForm());
  const [sectionEditor, setSectionEditor] = useState<{ course: Course; section: Section } | null>(null);
  const [opening, setOpening] = useState<{ courseId?: string; term: CourseTerm } | null>(null);
  const [teachingImport, setTeachingImport] = useState(false);
  const [rosterImport, setRosterImport] = useState<{ course: Course; section: Section } | null>(null);
  const [rosterEditor, setRosterEditor] = useState<{ course: Course; section: Section } | null>(null);
  const [sectionMenu, setSectionMenu] = useState<string | null>(null);
  const [rosterFilter, setRosterFilter] = useState('');
  const [sectionForm, setSectionForm] = useState<SectionInput>(() => emptySectionForm());
  const [detail, setDetail] = useState<{ type: Tab; course: Course; section?: Section } | null>(null);
  const [confirm, setConfirm] = useState<{ type: Tab; action: 'delete' | 'status'; course: Course; section?: Section } | null>(null);
  const [error, setError] = useState('');

  const allSections = useMemo(() => courses.flatMap((course) => course.sections.map((section) => ({ course, section, id: sectionIdOf(course.id, section) }))), [courses]);
  const selectedTerm: CourseTerm = {
    academicYear: Number(yearFilter) || currentYear,
    semester: parseCourseSemester(semesterFilter || '') || currentPeriod.semester,
  };
  const offerings = courseOfferingsForTerm(courses, selectedTerm);
  const teachersInTerm = new Set(offerings.flatMap((row) => row.teacherIds));
  const termLabel = `${semesterLabel(selectedTerm.semester)} / ${selectedTerm.academicYear}`;
  const metrics = [
    { label: 'รายวิชาทั้งหมด', value: courses.length, icon: BookOpen, color: 'text-blue-600' },
    { label: 'รายวิชาที่เปิดสอนหรือวางแผน', value: offerings.length, icon: CalendarDays, color: 'text-indigo-600' },
    { label: 'ตอนเรียนในภาคที่เลือก', value: offerings.reduce((sum, row) => sum + row.sections.length, 0), icon: Users, color: 'text-violet-600' },
    { label: 'อาจารย์ผู้สอนในภาคที่เลือก', value: teachersInTerm.size, icon: GraduationCap, color: 'text-amber-600' },
  ];
  const departments = academicState.departments.filter((department) => !facultyFilter || department.facultyId === facultyFilter);
  const activeTeachers = teachers.filter((teacher) => teacher.accountStatus === 'active');
  const sectionYears = academicPeriodYears(courses, currentYear);
  const creatableYears = sectionYears.filter((year) => year <= currentYear);
  const sectionYearFilter = yearFilter ?? String(currentYear);
  const sectionSemesterFilter = semesterFilter ?? String(currentPeriod.semester);

  const courseRows = useMemo(() => courses.filter((course) => {
    const term = search.trim().toLowerCase();
    return (!term || `${course.courseCode} ${course.courseName}`.toLowerCase().includes(term)) &&
      (!statusFilter || course.status === statusFilter) && (!facultyFilter || course.facultyId === facultyFilter) &&
      (!departmentFilter || course.departmentId === departmentFilter);
  }).sort((left, right) => {
    const values = (course: Course) => sort.key === 'name' ? course.courseName : sort.key === 'updated' ? course.updatedAt || '' : course.courseCode;
    const result = values(left).localeCompare(values(right), 'th', { numeric: true, sensitivity: 'base' });
    return sort.asc ? result : -result;
  }), [courses, search, statusFilter, facultyFilter, departmentFilter, sort]);

  const majors = academicState.majors.filter(major => departments.some(department =>
    department.id === major.departmentId && (!departmentFilter || department.id === departmentFilter)) &&
    isAcademicPathActive(academicState, 'majors', major.id));
  const majorFilter = majors.some(major => major.id === cohortFilter) ? cohortFilter : '';
  useEffect(() => {
    if (cohortFilter !== majorFilter) setCohortFilter(majorFilter);
  }, [cohortFilter, majorFilter]);

  const sectionRows = useMemo(() => allSections.filter(({ course, section }) => {
    const term = search.trim().toLowerCase();
    const teacherIds = [section.primaryTeacherId || section.teacherId, ...(section.coTeacherIds || [])];
    return (!term || `${course.courseCode} ${course.courseName}`.toLowerCase().includes(term)) &&
      (!statusFilter || (section.status || 'active') === statusFilter) && (!sectionSemesterFilter || String(section.semester) === sectionSemesterFilter) &&
      (!sectionYearFilter || section.academicYear === Number(sectionYearFilter)) && (!facultyFilter || course.facultyId === facultyFilter) &&
      (!departmentFilter || course.departmentId === departmentFilter) && (!courseFilter || course.id === courseFilter) &&
      (!teacherFilter || teacherIds.includes(teacherFilter)) &&
      (!majorFilter || sectionStudents(students, section).some(student => student.majorId === majorFilter)) &&
      (!rosterFilter || sectionRosterStatus(section) === rosterFilter);
  }).sort((left, right) => {
    const value = ({ course, section }: typeof left) => sort.key === 'section' ? Number(section.sectionNumber || section.sectionNo)
      : sort.key === 'year' ? section.academicYear : course.courseCode;
    const result = String(value(left)).localeCompare(String(value(right)), 'th', { numeric: true, sensitivity: 'base' });
    return sort.asc ? result : -result;
  }), [allSections, search, statusFilter, sectionSemesterFilter, sectionYearFilter, facultyFilter, departmentFilter, courseFilter, teacherFilter, majorFilter, rosterFilter, sort, students]);
  const rows = tab === 'courses' ? courseRows : sectionRows;
  const server = tab === 'sections' && fetchSections;
  const query = JSON.stringify({
    q: search.trim().slice(0, 150), status: statusFilter, semester: sectionSemesterFilter, year: sectionYearFilter,
    facultyId: facultyFilter, departmentId: departmentFilter, majorId: majorFilter, courseId: courseFilter,
    teacherId: teacherFilter, rosterStatus: rosterFilter, order: sort.key, direction: sort.asc ? 'asc' : 'desc',
    offset: String((page - 1) * pageSize), limit: String(pageSize),
  });
  const [remote, setRemote] = useState<{ query: string; result?: SectionPage; error?: string }>();
  useEffect(() => {
    if (!server) return;
    const controller = new AbortController();
    server(JSON.parse(query), controller.signal).then(result => {
      if (!controller.signal.aborted) setRemote({ query, result });
    }).catch(failure => {
      if (!controller.signal.aborted) setRemote({ query, error: failure.message });
    });
    return () => controller.abort();
  }, [server, query]);
  const result = remote?.query === query ? remote.result : undefined;
  const total = server ? result?.filteredCount ?? 0 : rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => { if (result && page > pages) setPage(pages); }, [result, page, pages]);
  const visible = server
    ? (result?.ids ?? []).flatMap(id => allSections.find(row => row.id === id) ?? [])
    : rows.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => setPage(1), [tab, search, statusFilter, semesterFilter, yearFilter, facultyFilter, departmentFilter, courseFilter, teacherFilter, cohortFilter, rosterFilter, sort]);
  useEffect(() => setPage((current) => Math.min(current, pages)), [pages]);

  const toggleSort = (key: string) => setSort((current) => ({ key, asc: current.key === key ? !current.asc : true }));
  const selectTab = (nextTab: Tab) => {
    setTab(nextTab); setSearch(''); setStatusFilter('');
    setFacultyFilter(''); setDepartmentFilter(''); setCourseFilter(''); setTeacherFilter(''); setCohortFilter(''); setRosterFilter(''); setSectionMenu(null);
    setSort({ key: 'code', asc: true }); setPage(1);
  };
  const SortHeader: React.FC<{ value: string; label: string }> = ({ value, label }) => <button type="button" onClick={() => toggleSort(value)} className="inline-flex items-center gap-1 text-left">{label}<ArrowUpDown className="h-3 w-3" /></button>;
  const openCourse = (course?: Course) => {
    const facultyId = course?.facultyId || academicState.faculties.find((item) => item.status === 'active')?.id || '';
    const departmentId = course?.departmentId || '';
    setCourseForm(course ? { code: course.courseCode, name: course.courseName, facultyId, departmentId, status: course.status } : { ...emptyCourseForm(facultyId), departmentId });
    setCourseEditor(course || 'new'); setError('');
  };
  const openSection = (located?: { course: Course; section?: Section }, preferredCourseId?: string) => {
    if (!located?.section) {
      if (!canOpenSection) return;
      setOpening({ courseId: located?.course.id || preferredCourseId, term: located && tab === 'offerings' ? selectedTerm : currentPeriod });
      return;
    }
    if (!sectionActions) return;
    const { course, section } = located;
    setSectionForm({
      courseId: course.id, sectionNumber: Number(section.sectionNumber || section.sectionNo), semester: section.semester as CourseSemester,
      academicYear: section.academicYear, primaryTeacherId: section.primaryTeacherId || section.teacherId,
      coTeacherIds: section.coTeacherIds || [], cohorts: section.cohorts || [], status: section.status || 'active',
      rosterStatus: section.rosterStatus,
    });
    setSectionEditor({ course, section });
    setError('');
  };
  const editorCourseId = sectionEditor?.course.id;
  const editorSectionId = sectionEditor ? sectionIdOf(sectionEditor.course.id, sectionEditor.section) : undefined;
  const cohortLabel = (cohort: SectionCohort) => formatCohortLabel(cohort, academicState);
  const actionIcon = (title: string, Icon: React.ElementType, action: () => void, disabled = false) => <button type="button" title={title} aria-label={title} disabled={disabled} onClick={action} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-30"><Icon className="h-4 w-4" /></button>;

  async function commitConfirmation() {
    if (!confirm || busy) return;
    try {
      if (confirm.type === 'courses') {
        const { course } = confirm;
        if (confirm.action === 'delete') {
          if (await deleteCourse(course.id)) setConfirm(null);
        } else {
          const result = await saveCourseRecord({
            code: course.courseCode, name: course.courseName, facultyId: course.facultyId || '',
            departmentId: course.departmentId || '', status: course.status === 'active' ? 'inactive' : 'active',
          }, course.id);
          if (result.success) setConfirm(null);
          else setError(result.error || 'เปลี่ยนสถานะรายวิชาไม่สำเร็จ');
        }
      } else if (sectionActions && confirm.section) {
        const id = sectionIdOf(confirm.course.id, confirm.section);
        const result = await (confirm.action === 'delete' ? sectionActions.deleteSectionRecord(id, confirm.section.version)
          : sectionActions.setSectionStatus(id, confirm.section.status === 'inactive' ? 'active' : 'inactive', confirm.section.version));
        if (result.success) setConfirm(null);
        else setError(result.error || 'บันทึกตอนเรียนไม่สำเร็จ');
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'บันทึกไม่สำเร็จ');
    }
  }

  async function saveSection(event: React.FormEvent) {
    event.preventDefault();
    if (!sectionActions || !sectionEditor || busy) return;
    try {
      const result = await sectionActions.saveSectionRecord(sectionForm, editorSectionId, sectionEditor.section.version);
      if (result.success) setSectionEditor(null);
      else setError(result.error || 'บันทึกตอนเรียนไม่สำเร็จ');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'บันทึกตอนเรียนไม่สำเร็จ');
    }
  }

  return <div className="min-w-0 space-y-5 text-left">
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-1 basis-80 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><BookOpen className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-950 sm:text-2xl">จัดการรายวิชาและตอนเรียน</h1>
          <p className="mt-0.5 text-xs text-slate-600">จัดการรายวิชา ตอนเรียน ภาคการศึกษา กลุ่มเรียน และอาจารย์ผู้สอน</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!sectionActions && !teachingImporter} onClick={() => setTeachingImport(true)} className={`${buttonClass} border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}><Upload className="h-4 w-4 shrink-0" aria-hidden="true" />นำเข้าแผนเปิดสอน (.csv / .xlsx)</button>
        <button type="button" onClick={() => openCourse()} className={`${buttonClass} border border-slate-200 bg-white text-slate-800 hover:bg-slate-50`}><Plus className="h-4 w-4 shrink-0" aria-hidden="true" />เพิ่มรายวิชา</button>
        <button type="button" onClick={() => openSection(undefined, courseFilter)} disabled={!canOpenSection || !courses.some((course) => course.status === 'active')} className={`${buttonClass} border border-blue-600 bg-blue-600 text-white hover:bg-blue-700`}><Plus className="h-4 w-4 shrink-0" aria-hidden="true" />เปิดตอนเรียนใหม่</button>
      </div>
    </header>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(({ label, value, icon: Icon, color }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-2 text-xs text-slate-500"><span>{label}</span><Icon className={`h-4 w-4 ${color}`} /></div><div className="mt-2 flex flex-wrap items-baseline gap-2"><strong className={`font-mono text-2xl font-semibold tabular-nums ${color}`}>{value}</strong>{label !== 'รายวิชาทั้งหมด' && <span className="text-caption text-slate-500">{termLabel}</span>}</div></article>)}</div>
    <div role="tablist" aria-label="การจัดการรายวิชา" className="flex flex-wrap border-b border-slate-200">
      {([{ id: 'courses', label: 'รายวิชาทั้งหมด' }, { id: 'offerings', label: 'รายวิชาที่เปิดสอน' }, { id: 'sections', label: 'ตอนเรียน' }] as const).map(({ id, label }) =>
        <button key={id} role="tab" aria-selected={tab === id} onClick={() => selectTab(id)} className={`border-b-2 px-4 py-3 text-xs font-semibold ${tab === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{label}</button>)}
    </div>
    {tab === 'offerings' ? <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-3">
        <AcademicYearSelect years={sectionYears} value={selectedTerm.academicYear} onChange={setYearFilter} />
        <SemesterSelect value={selectedTerm.semester} onChange={(value) => setSemesterFilter(String(value))} />
        {!sectionActions && <>
          <select aria-label="รายวิชาที่ต้องการวางแผน" value={courseToPlan} onChange={event => setCourseToPlan(event.target.value)}
            className={`${inputClass} sm:w-auto`}>
            <option value="">เลือกรายวิชาที่ต้องการวางแผน</option>
            {courses.filter(course => course.status === 'active').map(course =>
              <option key={course.id} value={course.id}>{course.courseCode} — {course.courseName}</option>)}
          </select>
          <button type="button" className={`${buttonClass} bg-blue-600 text-white`} disabled={!courseToPlan || busy}
            onClick={async () => {
              setError('');
              const result = await saveCoursePlan(courseToPlan, selectedTerm, 'add');
              if (result.success) setCourseToPlan('');
              else setError(result.error || 'บันทึกแผนเปิดสอนไม่สำเร็จ');
            }}>เพิ่มแผนเปิดสอน</button>
          {error && !cancelPlanId && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </>}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[650px] text-left text-xs">
        <thead className="bg-slate-50"><tr>{['รหัสวิชา / ชื่อวิชา', 'สถานะการเปิดสอน', 'ตอนเรียนที่เปิดใช้งาน', 'อาจารย์ผู้สอน', 'การจัดรายชื่อ', 'การจัดการ'].map((label) => <th key={label} className="p-3">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{offerings.map(({ course, sections, activeSections, assignedTeacherIds, planned, configuredRosters }) => <tr key={course.id}>
          <td className="p-3"><strong className="text-blue-700">{course.courseCode}</strong><div>{course.courseName}</div></td>
          <td className="p-3">{!sections.length ? 'วางแผนเปิดสอน' : activeSections.length ? 'มีตอนเรียนเปิดใช้งาน' : 'ปิดใช้งานทุกตอนเรียน'}</td>
          <td className="p-3">{activeSections.length} / {sections.length}</td>
          <td className="p-3">{assignedTeacherIds.length} ท่าน<span className="block max-w-60 text-slate-500">{assignedTeacherIds.map((id) => teachers.find((teacher) => teacher.id === id)?.fullName).filter(Boolean).join(', ')}</span></td>
          <td className="p-3"><span>จัดรายชื่อแล้ว {configuredRosters}/{sections.length} ตอนเรียน</span><span className="block text-slate-500">ยังไม่ได้จัดรายชื่อ {sections.length - configuredRosters} ตอนเรียน</span></td>
          <td className="p-3"><div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => { selectTab('sections'); setCourseFilter(course.id); setYearFilter(String(selectedTerm.academicYear)); setSemesterFilter(String(selectedTerm.semester)); }} className={`${buttonClass} border border-slate-200`}>ดูตอนเรียน</button>
            <button type="button" onClick={() => openSection({ course })} disabled={!canOpenSection || course.status !== 'active' || selectedTerm.academicYear > currentYear} className={`${buttonClass} text-blue-700`}>เพิ่มตอนเรียน</button>
            {planned && !sections.length && <button type="button" onClick={() => { setCancelPlanId(course.id); setError(''); }} className={`${buttonClass} text-red-700`}>ลบแผน</button>}
          </div></td>
        </tr>)}{!offerings.length && <tr><td colSpan={6} className="p-8 text-center text-slate-500">ยังไม่มีรายวิชาที่เปิดสอนในภาคนี้</td></tr>}</tbody>
      </table></div>
    </section> : <>
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative min-w-56 flex-1"><span className="sr-only">ค้นหา</span><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input value={search} maxLength={tab === 'sections' ? 150 : undefined} onChange={(event) => setSearch(event.target.value)} className={`${inputClass} pl-9`} placeholder="ค้นหาด้วยรหัสวิชา หรือชื่อวิชา..." /></label>
        {tab === 'courses' && <button type="button" onClick={() => setCourseImportOpen(true)} className={`${buttonClass} shrink-0 border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100`}><Upload className="h-4 w-4" />นำเข้ารายวิชา</button>}
      </div>
      <div className="flex flex-wrap items-center gap-2.5"><span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400"><Filter className="h-4 w-4" />กรองข้อมูล:</span>
        {tab === 'sections' && <>
          <AcademicYearSelect years={sectionYears} value={sectionYearFilter} onChange={setYearFilter} allowAll />
          <SemesterSelect value={sectionSemesterFilter} onChange={(value) => setSemesterFilter(String(value))} allowAll />
          <select aria-label="สถานะการจัดรายชื่อ" value={rosterFilter} onChange={(event) => setRosterFilter(event.target.value)} className={`${inputClass} sm:w-auto`}>
            <option value="">ทุกสถานะการจัดรายชื่อ</option><option value="pending">ยังไม่ได้จัดรายชื่อ</option><option value="configured">จัดรายชื่อแล้ว</option>
          </select>
        </>}
        <select aria-label="คณะ" value={facultyFilter} onChange={(event) => { const id = event.target.value; setFacultyFilter(id); if (id && !academicState.departments.some(item => item.id === departmentFilter && item.facultyId === id)) setDepartmentFilter(''); if (id && !courses.some(item => item.id === courseFilter && item.facultyId === id)) setCourseFilter(''); }} className={`${inputClass} sm:w-auto sm:min-w-56`}><option value="">คณะทั้งหมด</option>{academicState.faculties.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.name}</option>)}</select>
        <select aria-label="ภาควิชา" disabled={tab !== 'sections' && !facultyFilter} value={departmentFilter} onChange={(event) => { const id = event.target.value; setDepartmentFilter(id); if (id && !courses.some(item => item.id === courseFilter && item.departmentId === id)) setCourseFilter(''); }} className={`${inputClass} sm:w-auto sm:min-w-44`}><option value="">ภาควิชาทั้งหมด</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select>
        {tab === 'sections' && majors.length > 0 && <select aria-label="สาขาวิชา" value={majorFilter} onChange={(event) => setCohortFilter(event.target.value)} className={`${inputClass} sm:w-auto`}><option value="">ทุกสาขาวิชา</option>{majors.map((major) => <option key={major.id} value={major.id}>{formatMajorLabel(major)}</option>)}</select>}
        {tab === 'sections' && <><select aria-label="รายวิชา" value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} className={`${inputClass} sm:w-auto sm:min-w-44`}><option value="">ทุกรายวิชา</option>{courses.filter((course) => (!facultyFilter || course.facultyId === facultyFilter) && (!departmentFilter || course.departmentId === departmentFilter)).map((course) => <option key={course.id} value={course.id}>{course.courseCode} — {course.courseName}</option>)}</select><select aria-label="อาจารย์ผู้สอน" value={teacherFilter} onChange={(event) => setTeacherFilter(event.target.value)} className={`${inputClass} sm:w-auto sm:min-w-40`}><option value="">อาจารย์ทุกคน</option>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.fullName}</option>)}</select></>}
        <select aria-label="สถานะ" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={`${inputClass} sm:w-auto sm:min-w-32`}><option value="">สถานะทั้งหมด</option><option value="active">เปิดใช้งาน</option><option value="inactive">ปิดใช้งาน</option></select>
        <span className="ml-auto text-xs text-slate-400">พบ {rows.length} {tab === 'courses' ? 'รายวิชา' : 'ตอนเรียน'}</span>
      </div>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead className="bg-slate-50 text-slate-600">{tab === 'courses' ? <tr><th className="px-4 py-3"><SortHeader value="code" label="รหัสวิชา" /></th><th className="px-4 py-3"><SortHeader value="name" label="ชื่อวิชา" /></th><th className="px-4 py-3">คณะที่รับผิดชอบ</th><th className="px-4 py-3">ภาควิชาที่รับผิดชอบ</th><th className="px-4 py-3 text-center">ตอนเรียน</th><th className="px-4 py-3 text-center">อาจารย์</th><th className="px-4 py-3 text-center">สถานะ</th><th className="px-4 py-3 text-right">การจัดการ</th></tr> : <tr><th className="px-4 py-3"><SortHeader value="code" label="รหัสวิชา" /></th><th className="px-4 py-3">ชื่อวิชา</th><th className="px-4 py-3"><SortHeader value="section" label="ตอนเรียน" /></th><th className="px-4 py-3"><SortHeader value="year" label="ภาค/ปี" /></th><th className="px-4 py-3">อาจารย์ผู้สอน</th><th className="px-4 py-3">สาขาวิชา / รหัส</th><th className="px-4 py-3 text-center">นักศึกษา</th><th className="px-4 py-3 text-center">สถานะ</th><th className="px-4 py-3 text-right">การจัดการ</th></tr>}</thead>
        <tbody className="divide-y divide-slate-100">{tab === 'courses' ? (visible as Course[]).map((course) => {
          const teacherIds = new Set(course.sections.flatMap((section) => [section.primaryTeacherId || section.teacherId, ...(section.coTeacherIds || [])]).filter(Boolean));
          const activeSectionCount = course.sections.filter((section) => section.status !== 'inactive').length;
          return <tr key={course.id} className="hover:bg-slate-50"><td className="px-4 py-4 font-mono font-bold text-blue-700">{course.courseCode}</td><td className="px-4 py-4 font-semibold">{course.courseName}</td><td className="max-w-48 truncate px-4 py-4">{course.faculty}</td><td className="max-w-44 truncate px-4 py-4">{course.department || '—'}</td><td className="px-4 py-4 text-center"><span className="font-semibold">{course.sections.length}</span>{activeSectionCount > 0 && <span className="ml-1 text-[10px] text-emerald-600">({activeSectionCount} เปิดสอน)</span>}</td><td className="px-4 py-4 text-center">{teacherIds.size} ท่าน</td><td className="px-4 py-4 text-center"><button type="button" aria-label={`${course.status === 'active' ? 'ปิด' : 'เปิด'}ใช้งานรายวิชา ${course.courseCode}`} title="คลิกเพื่อเปลี่ยนสถานะ" onClick={() => setConfirm({ type: 'courses', action: 'status', course })} className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">{statusBadge(course.status)}</button></td><td className="px-3 py-3"><div className="flex justify-end">{actionIcon('ดูรายละเอียด', Eye, () => setDetail({ type: 'courses', course }))}{actionIcon('แก้ไข', Pencil, () => openCourse(course))}{actionIcon('เปิดตอนเรียน', Plus, () => openSection(undefined, course.id), !canOpenSection || course.status !== 'active')}{actionIcon('ลบ', Trash2, () => setConfirm({ type: 'courses', action: 'delete', course }))}</div></td></tr>;
        }) : (visible as typeof sectionRows).map(({ course, section, id }) => {
          const primary = teachers.find((teacher) => teacher.id === (section.primaryTeacherId || section.teacherId));
          const co = (section.coTeacherIds || []).map((teacherId) => teachers.find((teacher) => teacher.id === teacherId)?.fullName).filter(Boolean);
          return <tr key={id} className="hover:bg-slate-50"><td className="px-4 py-4 font-mono font-bold text-blue-700">{course.courseCode}</td><td className="px-4 py-4">{course.courseName}</td><td className="px-4 py-4 font-semibold">ตอนเรียนที่ {section.sectionNo}</td><td className="px-4 py-4">{semesterLabel(section.semester)} / {section.academicYear}</td><td className="px-4 py-4"><strong>{primary?.fullName || 'ยังไม่มีอาจารย์'}</strong>{co.length > 0 && <div className="text-[10px] text-slate-500">ร่วม: {co.join(', ')}</div>}</td><td className="px-4 py-4"><div className="flex max-w-64 flex-wrap gap-1">{(section.cohorts || []).map((cohort) => <span key={cohortKey(cohort)} className="rounded-md bg-blue-50 px-2 py-1 text-[10px] text-blue-700">{cohortLabel(cohort)}</span>)}</div></td><td className="px-4 py-4 text-center"><strong>{(section.studentCount ?? sectionStudentCount(students, section))} คน</strong><span className="mt-1 block text-xs text-slate-500">{sectionRosterLabel(section)}</span></td><td className="px-4 py-4 text-center"><button type="button" aria-label={`${section.status === 'inactive' ? 'เปิด' : 'ปิด'}ใช้งานตอนเรียน ${section.sectionNo}`} title="คลิกเพื่อเปลี่ยนสถานะ" disabled={!sectionActions} onClick={() => setConfirm({ type: 'sections', action: 'status', course, section })} className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">{statusBadge(section.status)}</button></td><td className="px-3 py-3"><div className="flex justify-end"><RowActionMenu label={`การดำเนินการ ${course.courseCode} ตอนเรียนที่ ${section.sectionNo}`}
            open={sectionMenu === id} onOpenChange={(open) => setSectionMenu((current) => open ? id : current === id ? null : current)}
            actions={[
              { label: 'ดูรายละเอียด', icon: Eye, run: () => setDetail({ type: 'sections', course, section }) },
              { label: 'แก้ไข', icon: Pencil, disabled: !sectionActions, run: () => openSection({ course, section }) },
              { label: 'จัดการรายชื่อนักศึกษา', icon: Users, disabled: !sectionActions, run: () => setRosterEditor({ course, section }) },
              { label: 'นำเข้ารายชื่อเข้าตอนเรียน', icon: Upload, disabled: !sectionActions || Boolean(realSectionRoster && !realSectionImport), run: () => setRosterImport({ course, section }) },
              { label: 'ลบ', icon: Trash2, destructive: true, disabled: !sectionActions, run: () => setConfirm({ type: 'sections', action: 'delete', course, section }) },
            ]} /></div></td></tr>;
        })}{!visible.length && <tr><td colSpan={tab === 'courses' ? 8 : 9} className="px-4 py-14 text-center text-slate-400">{server && !result ? (remote?.query === query && remote.error ? 'โหลดตอนเรียนไม่สำเร็จ' : 'กำลังโหลดตอนเรียน') : tab === 'courses' ? 'ไม่พบรายวิชาที่ตรงกับเงื่อนไข' : 'ไม่พบตอนเรียนที่ตรงกับเงื่อนไข'}</td></tr>}</tbody></table></div>
      {server && remote?.query === query && remote.error && <p role="alert" className="p-3 text-sm text-red-700">{remote.error}</p>}
      <footer className="flex items-center justify-between border-t bg-slate-50 px-4 py-3 text-xs text-slate-500"><span>แสดง {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} จาก {total} รายการ</span><div className="flex items-center gap-2"><button aria-label="หน้าก่อนหน้า" disabled={page === 1} onClick={() => setPage(page - 1)} className={buttonClass}><ChevronLeft className="h-4 w-4" /></button><span>{page} / {pages}</span><button aria-label="หน้าถัดไป" disabled={page >= pages} onClick={() => setPage(page + 1)} className={buttonClass}><ChevronRight className="h-4 w-4" /></button></div></footer>
    </section>

    </>}
    <Modal isOpen={Boolean(cancelPlanId)} onClose={() => setCancelPlanId(null)} title="ยืนยันลบแผนเปิดสอน">
      <div className="space-y-3 text-sm">
        <p>ลบแผนเปิดสอน {courses.find((course) => course.id === cancelPlanId)?.courseCode} ในภาค {termLabel} หรือไม่?</p>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={() => setCancelPlanId(null)} className={buttonClass}>ยกเลิก</button>
          <button type="button" disabled={busy} onClick={async () => {
            if (!cancelPlanId) return;
            const result = await saveCoursePlan(cancelPlanId, selectedTerm, 'remove');
            if (result.success) setCancelPlanId(null);
            else setError(result.error || 'ลบแผนไม่สำเร็จ');
          }} className={`${buttonClass} bg-red-600 text-white`}>ยืนยันลบแผน</button>
        </div>
      </div>
    </Modal>
    {courseImportOpen && (courseImport ? courseImport(() => setCourseImportOpen(false)) : <CourseImportDialog onClose={() => setCourseImportOpen(false)} />)}
    <Modal isOpen={Boolean(courseEditor)} busy={busy} onClose={() => setCourseEditor(null)} title={courseEditor === 'new' ? 'เพิ่มรายวิชาใหม่' : 'แก้ไขรายวิชา'} maxWidth="wide"><form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); if (busy) return; const result = await saveCourseRecord(courseForm, courseEditor === 'new' ? undefined : courseEditor?.id); if (result.success) setCourseEditor(null); else setError(result.error || ''); }}>
      <label className="block text-xs font-semibold text-slate-700">รหัสวิชา (Course Code) <span className="text-red-500">*</span><input data-initial-focus value={courseForm.code} maxLength={20} placeholder="เช่น CS301, CPE101, INET321" onChange={(event) => setCourseForm({ ...courseForm, code: event.target.value.toUpperCase() })} className={`${inputClass} mt-1`} /><span className="mt-1 block text-[10px] font-normal text-slate-400">ตัวอักษรภาษาอังกฤษพิมพ์ใหญ่ ตัวเลข หรือเครื่องหมายขีด (สูงสุด 20 ตัวอักษร)</span></label>
      <label className="block text-xs font-semibold text-slate-700">ชื่อวิชา (Course Title) <span className="text-red-500">*</span><input value={courseForm.name} maxLength={200} placeholder="เช่น โครงสร้างข้อมูลและขั้นตอนวิธี" onChange={(event) => setCourseForm({ ...courseForm, name: event.target.value })} className={`${inputClass} mt-1`} /></label>
      <label className="block text-xs font-semibold text-slate-700">คณะที่รับผิดชอบ <span className="text-red-500">*</span><select value={courseForm.facultyId} onChange={(event) => setCourseForm({ ...courseForm, facultyId: event.target.value, departmentId: '' })} className={`${inputClass} mt-1`}><option value="">เลือกคณะ</option>{academicState.faculties.filter((faculty) => faculty.status === 'active' || faculty.id === courseForm.facultyId).map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.name}</option>)}</select></label>
      <label className="block text-xs font-semibold text-slate-700">ภาควิชาที่รับผิดชอบ (ถ้ามี)<select value={courseForm.departmentId} disabled={!courseForm.facultyId} onChange={(event) => setCourseForm({ ...courseForm, departmentId: event.target.value })} className={`${inputClass} mt-1`}><option value="">ไม่ระบุภาควิชา</option>{academicState.departments.filter((department) => department.facultyId === courseForm.facultyId && (isAcademicPathActive(academicState, 'departments', department.id) || department.id === courseForm.departmentId)).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
      <fieldset><legend className="mb-1 text-xs font-semibold text-slate-700">สถานะรายวิชา</legend><div className="flex flex-wrap gap-5 text-xs"><label className="flex items-center gap-2 text-teal-700"><input type="radio" name="course-status" checked={courseForm.status === 'active'} onChange={() => setCourseForm({ ...courseForm, status: 'active' })} />เปิดใช้งาน (Active)</label><label className="flex items-center gap-2 text-slate-500"><input type="radio" name="course-status" checked={courseForm.status === 'inactive'} onChange={() => setCourseForm({ ...courseForm, status: 'inactive' })} />ปิดใช้งาน (Inactive)</label></div></fieldset>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      <div className="flex justify-end gap-2 border-t pt-3"><button type="button" onClick={() => setCourseEditor(null)} className={`${buttonClass} bg-slate-100 text-slate-600`}>ยกเลิก</button><button className={`${buttonClass} bg-blue-600 text-white`}><Check className="h-4 w-4" />บันทึกรายวิชา</button></div>
    </form></Modal>

    {opening && (sectionWizard ? sectionWizard({ term: opening.term, years: creatableYears,
      preferredCourseId: opening.courseId, onClose: () => setOpening(null) })
      : <TeachingAssignmentDialog term={opening.term} years={creatableYears} preferredCourseId={opening.courseId} onClose={() => setOpening(null)} />)}
    {rosterEditor && (realSectionRoster ? realSectionRoster({ ...rosterEditor, onClose: () => setRosterEditor(null) })
      : <SectionRosterDialog {...rosterEditor} onClose={() => setRosterEditor(null)} />)}
    {rosterImport && (realSectionImport ? realSectionImport({ ...rosterImport, onClose: () => setRosterImport(null) })
      : <SectionRosterImportDialog {...rosterImport} onClose={() => setRosterImport(null)} />)}
    {teachingImport && (teachingImporter ? teachingImporter({ term: currentPeriod, years: creatableYears,
      onClose: () => setTeachingImport(false) })
      : <TeachingImportDialog term={currentPeriod} years={creatableYears} onClose={() => setTeachingImport(false)} />)}
    <Modal isOpen={Boolean(sectionEditor)} busy={busy} onClose={() => setSectionEditor(null)} title="แก้ไขตอนเรียน" maxWidth="wide"><form className="space-y-4" onSubmit={saveSection}>
      <label className="block text-xs font-semibold text-slate-700">รายวิชา (Course) <span className="text-red-500">*</span><select value={sectionForm.courseId} onChange={(event) => { setSectionForm({ ...sectionForm, courseId: event.target.value, cohorts: [] }); }} className={`${inputClass} mt-1`}><option value="">เลือกรายวิชา</option>{courses.filter((course) => course.status === 'active' || course.id === editorCourseId).map((course) => <option key={course.id} value={course.id}>{course.courseCode} - {course.courseName}</option>)}</select></label>
      <div className="grid gap-3 md:grid-cols-3">
      <AcademicYearSelect years={sectionYears} value={sectionForm.academicYear} onChange={(value) => setSectionForm({ ...sectionForm, academicYear: Number(value) })} />
      <SemesterSelect value={sectionForm.semester} onChange={(value) => { if (value) setSectionForm({ ...sectionForm, semester: value }); }} />
      <label className="text-xs font-semibold text-slate-700">หมายเลขตอนเรียน <span className="text-red-500">*</span><input type="number" min="1" step="1" value={sectionForm.sectionNumber} onChange={(event) => setSectionForm({ ...sectionForm, sectionNumber: Number(event.target.value) })} className={`${inputClass} mt-1`} /></label></div>
      <label className="block text-xs font-semibold text-slate-700">อาจารย์ผู้สอนหลัก (Primary Instructor) <span className="text-red-500">*</span><select value={sectionForm.primaryTeacherId} onChange={(event) => setSectionForm({ ...sectionForm, primaryTeacherId: event.target.value, coTeacherIds: sectionForm.coTeacherIds.filter((id) => id !== event.target.value) })} className={`${inputClass} mt-1`}><option value="">เลือกอาจารย์ผู้สอนหลัก</option>{activeTeachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.fullName} — {teacher.email} — {teacher.department}</option>)}</select></label>
      <fieldset><legend className="mb-1 text-xs font-semibold text-slate-700">อาจารย์ผู้สอนร่วม (Co-Instructors)</legend><div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">{activeTeachers.filter((teacher) => teacher.id !== sectionForm.primaryTeacherId).map((teacher) => <label key={teacher.id} className={`flex cursor-pointer items-center justify-between rounded-lg border p-2 text-xs ${sectionForm.coTeacherIds.includes(teacher.id) ? 'border-blue-200 bg-blue-50 text-blue-900' : 'border-transparent text-slate-700 hover:bg-white'}`}><span className="flex items-center gap-2"><input type="checkbox" checked={sectionForm.coTeacherIds.includes(teacher.id)} onChange={(event) => setSectionForm({ ...sectionForm, coTeacherIds: event.target.checked ? [...sectionForm.coTeacherIds, teacher.id] : sectionForm.coTeacherIds.filter((id) => id !== teacher.id) })} />{teacher.fullName}</span><span className="text-[10px] text-slate-400">{teacher.department}</span></label>)}</div><p className="mt-1 text-[10px] text-slate-400">สามารถเลือกอาจารย์เพิ่มเติมเพื่อร่วมตรวจข้อสอบและดูแลตอนเรียน</p></fieldset>
      {!realSectionRoster && <SectionCohortFields course={courses.find((item) => item.id === sectionForm.courseId)} value={sectionForm.cohorts}
        onChange={(cohorts) => setSectionForm({ ...sectionForm, cohorts, rosterStatus: cohorts.length ? 'configured' : sectionForm.rosterStatus })} />}
      <fieldset><legend className="mb-1 text-xs font-semibold text-slate-700">สถานะตอนเรียน</legend><div className="flex flex-wrap gap-5 text-xs"><label className="flex items-center gap-2 text-teal-700"><input type="radio" name="section-status" checked={sectionForm.status === 'active'} onChange={() => setSectionForm({ ...sectionForm, status: 'active' })} />เปิดใช้งาน (Active)</label><label className="flex items-center gap-2 text-slate-500"><input type="radio" name="section-status" checked={sectionForm.status === 'inactive'} onChange={() => setSectionForm({ ...sectionForm, status: 'inactive' })} />ปิดใช้งาน (Inactive)</label></div></fieldset>
      {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">{error}</p>}
      <div className="flex justify-end gap-2 border-t pt-3"><button type="button" disabled={busy} onClick={() => setSectionEditor(null)} className={`${buttonClass} bg-slate-100 text-slate-600`}>ยกเลิก</button><button disabled={busy} className={`${buttonClass} bg-blue-600 text-white`}><Check className="h-4 w-4" />{realSectionRoster ? 'บันทึกตอนเรียน' : 'เปิดตอนเรียน'}</button></div>
    </form></Modal>

    <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.type === 'courses' ? 'รายละเอียดรายวิชา' : 'รายละเอียดตอนเรียน'} maxWidth="4xl">{detail && <div className="space-y-5 text-sm"><dl className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">{[['รหัสวิชา', detail.course.courseCode], ['ชื่อวิชา', detail.course.courseName], ['คณะ', detail.course.faculty], ['ภาควิชา', detail.course.department], ['สถานะ', detail.course.status === 'active' ? 'เปิดใช้งาน' : 'ปิดใช้งาน']].map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>{detail.type === 'courses' ? <OfferingHistory course={detail.course} teachers={teachers} students={students} academicState={academicState} /> : detail.section && <SectionSummary course={detail.course} section={detail.section} teachers={teachers} students={students} academicState={academicState} />}</div>}</Modal>

    <Modal isOpen={Boolean(confirm)} onClose={() => setConfirm(null)} title={confirm?.action === 'delete' ? 'ยืนยันการลบ' : 'ยืนยันการเปลี่ยนสถานะ'}>{confirm && (() => { const guard = confirm.action === 'delete' ? confirm.type === 'courses' ? courseDeleteError(confirm.course, examSessions) : sectionDeleteError(confirm.course, confirm.section!, examSessions) : undefined; return <div className="space-y-4 text-sm">{guard ? <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-800"><AlertTriangle className="mb-2 h-5 w-5" />{guard}</p> : <p>ยืนยัน{confirm.action === 'delete' ? 'ลบ' : (confirm.type === 'courses' ? confirm.course.status : confirm.section?.status) === 'active' ? 'ปิดใช้งาน' : 'เปิดใช้งาน'} “{confirm.type === 'courses' ? confirm.course.courseCode : `ตอนเรียนที่ ${confirm.section?.sectionNo}`}” หรือไม่?</p>}{error && <p role="alert" className="text-red-700">{error}</p>}<div className="flex justify-end gap-2"><button className={`${buttonClass} border`} onClick={() => setConfirm(null)}>{guard ? 'ปิด' : 'ยกเลิก'}</button>{!guard && <button className={`${buttonClass} bg-blue-600 text-white`} disabled={busy} onClick={commitConfirmation}>ยืนยัน</button>}</div></div>; })()}</Modal>
  </div>;
};

const OfferingHistory: React.FC<{ course: Course; teachers: ReturnType<typeof useApp>['teachers']; students: ReturnType<typeof useApp>['students']; academicState: ReturnType<typeof useApp>['academicState'] }> = ({ course, teachers, students, academicState }) => {
  const teacherIds = [...new Set(course.sections.flatMap((section) =>
    [section.primaryTeacherId || section.teacherId, ...(section.coTeacherIds || [])]).filter(Boolean))];
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl border p-3"><span className="text-xs text-slate-500">ตอนเรียนทั้งหมด</span><strong className="mt-1 block text-xl">{course.sections.length}</strong></div>
      <div className="rounded-xl border p-3"><span className="text-xs text-slate-500">ตอนเรียนที่เปิดใช้งาน</span><strong className="mt-1 block text-xl">{course.sections.filter((section) => section.status !== 'inactive').length}</strong></div>
      <div className="rounded-xl border p-3"><span className="text-xs text-slate-500">อาจารย์ผู้สอน</span><strong className="mt-1 block text-xl">{teacherIds.length}</strong></div>
    </div>
    <div><h3 className="mb-2 font-bold">รายชื่ออาจารย์ผู้สอน</h3><p className="text-xs text-slate-600">{teacherIds.map((id) => teachers.find((teacher) => teacher.id === id)?.fullName).filter(Boolean).join(', ') || 'ยังไม่มีอาจารย์ผู้สอน'}</p></div>
    <div className="overflow-x-auto"><h3 className="mb-3 font-bold">ประวัติการเปิดสอน</h3><table className="w-full min-w-[720px] text-xs"><thead className="bg-slate-50"><tr><th className="p-3">ภาคการศึกษา</th><th className="p-3">ปีการศึกษา</th><th className="p-3">ตอนเรียน</th><th className="p-3">อาจารย์ผู้สอน</th><th className="p-3">สาขาวิชา / ปีที่เข้าศึกษา / กลุ่มเรียน</th><th className="p-3">นักศึกษา</th></tr></thead><tbody>{course.sections.map((section) => <tr key={sectionIdOf(course.id, section)} className="border-t text-center"><td className="p-3">{semesterLabel(section.semester)}</td><td>{section.academicYear}</td><td>ตอนเรียนที่ {section.sectionNo}</td><td>{teachers.find((teacher) => teacher.id === (section.primaryTeacherId || section.teacherId))?.fullName || '—'}</td><td>{(section.cohorts || []).map((cohort) => formatCohortLabel(cohort, academicState)).join(', ') || '—'}</td><td>{(section.studentCount ?? sectionStudentCount(students, section))}</td></tr>)}</tbody></table></div>
  </div>;
};

const SectionSummary: React.FC<{ course: Course; section: Section; teachers: ReturnType<typeof useApp>['teachers']; students: ReturnType<typeof useApp>['students']; academicState: ReturnType<typeof useApp>['academicState'] }> = ({ course, section, teachers, students, academicState }) => <dl className="grid gap-3 sm:grid-cols-2">{[
  ['ตอนเรียน', `ตอนเรียนที่ ${section.sectionNo}`], ['ภาคการศึกษา / ปี', `${semesterLabel(section.semester)} / ${section.academicYear}`],
  ['อาจารย์ผู้สอนหลัก', teachers.find((teacher) => teacher.id === (section.primaryTeacherId || section.teacherId))?.fullName || '—'],
  ['อาจารย์ผู้สอนร่วม', (section.coTeacherIds || []).map((id) => teachers.find((teacher) => teacher.id === id)?.fullName).filter(Boolean).join(', ') || '—'],
  ['สาขาวิชา / ปีที่เข้าศึกษา / กลุ่มเรียน', (section.cohorts || []).map((cohort) => formatCohortLabel(cohort, academicState)).join(', ') || '—'],
  ['จำนวนนักศึกษา', `${(section.studentCount ?? sectionStudentCount(students, section))} คน`],
].map(([label, value]) => <div key={label} className="rounded-xl border p-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl>;
