import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { cohortKey, courseAllowsMajor, findSection, normalizeSectionOverrides, searchStudentsByIdentity, sectionIdOf, sectionRosterLabel, sectionStudents, sectionStudentCount } from '../../services/courseState';
import { academicPath, classGroupsForCohort, formatMajorLabel } from '../../services/academicState';
import type { Course, Section, SectionCohort, Student } from '../../types';
import type { AcademicState } from '../../types/academic';
import type { SectionRosterInput } from '../../types/course';
import { getAdmissionCode, useAcademicYear } from '../../utils/academicYear';
import { Modal } from '../common/Modal';
import { formatSemester } from '../../utils/academicPeriod';
import { AcademicCascade, emptyAcademicSelection } from './AcademicCascade';
import { SectionRosterImportDialog } from './SectionRosterImportDialog';
import { periodSelectClass } from '../common/AcademicPeriodFields';

type CohortFieldsProps = {
  course?: Course; value: SectionCohort[]; onChange: (cohorts: SectionCohort[]) => void;
};

export function SectionCohortFields(props: CohortFieldsProps) {
  const { academicState, students } = useApp();
  const currentYear = useAcademicYear();
  return <SectionCohortFieldsView {...props} academicState={academicState} students={students} currentYear={currentYear} />;
}

export function SectionCohortFieldsView({ course, value, onChange, academicState, students, currentYear }: CohortFieldsProps & {
  academicState: AcademicState;
  students?: Pick<Student, 'majorId' | 'admissionYear' | 'accountStatus'>[];
  currentYear: number;
}) {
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
        const majorStudents = students?.filter((student) => student.majorId === major.id && student.accountStatus === 'active') ?? [];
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
            <legend className="pt-2 text-xs font-semibold">{formatMajorLabel(major)} · ปีที่เข้าศึกษา {getAdmissionCode(admissionYear)}{students && ` · ${majorStudents.filter((student) => student.admissionYear === admissionYear).length} คน`}</legend>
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

type RosterProps = { course: Course; section: Section; onClose: () => void };
const secondary = 'rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50';
const primary = 'rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';

export function SectionRosterDialog({ course, section, onClose }: RosterProps) {
  const { students, courses, academicState, saveSectionRoster } = useApp();
  const [view, setView] = useState<'members' | 'add' | 'import' | 'cohorts'>('members');
  const [scope, setScope] = useState(emptyAcademicSelection);
  const [year, setYear] = useState('');
  const [group, setGroup] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const canonicalId = sectionIdOf(course.id, section);
  const current = findSection(courses, canonicalId)?.section;
  const members = current ? sectionStudents(students, current) : [];
  const overrides = normalizeSectionOverrides(current);
  const memberIds = new Set(members.map(({ id }) => id));
  const excludedIds = new Set(overrides.excludedStudentIds);
  const eligible = students.filter((student) => student.accountStatus === 'active' &&
    !memberIds.has(student.id) && !excludedIds.has(student.id));
  const years = [...new Set([
    ...students.map((student) => Number(student.admissionYear)),
    ...academicState.classGroups.map(({ admissionYear }) => admissionYear),
  ])].filter(Boolean).sort((a, b) => b - a);
  const results = searchStudentsByIdentity(eligible, query).filter((student) => {
    const affiliation = student.majorId && academicPath(academicState, 'majors', student.majorId);
    return (!scope.facultyId || (affiliation && affiliation.faculty?.id === scope.facultyId)) &&
      (!scope.departmentId || (affiliation && affiliation.department?.id === scope.departmentId)) &&
      (!scope.majorId || student.majorId === scope.majorId) &&
      (!year || Number(student.admissionYear) === Number(year)) && (!group || student.classGroupId === group);
  });
  function addSelected() {
    if (!current || selected.some((id) => !eligible.some((candidate) => candidate.id === id))) {
      setError('รายชื่อเปลี่ยนไป กรุณาตรวจสอบนักศึกษาที่เลือกอีกครั้ง');
      return;
    }
    const result = saveSectionRoster(canonicalId, { cohorts: current.cohorts || [], ...overrides,
      includedStudentIds: [...new Set([...overrides.includedStudentIds, ...selected])] });
    if (!result.success) { setError(result.error || 'เพิ่มนักศึกษาไม่สำเร็จ'); return; }
    setError('');
    setSelected([]);
    setView('members');
  }
  const returnToMembers = () => setView('members');
  if (!current) return <Modal isOpen title="จัดการรายชื่อนักศึกษา" onClose={onClose}><p>ไม่พบตอนเรียน</p></Modal>;
  if (view === 'cohorts') return <SectionRosterMaintenance course={course} section={current} onClose={returnToMembers} onSaved={onClose} />;
  if (view === 'import') return <SectionRosterImportDialog course={course} section={current} onClose={returnToMembers} />;

  return <Modal isOpen title="จัดการรายชื่อนักศึกษา" maxWidth="4xl" onClose={onClose} footer={<>
    <button type="button" className={secondary} onClick={onClose}>ปิด</button>
    {view === 'add' && <button type="button" className={primary} disabled={!selected.length} onClick={addSelected}>เพิ่มนักศึกษาที่เลือก</button>}
  </>}>
    <div className="space-y-4">
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
        <h4 className="text-lg font-semibold"><span className="font-mono">{course.courseCode}</span> · {course.courseName}</h4>
        <p className="mt-1 text-sm">ตอนเรียนที่ {current.sectionNo} · ปีการศึกษา {current.academicYear} · {formatSemester(current.semester)}</p>
        <p className="mt-1 text-sm"><span className="font-mono font-semibold">{members.length}</span> คน · {sectionRosterLabel(current)}</p>
      </div>
      <nav aria-label="จัดการรายชื่อตอนเรียน" className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={view === 'members'} className={secondary} onClick={returnToMembers}>รายชื่อนักศึกษาในตอนเรียน</button>
        <button type="button" aria-pressed={view === 'add'} className={secondary} onClick={() => setView('add')}>เพิ่มนักศึกษารายคน</button>
        <button type="button" className={secondary} onClick={() => setView('import')}>นำเข้ารายชื่อ</button>
      </nav>
      {view === 'members' ? <>
        <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
          <table aria-label="รายชื่อนักศึกษาในตอนเรียน" className="w-full min-w-[520px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-100"><tr>{['รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'สาขาวิชา', 'ปีที่เข้าศึกษา', 'กลุ่มเรียน'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
            <tbody>{members.map((student) => <tr key={student.id} className="border-t border-slate-200 [&>td]:p-2">
              <td className="font-mono">{student.studentCode}</td><td>{student.fullName}</td>
              <td className="font-mono">{academicState.majors.find((major) => major.id === student.majorId)?.code || '—'}</td>
              <td>{student.admissionYear || '—'}</td>
              <td className="font-mono">{academicState.classGroups.find((item) => item.id === student.classGroupId)?.code || '—'}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {!members.length && <p className="text-sm text-slate-600">ยังไม่มีนักศึกษาในตอนเรียน</p>}
        <button type="button" className={secondary} onClick={() => setView('cohorts')}>จัดการกลุ่มและข้อยกเว้นเดิม</button>
      </> : <>
        <input aria-label="ค้นหานักศึกษาเพื่อเพิ่ม" placeholder="ค้นหาด้วยรหัสหรือชื่อ" value={query} onChange={(event) => setQuery(event.target.value)} className={periodSelectClass} />
        <AcademicCascade filter value={scope} onChange={(next) => { setScope(next); setGroup(''); }} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">ปีที่เข้าศึกษา<select aria-label="ปีที่เข้าศึกษา" className={periodSelectClass} value={year} onChange={(event) => { setYear(event.target.value); setGroup(''); }}>
            <option value="">ทุกปีที่เข้าศึกษา</option>{years.map((value) => <option key={value}>{value}</option>)}
          </select></label>
          <label className="text-xs font-semibold">กลุ่มเรียน<select aria-label="กลุ่มเรียน" className={periodSelectClass} value={group} disabled={!scope.majorId || !year} onChange={(event) => setGroup(event.target.value)}>
            <option value="">ทุกกลุ่มเรียน</option>{classGroupsForCohort(academicState, scope.majorId, Number(year), true).map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}
          </select></label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">เลือก {selected.length} คน</span>
          <button type="button" className={secondary} disabled={!selected.length} onClick={() => setSelected([])}>ล้างที่เลือก</button>
        </div>
        <fieldset className="max-h-64 space-y-1 overflow-y-auto rounded-xl border p-2">
          <legend className="sr-only">เลือกนักศึกษาที่จะเพิ่ม</legend>
          {results.map((student) => <label key={student.id} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-slate-50">
            <input type="checkbox" checked={selected.includes(student.id)} onChange={(event) =>
              setSelected((ids) => event.target.checked ? [...ids, student.id] : ids.filter((id) => id !== student.id))} />
            <span><span className="font-mono">{student.studentCode}</span> · {student.fullName}</span>
          </label>)}
          {!results.length && <p className="p-2 text-sm text-slate-600">ไม่พบนักศึกษาตามตัวกรอง</p>}
        </fieldset>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      </>}
    </div>
  </Modal>;
}

function SectionRosterMaintenance({ course, section, onClose, onSaved }: RosterProps & { onSaved: () => void }) {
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
    if (result.success) onSaved();
    else setError(result.error || 'บันทึกรายชื่อไม่สำเร็จ');
  }

  return <Modal isOpen title="จัดการกลุ่มและข้อยกเว้นเดิม" maxWidth="4xl" onClose={onClose} footer={<>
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
