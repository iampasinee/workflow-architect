import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { isInCourseTerm } from '../../services/courseState';
import { maxTeachingBatchSections, nextSectionNumbers, reviewTeachingAssignment } from '../../services/teachingAssignment';
import type { Course, Teacher } from '../../types';
import type { CourseTerm, TeachingAssignmentInput } from '../../types/course';
import { formatSemester } from '../../utils/academicPeriod';
import { Modal } from '../common/Modal';
import { AcademicYearSelect, SemesterSelect, periodSelectClass } from './AcademicPeriodFields';

const sectionNames = ['ภาคการศึกษา', 'อาจารย์ผู้สอนหลัก', 'รายวิชา', 'จำนวนและหมายเลขตอนเรียน', 'อาจารย์ผู้สอนร่วม', 'ตรวจสอบการเปิดตอนเรียน'];
const button = 'rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40';
const primary = `${button} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`;
const teacherMatches = (teacher: Teacher, query: string) =>
  `${teacher.fullName} ${teacher.email}`.toLowerCase().includes(query.trim().toLowerCase());
type DraftCourse = TeachingAssignmentInput['courses'][number];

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

export function TeachingAssignmentDialog({ term, years, preferredCourseId, onClose }: {
  term: CourseTerm; years: number[]; preferredCourseId?: string; onClose: () => void;
}) {
  const { courses, teachers, academicState, planningAcademicYear, saveTeachingAssignment } = useApp();
  const catalog = courses.filter((course) => course.status === 'active');
  const activeTeachers = teachers.filter((teacher) => teacher.accountStatus === 'active');
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<TeachingAssignmentInput>(() => {
    const preferred = catalog.find((course) => course.id === preferredCourseId);
    return { ...term, primaryTeacherId: '', courses: preferred ?
      [{ courseId: preferred.id, sections: [{ sectionNumber: nextSectionNumbers(preferred, term, 1)[0], coTeacherIds: [] }] }] : [] };
  });
  const [teacherSearch, setTeacherSearch] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [sharedCoTeachers, setSharedCoTeachers] = useState<Record<string, string[]>>({});
  const [error, setError] = useState('');
  const primaryTeacher = activeTeachers.find((teacher) => teacher.id === draft.primaryTeacherId);
  const coTeachers = activeTeachers.filter((teacher) => teacher.id !== draft.primaryTeacherId);
  const total = draft.courses.reduce((count, course) => count + course.sections.length, 0);
  const review = step === 5 ? reviewTeachingAssignment(courses, academicState, teachers, draft, planningAcademicYear) : undefined;
  const title = (course?: Course) => course ? `${course.courseCode} — ${course.courseName}` : 'ไม่พบรายวิชา';

  function updateCourse(courseId: string, sections: DraftCourse['sections']) {
    setDraft({ ...draft, courses: draft.courses.map((item) => item.courseId === courseId ? { ...item, sections } : item) });
  }

  function updatePeriod(nextTerm: CourseTerm) {
    setDraft({ ...draft, ...nextTerm, courses: draft.courses.map((item) => {
      const course = courses.find((candidate) => candidate.id === item.courseId);
      const numbers = course ? nextSectionNumbers(course, nextTerm, item.sections.length) : [];
      return { ...item, sections: item.sections.map((section, index) => ({ ...section, sectionNumber: numbers[index] || section.sectionNumber })) };
    }) });
  }

  function setQuantity(course: DraftCourse, target: Course, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 0 || total - course.sections.length + quantity > maxTeachingBatchSections) return;
    const suggestions = nextSectionNumbers(target, draft, quantity);
    const used = new Set(course.sections.map((section) => section.sectionNumber));
    const sections = Array.from({ length: quantity }, (_, index) => {
      if (course.sections[index]) return course.sections[index];
      let sectionNumber = suggestions[index];
      while (used.has(sectionNumber) && Number.isSafeInteger(sectionNumber)) sectionNumber += 1;
      used.add(sectionNumber);
      return { sectionNumber, coTeacherIds: sharedCoTeachers[course.courseId] || [] };
    });
    updateCourse(course.courseId, sections);
  }

  function changeStep(next: number) {
    setError('');
    setStep(next);
  }

  function confirm() {
    const result = saveTeachingAssignment(draft);
    if (result.success) onClose();
    else setError(result.error || 'เปิดตอนเรียนไม่สำเร็จ');
  }

  return <Modal isOpen title="เปิดตอนเรียนใหม่" onClose={onClose} maxWidth="4xl" footer={
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <button type="button" onClick={onClose} className={button}>ยกเลิก</button>
      <div className="flex gap-2">
        {step > 0 && <button type="button" onClick={() => changeStep(step - 1)} className={button}>ย้อนกลับ</button>}
        {step === 5 ? <button type="button" onClick={confirm} disabled={Boolean(review?.problems.length)} className={primary}>ยืนยันเปิด {total} ตอนเรียน</button>
          : <button type="button" onClick={() => changeStep(step + 1)} className={primary}
              disabled={(step === 1 && !primaryTeacher) || (step === 2 && !draft.courses.length) || (step === 3 && draft.courses.some((item) => !item.sections.length))}>ถัดไป</button>}
      </div>
    </div>
  }>
    <div className="space-y-4 text-slate-800">
      <div aria-live="polite"><p className="text-xs text-slate-500">ขั้นที่ {step + 1} จาก {sectionNames.length}</p><h3 className="text-lg font-bold">{sectionNames[step]}</h3></div>
      {step > 0 && <p className="text-xs text-slate-600">{formatSemester(draft.semester)} / {draft.academicYear}{primaryTeacher ? ` · ${primaryTeacher.fullName}` : ''}</p>}
      {step === 0 && <div className="grid gap-3 sm:grid-cols-2">
        <AcademicYearSelect years={years} value={draft.academicYear} onChange={(value) => updatePeriod({ ...draft, academicYear: Number(value) })} />
        <SemesterSelect value={draft.semester} onChange={(value) => { if (value) updatePeriod({ ...draft, semester: value }); }} />
      </div>}
      {step === 1 && <div className="space-y-2">
        <input aria-label="ค้นหาอาจารย์ผู้สอนหลัก" placeholder="ค้นหาชื่อหรืออีเมล" value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} className={periodSelectClass} />
        <fieldset className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
          <legend className="sr-only">เลือกอาจารย์ผู้สอนหลัก</legend>
          {activeTeachers.filter((teacher) => teacher.id === primaryTeacher?.id || teacherMatches(teacher, teacherSearch)).map((teacher) => <label key={teacher.id} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-slate-50">
            <input type="radio" name="primary-teacher" checked={draft.primaryTeacherId === teacher.id} onChange={() => {
              setSharedCoTeachers(Object.fromEntries(Object.entries<string[]>(sharedCoTeachers).map(([id, ids]) => [id, ids.filter((coId) => coId !== teacher.id)])));
              setDraft({ ...draft, primaryTeacherId: teacher.id, courses: draft.courses.map((item) => ({
                ...item, sections: item.sections.map((section) => ({ ...section, coTeacherIds: section.coTeacherIds.filter((id) => id !== teacher.id) })),
              })) });
            }} />{teacher.fullName} · {teacher.email}
          </label>)}
          {!activeTeachers.some((teacher) => teacher.id === primaryTeacher?.id || teacherMatches(teacher, teacherSearch)) && <p className="p-2 text-sm">ไม่พบอาจารย์ที่เปิดใช้งาน</p>}
        </fieldset>
      </div>}
      {step === 2 && <div className="space-y-3">
        <input aria-label="ค้นหารายวิชาที่จะเปิด" placeholder="ค้นหารหัสหรือชื่อรายวิชา" value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} className={periodSelectClass} />
        <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
          {catalog.filter((course) => `${course.courseCode} ${course.courseName}`.toLowerCase().includes(courseSearch.trim().toLowerCase())).map((course) => <button type="button" key={course.id}
            aria-label={`เพิ่มรายวิชา ${course.courseCode}`} disabled={total >= maxTeachingBatchSections || draft.courses.some((item) => item.courseId === course.id)} className={`${button} block w-full text-left`}
            onClick={() => setDraft({ ...draft, courses: [...draft.courses, { courseId: course.id, sections: [{ sectionNumber: nextSectionNumbers(course, draft, 1)[0], coTeacherIds: [] }] }] })}>
            {title(course)}
          </button>)}
          {!catalog.some((course) => `${course.courseCode} ${course.courseName}`.toLowerCase().includes(courseSearch.trim().toLowerCase())) && <p className="p-2 text-sm">ไม่พบรายวิชาที่เปิดใช้งาน</p>}
        </div>
        {draft.courses.length > 0 && <ul aria-label="รายวิชาที่เลือก" className="space-y-1">{draft.courses.map(({ courseId }) => {
          const course = courses.find((item) => item.id === courseId);
          return <li key={courseId} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-sm">
            <span>{title(course)}</span>
            <button type="button" aria-label={`นำรายวิชา ${course?.courseCode} ออก`} onClick={() => {
              setDraft({ ...draft, courses: draft.courses.filter((item) => item.courseId !== courseId) });
              setSharedCoTeachers(({ [courseId]: _removed, ...other }) => other);
            }} className={button}>นำออก</button>
          </li>;
        })}</ul>}
      </div>}
      {step >= 3 && draft.courses.map((item) => {
        const course = courses.find((candidate) => candidate.id === item.courseId);
        if (!course) return <p key={item.courseId}>ไม่พบรายวิชาที่เลือก</p>;
        const existing = course.sections.filter((section) => isInCourseTerm(section, draft));
        return <fieldset key={item.courseId} className="space-y-3 rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-sm font-semibold">{title(course)}</legend>
          {step === 3 && <>
            <p className="text-xs text-slate-600">ตอนเรียนที่มีในภาคนี้ · {existing.map((section) => section.sectionNo).join(', ') || 'ยังไม่มี'}</p>
            <label className="block text-xs font-semibold">จำนวนตอนเรียนใหม่
              <input type="number" min={1} max={maxTeachingBatchSections - total + item.sections.length} value={item.sections.length || ''} aria-label={`จำนวนตอนเรียนใหม่ ${course.courseCode}`}
                onChange={(event) => setQuantity(item, course, Number(event.target.value))} className={`${periodSelectClass} mt-1 sm:w-40`} />
            </label>
            <div className="grid gap-2 sm:grid-cols-3">{item.sections.map((section, index) => <label key={index} className="text-xs font-semibold">
              หมายเลขตอนเรียน {index + 1}
              <input type="number" min={1} value={section.sectionNumber || ''} aria-label={`หมายเลขตอนเรียน ${course.courseCode} รายการ ${index + 1}`}
                className={`${periodSelectClass} mt-1`} onChange={(event) => updateCourse(item.courseId, item.sections.map((value, position) =>
                  position === index ? { ...value, sectionNumber: Number(event.target.value) } : value))} />
            </label>)}</div>
          </>}
          {step === 4 && <>
            <div className="rounded-lg bg-slate-50 p-3">
              <CoTeacherPicker teachers={coTeachers} value={sharedCoTeachers[item.courseId] || []}
                onChange={(ids) => setSharedCoTeachers({ ...sharedCoTeachers, [item.courseId]: ids })} label="อาจารย์ผู้สอนร่วมทุกตอนเรียน" />
              <button type="button" onClick={() => updateCourse(item.courseId, item.sections.map((section) => ({ ...section, coTeacherIds: sharedCoTeachers[item.courseId] || [] })))} className={`${button} mt-2`}>ใช้กับทุกตอนเรียนของวิชานี้</button>
            </div>
            {item.sections.map((section, index) => <details key={index} className="rounded-lg border border-slate-200 p-2">
              <summary className="cursor-pointer text-sm">ตอนเรียนที่ {section.sectionNumber} · ผู้สอนร่วม {section.coTeacherIds.length} คน</summary>
              <CoTeacherPicker teachers={coTeachers} value={section.coTeacherIds} label={`อาจารย์ผู้สอนร่วม ตอนเรียนที่ ${section.sectionNumber}`}
                onChange={(ids) => updateCourse(item.courseId, item.sections.map((entry, position) => position === index ? { ...entry, coTeacherIds: ids } : entry))} />
            </details>)}
          </>}
          {step === 5 && <ul className="space-y-2 text-sm">{item.sections.map((section, index) => <li key={index} className="rounded-lg bg-slate-50 p-2">
            <strong>ตอนเรียนที่ {section.sectionNumber || '—'}</strong> · ยังไม่ได้จัดรายชื่อ
            <p className="text-xs text-slate-600">ผู้สอนร่วม · {section.coTeacherIds.map((id) => activeTeachers.find((teacher) => teacher.id === id)?.fullName || 'บัญชีไม่พร้อมใช้งาน').join(', ') || 'ไม่มี'}</p>
          </li>)}</ul>}
        </fieldset>;
      })}
      {step === 5 && <p className="text-sm font-semibold">{draft.courses.length} รายวิชา · {total} ตอนเรียนใหม่</p>}
      {(error || Boolean(review?.problems.length)) && <div role="alert" className="space-y-1 rounded-xl bg-red-50 p-3 text-sm text-red-800">
        {error && <p>{error}</p>}{review?.problems.map((problem, index) => <p key={index}>{problem}</p>)}
      </div>}
    </div>
  </Modal>;
}
