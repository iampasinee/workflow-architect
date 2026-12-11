import { academicPeriodYears, formatAcademicPeriod, formatSemester, matchesAcademicPeriod } from '../../utils/academicPeriod';
import { useAcademicPeriodFilter } from '../../utils/useAcademicPeriodFilter';
import { AcademicYearSelect, SemesterSelect } from '../common/AcademicPeriodFields';
import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, ArrowRight, BookOpen, GraduationCap, Layers3, Search, UserMinus, UserPlus, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { searchStudentsByIdentity, sectionIdOf, studentMatchesSection } from '../../services/courseState';
import { calculateYearLevelFromAdmissionYear, getAdmissionCode } from '../../utils/academicYear';
import { studentAccountStatus } from '../../services/studentMaster';
import { matchesStudentStatusFilters, StudentRosterStatusCells, StudentStatusFilterField } from '../common/StudentRosterStatus';
import { RowActionMenu } from '../common/RowActionMenu';
import { Modal } from '../common/Modal';
import { SectionStudentAdditionDialog } from './SectionStudentAdditionDialog';
import type { Course, Section, Student } from '../../types';

const sameOffering = (left: Section, right: Section) =>
  left.academicYear === right.academicYear && String(left.semester) === String(right.semester);
const defaultStatusFilters = { status: '', registration: '', face: '' };
const statusSelectClass = 'w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs focus:outline-blue-600';
const rosterColumns = ['รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'สาขาวิชา', 'ปีที่เข้าศึกษา / ชั้นปี', 'กลุ่มเรียน',
  'สถานะ', 'การลงทะเบียน', 'การลงทะเบียนใบหน้า', 'การจัดการ'];

export const StudentGroupManager: React.FC = () => {
  const { academicState, courses, currentTeacher, students, teachers, mockAuthUsers, moveStudentBetweenSections, removeStudentFromSection } = useApp();
  const [courseId, setCourseId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const period = useAcademicPeriodFilter();
  const { academicYear, semester } = period.filter;
  const [courseSearch, setCourseSearch] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  const [statusFilters, setStatusFilters] = useState(defaultStatusFilters);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [removal, setRemoval] = useState<{ student: Student; sectionId: string; sectionNo: string; course: Course } | null>(null);
  const [modal, setModal] = useState<'add' | 'move' | null>(null);
  const [movingStudentId, setMovingStudentId] = useState('');
  const [moveSourceId, setMoveSourceId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [error, setError] = useState('');

  // The context has already limited Courses and Sections to this teacher's assignments.
  const selectedCourse = courses.find((course) => course.id === courseId);
  const courseAssignments = selectedCourse?.sections.map((section) => ({ section, id: sectionIdOf(selectedCourse.id, section) })) || [];
  const selectedAssignment = courseAssignments.find((item) => item.id === sectionId) || courseAssignments[0];
  const selectedSection = selectedAssignment?.section;
  const assignments = selectedSection ? courseAssignments.filter(({ section }) => sameOffering(section, selectedSection)) : [];
  const selectedSectionId = selectedAssignment?.id || '';
  const roster = useMemo(() => selectedSection ? students.filter((student) => studentMatchesSection(student, selectedSection)) : [], [students, selectedSection]);
  const filteredRoster = useMemo(() => searchStudentsByIdentity(roster, rosterSearch)
    .map((student) => ({ student, auth: studentAccountStatus(student, mockAuthUsers) }))
    .filter(({ student, auth }) => matchesStudentStatusFilters(student, auth, statusFilters)),
  [roster, rosterSearch, mockAuthUsers, statusFilters]);
  const filteredCourses = useMemo(() => {
    const query = courseSearch.trim().toLocaleLowerCase();
    return courses.flatMap((course) => {
      if (query && !`${course.courseCode} ${course.courseName}`.toLocaleLowerCase().includes(query)) return [];
      const offerings = new Map<string, Section[]>();
      for (const section of course.sections) {
        if (!matchesAcademicPeriod(section, { academicYear, semester })) continue;
        const key = `${section.academicYear}/${section.semester}`;
        const sections = offerings.get(key);
        if (sections) sections.push(section);
        else offerings.set(key, [section]);
      }
      return Array.from(offerings, ([key, sections]) => ({ key: `${course.id}/${key}`, course: { ...course, sections } }));
    });
  }, [courses, courseSearch, academicYear, semester]);
  const destinations = selectedSection ? assignments.filter((item) => item.id !== selectedSectionId && sameOffering(item.section, selectedSection)) : [];
  const canManageRoster = currentTeacher?.accountStatus === 'active' && selectedCourse?.status === 'active' && selectedSection?.status !== 'inactive';
  const movingSource = assignments.find((item) => item.id === moveSourceId);
  const movingDestinations = movingSource ? assignments.filter((item) => item.id !== moveSourceId && sameOffering(item.section, movingSource.section)) : [];
  const movingRoster = movingSource ? students.filter((student) => studentMatchesSection(student, movingSource.section)) : [];
  const sectionRoster = (section: Section) => students.filter((student) => studentMatchesSection(student, section));
  const countCourseStudents = (course: Course) => new Set(course.sections.flatMap((section) => sectionRoster(section).map((student) => student.id))).size;
  const visibleRosters = filteredCourses.flatMap(({ course }) => course.sections.map(sectionRoster));
  const memberships = visibleRosters.flat();
  const totalStudentCount = new Set(memberships.map((student) => student.id)).size;
  const teacherName = (id?: string) => teachers.find((teacher) => teacher.id === id)?.fullName || '—';
  const isPrimary = (section: Section) => (section.primaryTeacherId || section.teacherId) === currentTeacher?.id;
  const majorCode = (student: Student) => academicState.majors.find((item) => item.id === student.majorId)?.code || student.programCode || '—';
  const groupCode = (student: Student) => academicState.classGroups.find((item) => item.id === student.classGroupId)?.code || 'ยังไม่กำหนด';
  const groupCodes = [...new Set(roster.map((student) => student.classGroupId).filter((id): id is string => Boolean(id)))].map((id) =>
    academicState.classGroups.find((group) => group.id === id)?.code).filter((code): code is string => Boolean(code));

  const closeModal = () => { setModal(null); setError(''); };
  const closeRemoval = () => { setRemoval(null); setError(''); };
  const confirmRemoval = () => {
    if (!removal) return;
    const result = removeStudentFromSection(removal.student.id, removal.sectionId);
    if (result.success) closeRemoval();
    else setError(result.error || 'นำออกจากตอนเรียนไม่สำเร็จ');
  };
  const openCourse = (course: Course) => {
    setCourseId(course.id);
    setSectionId(course.sections.length ? sectionIdOf(course.id, course.sections[0]) : '');
    setRosterSearch('');
    setStatusFilters(defaultStatusFilters);
    setOpenActionId(null);
  };
  const openMove = (studentId = '', targetId = '', sourceId = selectedSectionId) => {
    setMoveSourceId(sourceId);
    setMovingStudentId(studentId);
    setDestinationId(targetId);
    setError('');
    setModal('move');
  };
  const moveStudent = () => {
    if (!movingStudentId || !destinationId) { setError('กรุณาเลือกนักศึกษาและ Section ปลายทาง'); return; }
    const result = moveStudentBetweenSections(movingStudentId, moveSourceId, destinationId);
    if (result.success) closeModal(); else setError(result.error || 'ไม่สามารถย้ายนักศึกษาได้');
  };

  return <div className="min-w-0 space-y-5 text-left">
    {!selectedCourse ? <>
      <header className="flex flex-col justify-between gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-start">
        <div><h1 className="flex items-center gap-2 text-xl font-bold text-gray-900"><BookOpen className="h-5 w-5 text-blue-600" />จัดการรายวิชา & กลุ่มเรียน</h1><p className="mt-1 text-xs text-gray-500">ตรวจสอบรายวิชาและตอนเรียนที่ท่านได้รับมอบหมาย เลือกรายวิชาเพื่อจัดการตอนเรียนและบัญชีนักศึกษา</p></div>
        <div className="inline-flex max-w-full items-center gap-2 self-start rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700"><GraduationCap className="h-4 w-4 shrink-0" /><span className="truncate">อาจารย์ผู้สอน: {currentTeacher?.fullName || '—'}</span></div>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon={BookOpen} label="รายวิชาที่พบ" value={new Set(filteredCourses.map(({ course }) => course.id)).size} suffix="วิชา" color="blue" />
        <SummaryCard icon={Layers3} label="ตอนเรียนที่พบ" value={visibleRosters.length} suffix="ตอนเรียน" color="indigo" />
        <SummaryCard icon={Users} label="นักศึกษาไม่ซ้ำ" value={totalStudentCount} suffix="คน" color="emerald" />
        <SummaryCard icon={Users} label="สมาชิกตอนเรียนรวม" value={memberships.length} suffix="รายการ" color="indigo" />
      </div>
      <section className="grid gap-2 rounded-2xl border border-gray-200 bg-white p-3 shadow-xs sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
        <label className="relative min-w-0"><span className="sr-only">ค้นหารายวิชา</span><Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" /><input type="search" value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="ค้นหารหัสวิชา หรือชื่อวิชา" className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm focus:outline-blue-600" /></label>
        <AcademicYearSelect years={academicPeriodYears(courses, period.currentPeriod.academicYear)} value={academicYear} onChange={period.setYear} allowAll />
        <SemesterSelect value={semester} onChange={period.setSemester} allowAll />
      </section>
      <h2 className="text-lg font-bold text-gray-900">{semester ? formatSemester(semester) : 'ทุกภาคการศึกษา'} / {academicYear || 'ทุกปีการศึกษา'}</h2>
      <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {filteredCourses.map(({ key, course }) => <article key={key} className="flex min-w-0 flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 font-mono text-xs font-bold text-blue-700">{course.courseCode}</span><span className="text-xs font-semibold text-gray-600">{formatAcademicPeriod(course.sections[0])}</span></div>
          <h2 className="mt-3 min-h-10 text-base font-semibold text-gray-900">{course.courseName}</h2>
          <div className="my-3 space-y-1 rounded-xl border border-gray-100 bg-gray-50 p-3">
            {course.sections.map((section) => <p key={sectionIdOf(course.id, section)} className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-700">
              <span className="font-semibold">Sec {section.sectionNo}</span>
              <span>{isPrimary(section) ? 'ผู้สอนหลัก' : 'ผู้สอนร่วม'} · {sectionRoster(section).length} คน</span>
            </p>)}
          </div>
          <div className="mt-auto flex items-end justify-between gap-3 border-t border-gray-100 pt-4"><div><p className="text-[11px] text-gray-500">นักศึกษารวม</p><p className="text-sm font-bold text-gray-900">{countCourseStudents(course)} คน</p></div><button type="button" onClick={() => openCourse(course)} className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-400">ดูรายละเอียด <ArrowRight className="h-4 w-4" /></button></div>
        </article>)}
        {!filteredCourses.length && <p className="rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500 lg:col-span-full">{courses.length ? 'ไม่พบรายวิชาที่ตรงกับปีการศึกษา ภาคการศึกษา หรือคำค้นหา' : 'ยังไม่มีรายวิชาที่ได้รับมอบหมาย'}</p>}
      </section>
    </> : <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3 text-xs"><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => { setCourseId(''); setSectionId(''); setRosterSearch(''); }} className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 font-semibold text-blue-700 hover:bg-blue-50"><ArrowLeft className="h-4 w-4" />กลับไปรายวิชาของฉัน</button><span className="text-gray-400">/</span><span className="font-semibold text-blue-700">{selectedCourse.courseCode}</span><span className="text-gray-400">/</span><span className="text-gray-600">Section {selectedSection?.sectionNo || '—'}</span></div><span className="text-gray-500">อาจารย์: <strong className="text-gray-800">{currentTeacher?.fullName}</strong></span></div>
      <section className="flex flex-col gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-blue-600 px-2 py-1 font-mono text-xs font-bold text-white">{selectedCourse.courseCode}</span><span className="text-xs text-gray-500">{[...new Set(assignments.map(({ section }) => `${formatSemester(section.semester)} / ${section.academicYear}`))].join(' • ')}</span></div><h1 className="mt-2 text-xl font-bold text-gray-900">{selectedCourse.courseName}</h1><p className="mt-1 text-xs text-gray-500">เลือกตอนเรียน (Section) เพื่อดูบัญชีรายชื่อนักศึกษา หรือทำการเพิ่มและย้ายนักศึกษาข้ามกลุ่ม</p></div>
        <div className="min-w-0 lg:text-right"><p className="text-xs font-semibold text-gray-600">ตอนเรียนที่ได้รับมอบหมาย</p><div className="mt-2 flex flex-wrap gap-2 lg:justify-end">{assignments.map((item) => <button key={item.id} type="button" onClick={() => { setSectionId(item.id); setOpenActionId(null); }} aria-pressed={selectedSectionId === item.id} className={`min-h-9 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus:ring-2 focus:ring-blue-400 ${selectedSectionId === item.id ? 'border-blue-600 bg-blue-600 text-white shadow-sm' : 'border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50'}`}>Sec {item.section.sectionNo} <span className={selectedSectionId === item.id ? 'ml-1 rounded-md bg-white/20 px-1.5 py-0.5' : 'ml-1 rounded-md bg-gray-100 px-1.5 py-0.5'}>{sectionRoster(item.section).length} คน</span></button>)}</div></div>
      </section>

      {selectedSection && <>
        <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 space-y-2 text-xs"><div className="flex flex-wrap items-center gap-2"><span className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 font-semibold text-blue-700">ตอนเรียนที่ {selectedSection.sectionNo}</span><span className="text-gray-500">• อาจารย์ผู้สอนหลัก: <strong className="text-gray-800">{teacherName(selectedSection.primaryTeacherId || selectedSection.teacherId)}</strong></span><span className="text-gray-500">• ผู้สอนร่วม: {selectedSection.coTeacherIds?.length ? selectedSection.coTeacherIds.map(teacherName).join(', ') : 'ไม่มี'}</span></div><div className="flex flex-wrap items-center gap-1.5"><span className="text-gray-600">กลุ่มเรียนที่ครอบคลุม:</span>{groupCodes.map((code) => <span key={code} className="rounded-md bg-gray-100 px-2 py-1 font-mono text-[11px] text-gray-700">{code}</span>)}{!groupCodes.length && <span className="text-gray-500">ยังไม่มีกลุ่มเรียนที่กำหนด</span>}</div></div>
          <div className="grid gap-2 sm:grid-cols-3 xl:w-[27rem] xl:shrink-0">
            <StudentStatusFilterField field="status" label="สถานะ" value={statusFilters.status}
              onChange={(status) => { setStatusFilters({ ...statusFilters, status }); setOpenActionId(null); }} selectClass={statusSelectClass} />
            <StudentStatusFilterField field="registration" label="การลงทะเบียน" value={statusFilters.registration}
              onChange={(registration) => { setStatusFilters({ ...statusFilters, registration }); setOpenActionId(null); }} selectClass={statusSelectClass} />
            <StudentStatusFilterField field="face" label="การลงทะเบียนใบหน้า" value={statusFilters.face}
              onChange={(face) => { setStatusFilters({ ...statusFilters, face }); setOpenActionId(null); }} selectClass={statusSelectClass} />
            <p className="text-[11px] text-slate-500 sm:col-span-3">สถานะใบหน้าเป็นข้อมูลจำลอง</p>
          </div>
        </section>
        <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-3 shadow-xs sm:flex-row sm:items-center"><label className="relative min-w-0 flex-1"><span className="sr-only">ค้นหานักศึกษาใน Section {selectedSection.sectionNo}</span><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input type="search" placeholder={`ค้นหานักศึกษาใน Section ${selectedSection.sectionNo} (รหัส, ชื่อ-สกุล)...`} value={rosterSearch} onChange={(event) => { setRosterSearch(event.target.value); setOpenActionId(null); }} className="min-h-9 w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label><button type="button" onClick={() => setModal('add')} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"><UserPlus className="h-4 w-4" />เพิ่มนักศึกษา</button></div>
        <div className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
          <div className="overflow-x-auto" role="region" aria-label="ตารางรายชื่อนักศึกษา" tabIndex={0}>
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead className="border-b border-gray-200 bg-gray-50 font-semibold text-gray-600">
                <tr>{rosterColumns.map((column) => <th scope="col" key={column} className="whitespace-nowrap px-3 py-3">{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredRoster.map(({ student, auth }) => {
                  const level = calculateYearLevelFromAdmissionYear(student.admissionYear);
                  return <tr key={student.id} className="hover:bg-gray-50/70">
                    <td className="whitespace-nowrap px-3 py-3 font-mono font-semibold text-gray-900">{student.studentCode}</td>
                    <td className="px-3 py-3 font-medium text-gray-900">{student.fullName}</td>
                    <td className="px-3 py-3 text-gray-700">{majorCode(student)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-700"><span className="font-mono">{student.admissionYear ? getAdmissionCode(student.admissionYear) : '—'}</span> / {level?.formattedYearLevel || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-3"><span className="rounded-md bg-gray-100 px-2 py-1 font-mono text-gray-700">{groupCode(student)}</span></td>
                    <StudentRosterStatusCells status={student.accountStatus} {...auth} cellClass="px-3 py-3" />
                    <td className="px-3 py-2">
                      <RowActionMenu label={`การจัดการ ${student.studentCode}`} open={openActionId === student.id}
                        onOpenChange={(open) => setOpenActionId((current) => open ? student.id : current === student.id ? null : current)}
                        actions={[
                          { label: 'ย้ายตอนเรียน', icon: ArrowLeftRight, disabled: !canManageRoster || !destinations.length, run: () => openMove(student.id) },
                          { label: 'นำออกจากตอนเรียน', icon: UserMinus, destructive: true, disabled: !canManageRoster,
                            run: () => { setError(''); setRemoval({ student, sectionId: selectedSectionId, sectionNo: selectedSection.sectionNo, course: selectedCourse }); } },
                        ]} />
                    </td>
                  </tr>;
                })}
                {!filteredRoster.length && <tr><td colSpan={rosterColumns.length} className="px-4 py-10 text-center text-sm text-gray-500">
                  {roster.length ? 'ไม่พบนักศึกษาที่ตรงกับตัวกรองในตอนเรียนนี้' : 'ยังไม่มีนักศึกษาในตอนเรียนนี้'}
                </td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        {!destinations.length && <p className="text-xs text-gray-500">การย้ายต้องมี Section อื่นในรายวิชาและภาคการศึกษาเดียวกันที่คุณได้รับมอบหมาย</p>}
      </>}
    </>}

    {modal === 'add' && selectedCourse && selectedSection && <React.Fragment key={selectedSectionId}>
      <SectionStudentAdditionDialog course={selectedCourse} section={selectedSection} onClose={closeModal}
        onMove={(studentId, sourceId) => openMove(studentId, selectedSectionId, sourceId)} />
    </React.Fragment>}
    <Modal isOpen={Boolean(removal)} onClose={closeRemoval} title="ยืนยันการนำออกจากตอนเรียน" maxWidth="md" footer={<>
      <button type="button" onClick={closeRemoval} className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">ยกเลิก</button>
      <button type="button" onClick={confirmRemoval} className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700">นำออกจากตอนเรียน</button>
    </>}>
      {removal && <div className="space-y-3 text-sm">
        <p>ต้องการนำสมาชิกคนนี้ออกจากตอนเรียนหรือไม่</p>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="font-semibold"><span className="font-mono">{removal.student.studentCode}</span> · {removal.student.fullName}</p>
          <p className="mt-1 text-xs text-slate-600"><span className="font-mono">{removal.course.courseCode}</span> · {removal.course.courseName} · ตอนเรียนที่ {removal.sectionNo}</p>
        </div>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </div>}
    </Modal>
    <Modal isOpen={modal === 'move'} onClose={closeModal} title="ย้ายนักศึกษา" maxWidth="md" footer={<><button type="button" onClick={closeModal} className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700">ยกเลิก</button><button type="button" onClick={moveStudent} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white">ยืนยันการย้าย</button></>}>
      <div className="space-y-3 text-xs"><label className="block font-semibold text-gray-700">นักศึกษา<select value={movingStudentId} onChange={(event) => setMovingStudentId(event.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5"><option value="">เลือกนักศึกษา</option>{movingRoster.map((student) => <option key={student.id} value={student.id}>{student.studentCode} • {student.fullName}</option>)}</select></label><p className="text-gray-600">จาก: {selectedCourse?.courseCode} • Section {movingSource?.section.sectionNo}</p><label className="block font-semibold text-gray-700">ไปยัง<select value={destinationId} onChange={(event) => setDestinationId(event.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5"><option value="">เลือก Section ปลายทาง</option>{movingDestinations.map((item) => <option key={item.id} value={item.id}>Section {item.section.sectionNo} • ภาคเรียน {item.section.semester} / {item.section.academicYear}</option>)}</select></label>{error && <p role="alert" className="font-semibold text-red-600">{error}</p>}</div>
    </Modal>
  </div>;
};

interface SummaryCardProps { icon: React.ComponentType<{ className?: string }>; label: string; value: number; suffix: string; color: 'blue' | 'indigo' | 'emerald' }
const SummaryCard: React.FC<SummaryCardProps> = ({ icon: Icon, label, value, suffix, color }) => {
  const tone = { blue: 'bg-blue-50 text-blue-600', indigo: 'bg-indigo-50 text-indigo-600', emerald: 'bg-emerald-50 text-emerald-600' }[color];
  return <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"><div className={`rounded-xl p-2.5 ${tone}`}><Icon className="h-5 w-5" /></div><div><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-xl font-bold text-gray-900">{value} <span className="text-xs font-medium text-gray-500">{suffix}</span></p></div></div>;
};
