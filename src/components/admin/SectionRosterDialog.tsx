import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { cohortKey, courseAllowsMajor, normalizeSectionOverrides, searchStudentsByIdentity, sectionIdOf, sectionStudentCount } from '../../services/courseState';
import { formatMajorLabel } from '../../services/academicState';
import type { Course, Section, SectionCohort } from '../../types';
import type { SectionRosterInput } from '../../types/course';
import { getAdmissionCode, useAcademicYear } from '../../utils/academicYear';
import { Modal } from '../common/Modal';
import { periodSelectClass } from './AcademicPeriodFields';

export function SectionCohortFields({ course, value, onChange }: {
  course?: Course; value: SectionCohort[]; onChange: (cohorts: SectionCohort[]) => void;
}) {
  const { academicState, students } = useApp();
  const currentYear = useAcademicYear();
  const majors = course ? academicState.majors.filter((major) => courseAllowsMajor(course, academicState, major.id)) : [];
  function replace(majorId: string, year: number, cohort?: SectionCohort) {
    const others = value.filter((item) => item.majorId !== majorId || item.admissionYear !== year);
    onChange(cohort ? [...others, cohort] : others);
  }
  return <fieldset className="space-y-2">
    <legend className="text-sm font-semibold">สาขาวิชา ปีที่เข้าศึกษา และกลุ่มเรียน</legend>
    {!majors.length && <p className="text-xs text-slate-500">ไม่มีสาขาวิชาที่เปิดใช้งานในสังกัดรายวิชานี้</p>}
    <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50">
      {majors.flatMap((major) => {
        const majorStudents = students.filter((student) => student.majorId === major.id && student.accountStatus === 'active');
        const groups = academicState.classGroups.filter((group) => group.majorId === major.id);
        const years = [...new Set([
          ...majorStudents.map((student) => student.admissionYear || 0), ...groups.map((group) => group.admissionYear),
          ...value.filter((cohort) => cohort.majorId === major.id).map((cohort) => cohort.admissionYear),
          currentYear, currentYear - 1, currentYear - 2, currentYear - 3,
        ])].filter((year) => year >= 2500 && year <= currentYear).sort((a, b) => b - a);
        return years.map((admissionYear) => {
          const key = cohortKey({ majorId: major.id, admissionYear });
          const selected = value.find((item) => cohortKey(item) === key);
          const whole = Boolean(selected && !selected.classGroupIds?.length);
          const eligibleGroups = groups.filter((group) => group.admissionYear === admissionYear && (group.status === 'active' || selected?.classGroupIds?.includes(group.id)));
          return <fieldset key={key} className="space-y-1 border-b border-slate-200 px-3 pb-2 last:border-0">
            <legend className="pt-2 text-xs font-semibold">{formatMajorLabel(major)} · ปีที่เข้าศึกษา {getAdmissionCode(admissionYear)} · {majorStudents.filter((student) => student.admissionYear === admissionYear).length} คน</legend>
            <div className="flex flex-wrap gap-2">
              <label className="flex items-center gap-2 rounded-lg border bg-white p-2 text-xs">
                <input type="checkbox" checked={whole} onChange={(event) => replace(major.id, admissionYear, event.target.checked ? { majorId: major.id, admissionYear } : undefined)} />
                ทั้งหมดในปีที่เข้าศึกษา
              </label>
              {eligibleGroups.map((group) => <label key={group.id} className="flex items-center gap-2 rounded-lg border bg-white p-2 text-xs">
                <input type="checkbox" disabled={whole} checked={Boolean(selected?.classGroupIds?.includes(group.id))} onChange={(event) => {
                  const previous = selected?.classGroupIds || [];
                  const ids = event.target.checked ? [...previous, group.id] : previous.filter((id) => id !== group.id);
                  replace(major.id, admissionYear, ids.length ? { majorId: major.id, admissionYear, classGroupIds: ids } : undefined);
                }} />{group.code}
              </label>)}
            </div>
          </fieldset>;
        });
      })}
    </div>
  </fieldset>;
}

export function SectionRosterDialog({ course, section, onClose }: { course: Course; section: Section; onClose: () => void }) {
  const { students, saveSectionRoster } = useApp();
  const [draft, setDraft] = useState<SectionRosterInput>(() => ({ cohorts: section.cohorts || [], ...normalizeSectionOverrides(section) }));
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const count = sectionStudentCount(students, { ...section, ...draft, rosterStatus: 'configured' });
  const options = search.trim() ? searchStudentsByIdentity(students.filter((student) => student.accountStatus === 'active'), search) : [];

  function changeStudent(id: string, action: 'include' | 'exclude' | 'remove') {
    setDraft({
      ...draft,
      includedStudentIds: [...draft.includedStudentIds.filter((value) => value !== id), ...(action === 'include' ? [id] : [])],
      excludedStudentIds: [...draft.excludedStudentIds.filter((value) => value !== id), ...(action === 'exclude' ? [id] : [])],
    });
  }

  function save() {
    const result = saveSectionRoster(sectionIdOf(course.id, section), draft);
    if (result.success) onClose();
    else setError(result.error || 'บันทึกรายชื่อไม่สำเร็จ');
  }

  return <Modal isOpen title="จัดการรายชื่อนักศึกษา" maxWidth="4xl" onClose={onClose} footer={<>
    <button type="button" onClick={onClose} className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700">ยกเลิก</button>
    <button type="button" onClick={save} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white">บันทึกรายชื่อ</button>
  </>}>
    <div className="space-y-4">
      <p className="text-sm font-semibold">{course.courseCode} — {course.courseName} · ตอนเรียนที่ {section.sectionNo}</p>
      <SectionCohortFields course={course} value={draft.cohorts} onChange={(cohorts) => setDraft({ ...draft, cohorts })} />
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">เพิ่มหรือยกเว้นนักศึกษาเป็นรายคน</h3>
        <input aria-label="ค้นหานักศึกษาเพื่อจัดรายชื่อ" placeholder="ค้นหาด้วยรหัสหรือชื่อ" value={search} onChange={(event) => setSearch(event.target.value)} className={periodSelectClass} />
        {Boolean(search.trim()) && <ul className="max-h-36 space-y-1 overflow-y-auto">
          {options.map((student) => <li key={student.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-xs">
            <span>{student.studentCode} · {student.fullName}</span>
            <div className="flex gap-2">
              <button type="button" aria-label={`เพิ่มในรายชื่อ ${student.studentCode}`} onClick={() => changeStudent(student.id, 'include')} className="rounded-md border bg-white p-1.5">เพิ่มในรายชื่อ</button>
              <button type="button" aria-label={`ยกเว้นจากรายชื่อ ${student.studentCode}`} onClick={() => changeStudent(student.id, 'exclude')} className="rounded-md border bg-white p-1.5">ยกเว้น</button>
            </div>
          </li>)}
          {!options.length && <li className="text-xs text-slate-500">ไม่พบนักศึกษาที่เปิดใช้งาน</li>}
        </ul>}
        <ul className="space-y-1">
          {[...draft.includedStudentIds, ...draft.excludedStudentIds].map((id) => {
            const student = students.find((item) => item.id === id);
            return <li key={id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2 text-xs">
              <span>{draft.includedStudentIds.includes(id) ? 'เพิ่ม' : 'ยกเว้น'} · {student ? `${student.studentCode} ${student.fullName}` : id}</span>
              <button type="button" onClick={() => changeStudent(id, 'remove')} className="rounded-md border p-1.5">นำออก</button>
            </li>;
          })}
        </ul>
      </section>
      <p className="rounded-lg bg-blue-50 p-2 text-sm text-blue-900">หลังบันทึก · จัดรายชื่อแล้ว · {count} คน{count ? '' : ' · ยังไม่มีผู้มีสิทธิ์สอบ'}</p>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
    </div>
  </Modal>;
}
