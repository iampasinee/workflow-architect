import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isInCourseTerm } from '../../services/courseState';
import { maxTeachingBatchSections, nextSectionNumbers, reviewTeachingAssignment } from '../../services/teachingAssignment';
import type { Course, Teacher } from '../../types';
import type { FacultyRecord } from '../../types/academic';
import type { CourseTerm, TeachingAssignmentInput } from '../../types/course';
import { formatSemester, isCourseSemester, isFullAcademicYear } from '../../utils/academicPeriod';
import { Modal } from '../common/Modal';
import { AcademicYearSelect, SemesterSelect, periodSelectClass } from '../common/AcademicPeriodFields';

const sectionNames = ['ภาคการศึกษา', 'ตารางรายวิชาและตอนเรียน', 'ตรวจสอบและยืนยัน'];
const button = 'rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40';
const primary = `${button} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`;
const teacherMatches = (teacher: Teacher, query: string) =>
  `${teacher.fullName} ${teacher.email}`.toLowerCase().includes(query.trim().toLowerCase());
type DraftCourse = TeachingAssignmentInput['courses'][number];

function FacultyFilter({ faculties, label, value, onChange }: {
  faculties: FacultyRecord[]; label: string; value: string; onChange: (id: string) => void;
}) {
  return <label className="block min-w-0 space-y-1 text-xs font-semibold">
    <span>{label}</span>
    <select value={value} onChange={(event) => onChange(event.target.value)} className={periodSelectClass}>
      <option value="">คณะทั้งหมด</option>
      {faculties.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.name}</option>)}
    </select>
  </label>;
}

function RemoveCourseButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick}
    className="inline-grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-blue-600">
    <Trash2 className="h-4 w-4" aria-hidden="true" />
  </button>;
}

function CoTeacherPicker({ teachers, value, onChange, label }: {
  teachers: Teacher[]; value: string[]; onChange: (ids: string[]) => void; label: string;
}) {
  const [search, setSearch] = useState('');
  return <fieldset className="space-y-2">
    <legend className="text-sm font-semibold">{label}</legend>
    <input aria-label={`ค้นหา${label}`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาชื่อหรืออีเมล" className={periodSelectClass} />
    <div className="max-h-36 space-y-1 overflow-y-auto">
      {teachers.filter((teacher) => teacherMatches(teacher, search)).map((teacher) => <label key={teacher.id} className="flex items-center gap-2 rounded-lg p-2 text-xs hover:bg-white">
        <input type="checkbox" checked={value.includes(teacher.id)} onChange={(event) => onChange(event.target.checked ? [...value, teacher.id] : value.filter((id) => id !== teacher.id))} />
        <span>{teacher.fullName} · {teacher.email}</span>
      </label>)}
    </div>
    {value.length > 0 && <p className="text-xs text-slate-600">เลือก {value.length} คน</p>}
  </fieldset>;
}

const recoveryKey = 'securelab_teaching_assignment_review_v1';

function readRecoveryDraft(): TeachingAssignmentInput | null {
  try {
    const draft: TeachingAssignmentInput = JSON.parse(sessionStorage.getItem(recoveryKey) || 'null');
    return draft && isFullAcademicYear(draft.academicYear) && isCourseSemester(draft.semester) &&
      typeof draft.primaryTeacherId === 'string' && Array.isArray(draft.courses) &&
      draft.courses.every((item) => typeof item.courseId === 'string' && Array.isArray(item.sections) && item.sections.every((section) =>
        Number.isSafeInteger(section.sectionNumber) && Array.isArray(section.coTeacherIds) && section.coTeacherIds.every((id) => typeof id === 'string')))
      && draft.courses.reduce((count, item) => count + item.sections.length, 0) <= maxTeachingBatchSections ? draft : null;
  } catch { return null; }
}

function renumber(draft: TeachingAssignmentInput, courses: Course[]): TeachingAssignmentInput {
  return { ...draft, courses: draft.courses.map((item) => {
    const course = courses.find((candidate) => candidate.id === item.courseId);
    const numbers = course ? nextSectionNumbers(course, draft, item.sections.length) : [];
    return { ...item, sections: item.sections.map((section, index) => ({ ...section, sectionNumber: numbers[index] || section.sectionNumber })) };
  }) };
}

const courseMatches = (course: Course, query: string) => `${course.courseCode} ${course.courseName}`.toLowerCase().includes(query.trim().toLowerCase());

interface WizardProps {
  term: CourseTerm; years: number[]; preferredCourseId?: string; onClose: () => void;
}

export function TeachingAssignmentDialog(props: WizardProps) {
  const context = useApp();
  return <TeachingAssignmentView {...props} {...context} />;
}

type WizardSource = ReturnType<typeof useApp>;
type SaveResult = ReturnType<WizardSource['saveTeachingAssignment']>;

export function TeachingAssignmentView({ term, years, preferredCourseId, onClose, courses, teachers,
  academicState, saveTeachingAssignment, refreshCourses,
}: WizardProps & Pick<WizardSource, 'courses' | 'teachers' | 'academicState'> & {
  saveTeachingAssignment: (draft: TeachingAssignmentInput) => SaveResult | Promise<SaveResult>;
  refreshCourses?: () => Promise<Course[]>;
}) {
  const catalog = courses.filter((course) => course.status === 'active');
  const activeTeachers = teachers.filter((teacher) => teacher.accountStatus === 'active');
  const [recovered] = useState(() => refreshCourses ? null : readRecoveryDraft());
  const [step, setStep] = useState(recovered ? 1 : 0);
  const [draft, setDraft] = useState<TeachingAssignmentInput>(() => {
    if (recovered) return renumber(recovered, courses);
    const preferred = catalog.find((course) => course.id === preferredCourseId);
    return { ...term, primaryTeacherId: '', courses: preferred ?
      [{ courseId: preferred.id, sections: [{ sectionNumber: nextSectionNumbers(preferred, term, 1)[0], coTeacherIds: [] }] }] : [] };
  });
  useEffect(() => { if (recovered) sessionStorage.removeItem(recoveryKey); }, [recovered]);
  const [teacherFaculty, setTeacherFaculty] = useState('');
  const [courseFaculty, setCourseFaculty] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');
  const courseSearchInput = useRef<HTMLInputElement>(null);
  const [courseSearch, setCourseSearch] = useState('');
  const [sharedCoTeachers, setSharedCoTeachers] = useState<Record<string, string[]>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const primaryTeacher = activeTeachers.find((teacher) => teacher.id === draft.primaryTeacherId);
  const teacherCandidates = activeTeachers.filter((teacher) =>
    (!teacherFaculty || teacher.facultyId === teacherFaculty) &&
    (teacher.id === primaryTeacher?.id || teacherMatches(teacher, teacherSearch) ||
      teacher.teacherCode.toLowerCase().includes(teacherSearch.trim().toLowerCase())));
  const courseCandidates = catalog.filter((course) =>
    (!courseFaculty || course.facultyId === courseFaculty) && courseMatches(course, courseSearch));
  const coTeachers = activeTeachers.filter((teacher) => teacher.id !== draft.primaryTeacherId);
  const total = draft.courses.reduce((count, course) => count + course.sections.length, 0);
  const review = step === 2 ? reviewTeachingAssignment(courses, academicState, teachers, draft) : undefined;
  const candidate = step === 2 ? renumber(draft, courses) : undefined;
  const numbersChanged = candidate?.courses.some((course, i) => course.sections.some((section, j) =>
    section.sectionNumber !== draft.courses[i].sections[j].sectionNumber));
  const title = (course?: Course) => course ? `${course.courseCode} — ${course.courseName}` : 'ไม่พบรายวิชา';

  function updateCourse(courseId: string, sections: DraftCourse['sections']) {
    setDraft({ ...draft, courses: draft.courses.map((item) => item.courseId === courseId ? { ...item, sections } : item) });
  }

  function setQuantity(item: DraftCourse, course: Course, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 0 || total - item.sections.length + quantity > maxTeachingBatchSections) return;
    const numbers = nextSectionNumbers(course, draft, quantity);
    updateCourse(item.courseId, numbers.map((sectionNumber, index) => ({
      sectionNumber, coTeacherIds: item.sections[index]?.coTeacherIds || sharedCoTeachers[item.courseId] || [],
    })));
  }

  function changeStep(next: number) {
    setError('');
    setStep(next);
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await saveTeachingAssignment(draft);
      if (result.success) onClose();
      else setError(result.error || 'เปิดตอนเรียนไม่สำเร็จ');
    } finally { setBusy(false); }
  }

  async function reloadDraft() {
    if (refreshCourses) {
      setBusy(true);
      try {
        setDraft(renumber(draft, await refreshCourses()));
        changeStep(1);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'โหลดข้อมูลล่าสุดไม่สำเร็จ');
      } finally { setBusy(false); }
      return;
    }
    try {
      sessionStorage.setItem(recoveryKey, JSON.stringify(draft));
      window.location.reload();
    } catch {
      setError('เก็บร่างก่อนโหลดใหม่ไม่ได้ กรุณาจดข้อมูลที่เลือกไว้แล้วโหลดหน้าใหม่');
    }
  }

  return <Modal isOpen title="เปิดตอนเรียนใหม่" onClose={onClose} busy={busy} maxWidth={step === 0 ? '2xl' : step === 1 ? 'wide' : '4xl'} footer={
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <button type="button" onClick={onClose} disabled={busy} className={button}>ยกเลิก</button>
      <div className="flex flex-wrap gap-2">
        {step > 0 && <button type="button" onClick={() => changeStep(step - 1)} disabled={busy} className={button}>ย้อนกลับ</button>}
        {step === 2 ? <button type="button" onClick={confirm} disabled={busy || numbersChanged || Boolean(review?.problems.length) || Boolean(error)} className={primary}>ยืนยันเปิด {total} ตอนเรียน</button>
          : <button type="button" onClick={() => changeStep(step + 1)} className={primary}
              disabled={step === 0
                ? !primaryTeacher || !isFullAcademicYear(draft.academicYear) || !isCourseSemester(draft.semester)
                : !draft.courses.length || draft.courses.some((item) => !item.sections.length)}>
              {step === 0 ? 'ถัดไป: จัดการรายวิชาและตอนเรียน' : 'ถัดไป: ตรวจสอบและยืนยัน'}
            </button>}
      </div>
    </div>
  }>
    <div className="space-y-4 text-slate-800">
      <nav aria-label="ขั้นตอนเปิดตอนเรียน">
        <p aria-live="polite" className="sr-only">ขั้นที่ {step + 1} จาก {sectionNames.length}</p>
        <ol className="grid grid-cols-3 gap-1.5 border-b border-slate-200 pb-3 sm:gap-3">
          {sectionNames.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined}
            className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl p-1.5 text-center text-xs font-semibold sm:flex-row sm:text-left ${index === step ? 'bg-blue-50 text-blue-800' : 'text-slate-600'}`}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-xs ${index === step ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>{index + 1}</span>
            {label}
          </li>)}
        </ol>
      </nav>
      {step > 0 && <section aria-label="ภาคเรียนและผู้สอนที่เลือก" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3 sm:p-4">
        <div className="min-w-0">
          <h4 className="text-2xl font-bold leading-tight text-blue-950 sm:text-3xl">ปีการศึกษา {draft.academicYear} · {formatSemester(draft.semester)}</h4>
          {primaryTeacher && <p className="mt-1 text-base font-semibold text-slate-700">อาจารย์ผู้สอนหลัก · {primaryTeacher.fullName}</p>}
        </div>
        {step === 1 && <button type="button" className={`${button} inline-flex items-center gap-1.5 bg-white text-blue-800 hover:border-blue-300`}
          onClick={() => courseSearchInput.current?.focus()} disabled={total >= maxTeachingBatchSections}>
          <Plus className="h-4 w-4" aria-hidden="true" />เพิ่มแถวรายวิชา
        </button>}
      </section>}
      {recovered && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">คำนวณหมายเลขจากข้อมูลล่าสุดแล้ว กรุณาตรวจร่างและยืนยันอีกครั้ง</p>}
      {step === 0 && <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <AcademicYearSelect showEra years={years} value={draft.academicYear} onChange={(value) => setDraft(renumber({ ...draft, academicYear: Number(value) }, courses))} />
          <SemesterSelect value={draft.semester} onChange={(value) => { if (value) setDraft(renumber({ ...draft, semester: value }, courses)); }} />
        </div>
        <div className="space-y-2">
          <h4 className="text-base font-semibold">อาจารย์ผู้สอนหลัก</h4>
          <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_clamp(11rem,32%,15rem)]">
            <input aria-label="ค้นหาอาจารย์ผู้สอนหลัก" placeholder="ค้นหาชื่อหรืออีเมล" value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} className={`${periodSelectClass} min-w-0`} />
            <FacultyFilter label="คณะของอาจารย์" faculties={academicState.faculties} value={teacherFaculty} onChange={setTeacherFaculty} />
          </div>
          {primaryTeacher && teacherFaculty && primaryTeacher.facultyId !== teacherFaculty &&
            <p className="text-xs text-slate-600">อาจารย์ที่เลือกไว้ · {primaryTeacher.fullName}</p>}
          <fieldset className="max-h-56 min-w-0 overflow-y-auto rounded-xl border border-slate-200 p-2">
            <legend className="sr-only">เลือกอาจารย์ผู้สอนหลัก</legend>
            {teacherCandidates.map((teacher) => <label key={teacher.id} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-slate-50">
              <input type="radio" name="primary-teacher" checked={draft.primaryTeacherId === teacher.id} onChange={() => {
                setSharedCoTeachers(Object.fromEntries(Object.entries<string[]>(sharedCoTeachers).map(([id, ids]) => [id, ids.filter((coId) => coId !== teacher.id)])));
                setDraft({ ...draft, primaryTeacherId: teacher.id, courses: draft.courses.map((item) => ({
                  ...item, sections: item.sections.map((section) => ({ ...section, coTeacherIds: section.coTeacherIds.filter((id) => id !== teacher.id) })),
                })) });
              }} />
              <span className="min-w-0 wrap-anywhere">{teacher.fullName} · {teacher.email}</span>
            </label>)}
            {!teacherCandidates.length && <p className="p-2 text-sm text-slate-500">ไม่พบอาจารย์ตามตัวกรอง</p>}
          </fieldset>
        </div>
      </div>}
      {step === 1 && <>
        <section className="space-y-2">
          <div className="grid items-end gap-2 sm:grid-cols-[clamp(11rem,32%,15rem)_minmax(0,1fr)]">
            <FacultyFilter label="คณะของรายวิชา" faculties={academicState.faculties} value={courseFaculty} onChange={setCourseFaculty} />
            <input ref={courseSearchInput} aria-label="ค้นหารายวิชาที่จะเปิด" placeholder="ค้นหารหัสหรือชื่อวิชา" value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} className={`${periodSelectClass} min-w-0`} />
          </div>
          <div className="max-h-28 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
            {courseCandidates.map((course) => <button type="button" key={course.id}
              aria-label={`เพิ่มรายวิชา ${course.courseCode}`} disabled={total >= maxTeachingBatchSections || draft.courses.some((item) => item.courseId === course.id)}
              className={`${button} block w-full text-left`} onClick={() => setDraft({ ...draft, courses: [...draft.courses, {
                courseId: course.id, sections: [{ sectionNumber: nextSectionNumbers(course, draft, 1)[0], coTeacherIds: [] }],
              }] })}><span className="font-mono">{course.courseCode}</span> — {course.courseName}</button>)}
            {!courseCandidates.length && <p className="p-2 text-sm">ไม่พบรายวิชาที่เปิดใช้งาน</p>}
          </div>
        </section>
        <div className="max-h-[42vh] overflow-auto rounded-xl border border-slate-200" tabIndex={0} aria-label="เลื่อนตารางรายวิชาและตอนเรียน">
          <table aria-label="ตารางรายวิชาและตอนเรียน" className="w-full min-w-[920px] table-fixed text-left text-xs">
            <colgroup><col className="w-12" /><col className="w-1/4" /><col className="w-80" /><col /><col className="w-20" /></colgroup>
            <thead className="sticky top-0 z-10 bg-slate-100"><tr>{['ลำดับ', 'A · รายวิชา', 'B · จำนวนและหมายเลขตอนเรียน', 'C · อาจารย์ผู้สอนร่วม', 'การจัดการ'].map((label) => <th key={label} scope="col" className="border-r border-slate-200 px-3 py-2 font-semibold last:border-r-0">{label}</th>)}</tr></thead>
            {draft.courses.length === 0 && <tbody><tr><td colSpan={5} className="p-3 text-center text-slate-500">ยังไม่ได้เลือกรายวิชา</td></tr></tbody>}
            {draft.courses.map((item, courseIndex) => {
              const course = courses.find((candidate) => candidate.id === item.courseId);
              const remove = () => {
                setDraft({ ...draft, courses: draft.courses.filter((entry) => entry.courseId !== item.courseId) });
                setSharedCoTeachers(({ [item.courseId]: _removed, ...other }) => other);
              };
              if (!course) return <tbody key={item.courseId}><tr>
                <td colSpan={4} className="p-2 text-red-700">ไม่พบรายวิชาที่เลือก</td>
                <td className="p-2 text-center"><RemoveCourseButton label="นำรายวิชาที่ไม่พบออก" onClick={remove} /></td>
              </tr></tbody>;
              const existing = course.sections.filter((section) => isInCourseTerm(section, draft));
              const count = Math.max(1, item.sections.length);
              return <tbody key={item.courseId} aria-label={title(course)} className="border-t border-slate-200">
                {Array.from({ length: count }, (_, index) => item.sections[index]).map((section, index) => <tr key={index} className="border-b border-slate-100 align-top hover:bg-blue-50/40 [&>td]:border-r [&>td]:border-slate-100 [&>td]:p-2 [&>td:last-child]:border-r-0">
                  {index === 0 && <>
                    <td rowSpan={count} className="w-12 text-center font-mono tabular-nums text-slate-600">{courseIndex + 1}</td>
                    <th scope="rowgroup" rowSpan={count} className="w-52 border-r border-slate-200 p-2">
                      <strong className="font-mono font-semibold text-blue-800">{course.courseCode}</strong><p className="font-normal">{course.courseName}</p>
                      {course.status === 'active' && <p className="mt-1 text-caption font-medium text-emerald-800">พบรายวิชาในระบบแล้ว</p>}
                      <p className="mt-1 font-normal text-slate-500">ตอนเรียนเดิม · {existing.map((entry) => entry.sectionNo).join(', ') || '—'}</p>
                      <details className="mt-2 font-normal"><summary className="cursor-pointer font-semibold">ผู้สอนร่วมทุกตอนเรียน</summary>
                        <CoTeacherPicker teachers={coTeachers} value={sharedCoTeachers[item.courseId] || []} onChange={(ids) => setSharedCoTeachers({ ...sharedCoTeachers, [item.courseId]: ids })} label="อาจารย์ผู้สอนร่วมทุกตอนเรียน" />
                        <button type="button" className={`${button} mt-1`} onClick={() => updateCourse(item.courseId, item.sections.map((entry) => ({ ...entry, coTeacherIds: sharedCoTeachers[item.courseId] || [] })))}>ใช้กับทุกตอนเรียนของวิชานี้</button>
                      </details>
                    </th>
                    <td rowSpan={count}>
                      <label className="mb-2 flex items-center gap-2 text-xs font-medium">
                        จำนวนใหม่
                        <input type="number" min={1} max={maxTeachingBatchSections - total + item.sections.length} value={item.sections.length || ''}
                          aria-label={`จำนวนตอนเรียนใหม่ ${course.courseCode}`} onChange={(event) => setQuantity(item, course, Number(event.target.value))}
                          className={`${periodSelectClass} max-w-20 text-right font-mono tabular-nums`} />
                      </label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {item.sections.map((entry, position) => <span key={position} className="inline-flex min-w-0 items-center gap-1 rounded-md bg-slate-100 px-2 py-1.5 font-mono text-xs tabular-nums">
                          <span aria-hidden="true">Sec</span>
                          <input readOnly aria-label={`หมายเลขตอนเรียน ${course.courseCode} รายการ ${position + 1}`}
                            title={String(entry.sectionNumber || '')} value={entry.sectionNumber || ''}
                            className="min-w-0 w-full rounded bg-transparent focus-visible:outline-blue-600" />
                        </span>)}
                      </div>
                    </td>
                  </>}
                  <td>{section && <details><summary className="cursor-pointer rounded-lg bg-slate-50 p-2">ตอนเรียนที่ {section.sectionNumber} · ผู้สอนร่วม {section.coTeacherIds.length} คน</summary>
                    <CoTeacherPicker teachers={coTeachers} value={section.coTeacherIds} label={`อาจารย์ผู้สอนร่วม ตอนเรียนที่ ${section.sectionNumber}`}
                      onChange={(ids) => updateCourse(item.courseId, item.sections.map((entry, position) => position === index ? { ...entry, coTeacherIds: ids } : entry))} />
                  </details>}</td>
                  {index === 0 && <td rowSpan={count} className="text-center"><RemoveCourseButton label={`นำรายวิชา ${course.courseCode} ออก`} onClick={remove} /></td>}
                </tr>)}
              </tbody>;
            })}
          </table>
        </div>
      </>}
      {step === 2 && <>
        <p className="text-sm font-semibold">{draft.courses.length} รายวิชา · {total} ตอนเรียนใหม่</p>
        <div className="max-h-[42vh] overflow-auto rounded-xl border border-slate-200" tabIndex={0} aria-label="เลื่อนตารางตรวจสอบ">
          <table aria-label="ตรวจสอบรายวิชาและตอนเรียน" className="w-full min-w-[540px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-100">
              <tr>{['รายวิชา', 'หมายเลขตอนเรียน', 'อาจารย์ผู้สอนร่วม', 'สถานะรายชื่อ'].map((label) => <th key={label} scope="col" className="p-2 font-semibold">{label}</th>)}</tr>
            </thead>
            {draft.courses.map((item) => {
              const course = courses.find((entry) => entry.id === item.courseId);
              return <tbody key={item.courseId} className="border-t border-slate-200">
                {item.sections.map((section, index) => <tr key={index} className="align-top hover:bg-blue-50/40 [&>td]:p-2">
                  {index === 0 && <th scope="rowgroup" rowSpan={item.sections.length} className="border-r border-slate-100 p-2 font-normal">
                    {course ? <><strong className="block font-mono font-semibold text-blue-800">{course.courseCode}</strong>{course.courseName}</> : 'ไม่พบรายวิชา'}
                  </th>}
                  <td><strong className="font-semibold">ตอนเรียนที่ <span className="font-mono">{section.sectionNumber || '—'}</span></strong></td>
                  <td>ผู้สอนร่วม · {section.coTeacherIds.map((id) => activeTeachers.find((teacher) => teacher.id === id)?.fullName || 'บัญชีไม่พร้อมใช้งาน').join(', ') || 'ไม่มี'}</td>
                  <td><span className="rounded-md bg-amber-50 px-2 py-1 text-caption font-medium text-amber-900">ยังไม่ได้จัดรายชื่อ</span></td>
                </tr>)}
              </tbody>;
            })}
          </table>
        </div>
        {candidate && numbersChanged && <button type="button" onClick={() => { setDraft(candidate); changeStep(1); }} className={button}>คำนวณหมายเลขใหม่และกลับไปตรวจร่าง</button>}
      </>}
      {(error || Boolean(review?.problems.length)) && <div role="alert" className="space-y-1 rounded-xl bg-red-50 p-3 text-sm text-red-800">
        {error && <p>{error}</p>}{review?.problems.map((problem, index) => <p key={index}>{problem}</p>)}
        {error.includes('โหลดหน้าใหม่') && <div className="space-y-1">
          {!refreshCourses && <p>หลังโหลดใหม่ เปิดเมนูนี้อีกครั้งเพื่อทบทวนร่างที่คำนวณหมายเลขใหม่</p>}
          <button type="button" disabled={busy} onClick={reloadDraft} className={button}>เก็บร่างและโหลดข้อมูลล่าสุด</button>
        </div>}
      </div>}
    </div>
  </Modal>;
}
