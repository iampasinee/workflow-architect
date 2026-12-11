import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search, Upload, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { searchStudentsByIdentity, sectionIdOf, studentMatchesSection } from '../../services/courseState';
import { readCsvFile } from '../../services/csvImport';
import { teacherSectionImportLabels, type reviewTeacherSectionImport } from '../../services/sectionRosterImport';
import type { Course, Section, Student } from '../../types';
import { formatAcademicPeriod } from '../../utils/academicPeriod';
import { ImportFilePicker } from '../common/ImportFilePicker';
import { Modal } from '../common/Modal';

const tabs = [
  { id: 'manual', label: 'ค้นหาและเลือกนักศึกษา', icon: UserPlus },
  { id: 'csv', label: 'นำเข้าจากไฟล์ CSV', icon: Upload },
] as const;
const secondary = 'min-h-9 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40';
const primary = 'min-h-9 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40';
const template = '\uFEFFstudent_id\r\n6701011500181\r\n6701011500182\r\n';
const previewPageSize = 50;

export function SectionStudentAdditionDialog({ course, section, onClose, onMove }: {
  course: Course;
  section: Section;
  onClose: () => void;
  onMove: (studentId: string, sourceId: string) => void;
}) {
  const { academicState, studentDirectory, addStudentsToSection, previewTeacherRosterImport, findStudentSectionInCourse } = useApp();
  const sectionId = sectionIdOf(course.id, section);
  const id = useId();
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('manual');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmingManual, setConfirmingManual] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [table, setTable] = useState<string[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const tabButtons = useRef<Array<HTMLButtonElement | null>>([]);
  useEffect(() => {
    if (confirmingManual) confirmButton.current?.focus();
  }, [confirmingManual]);

  const studentsById = useMemo(() => new Map(studentDirectory.map((student) => [student.id, student])), [studentDirectory]);
  const searchResults = query.trim() ? searchStudentsByIdentity(studentDirectory, query) : [];
  const displayed = searchResults.slice(0, 30).map((student) => {
    const member = studentMatchesSection(student, section);
    const active = student.accountStatus === 'active';
    const conflict = !member && active ? findStudentSectionInCourse(student.id, course.id, sectionId) : null;
    return { student, member, active, conflict, selectable: !member && active && !conflict };
  });
  const displayedIds = displayed.filter((row) => row.selectable).map(({ student }) => student.id);
  const selectedSet = new Set(selected);

  // The command rechecks the same preview against the unfiltered canonical catalog.
  const preview = useMemo(() => {
    if (!table) return { rows: [] };
    try { return { rows: previewTeacherRosterImport(sectionId, table) }; }
    catch (cause) { return { rows: [], error: cause instanceof Error ? cause.message : 'ตรวจไฟล์ไม่สำเร็จ' }; }
  }, [table, previewTeacherRosterImport, sectionId]);
  const { rows } = preview;
  const eligible = rows.flatMap((row) => row.status === 'ELIGIBLE' && row.student ? [row.student.id] : []);
  const invalidCount = rows.filter((row) => row.error).length;
  const disabled = busy || course.status !== 'active' || section.status === 'inactive';
  const replaceSelection = (ids: string[]) => { setSelected(ids); setError(''); };

  function showTab(next: (typeof tabs)[number]['id']) {
    setTab(next);
    setError('');
    setConfirmingManual(false);
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const positions: Record<string, number> = { Home: 0, End: tabs.length - 1, ArrowLeft: 1 - index, ArrowRight: 1 - index };
    const target = positions[event.key];
    if (target === undefined || !tabs[target]) return;
    event.preventDefault();
    showTab(tabs[target].id);
    tabButtons.current[target]?.focus();
  }

  async function read(file: File) {
    setBusy(true);
    setError('');
    setTable(null);
    setFileName(file.name);
    setPage(0);
    try {
      if (!file.name.toLowerCase().endsWith('.csv')) throw new Error('กรุณาเลือกไฟล์ CSV');
      setTable(await readCsvFile(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'อ่านไฟล์ไม่สำเร็จ');
    } finally { setBusy(false); }
  }

  function save() {
    if (disabled) return;
    if (tab === 'manual' && selected.length && !confirmingManual) {
      setConfirmingManual(true);
      setError('');
      return;
    }
    const result = tab === 'manual'
      ? addStudentsToSection(sectionId, { source: 'manual', studentIds: selected })
      : table && eligible.length && !invalidCount
        ? addStudentsToSection(sectionId, { source: 'csv', table, studentIds: eligible })
        : null;
    if (result?.success) onClose();
    else if (result) setError(result.error || 'บันทึกรายชื่อไม่สำเร็จ');
  }

  function studentInfo(student: Student) {
    const major = academicState.majors.find(({ id }) => id === student.majorId)?.code || student.programCode;
    const group = academicState.classGroups.find(({ id }) => id === student.classGroupId)?.code;
    return [major, group].filter(Boolean).join(' · ');
  }

  return <Modal isOpen busy={busy} title="เพิ่มนักศึกษาเข้า Section" maxWidth="4xl" onClose={onClose} footer={<>
    {confirmingManual && <button type="button" onClick={() => { setConfirmingManual(false); setError(''); }} className={secondary}>กลับไปเลือก</button>}
    <button type="button" onClick={onClose} disabled={busy} className={secondary}>ยกเลิก</button>
    <button type="button" ref={confirmButton} onClick={save} className={primary}
      disabled={disabled || (tab === 'manual' ? !selected.length : !eligible.length || invalidCount > 0)}>
      {tab === 'csv' ? `ยืนยันนำเข้า ${eligible.length} คน`
        : confirmingManual ? `ยืนยันเพิ่ม ${selected.length} คน` : `เพิ่มนักศึกษา ${selected.length} คน`}
    </button>
  </>}>
    <div className="space-y-4">
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
        <p className="break-words text-sm font-semibold"><span className="font-mono">{course.courseCode}</span> · {course.courseName}</p>
        <p className="mt-1 text-xs text-slate-600">ตอนเรียนที่ {section.sectionNo} · {formatAcademicPeriod(section)}</p>
      </div>
      <div role="tablist" aria-label="วิธีเพิ่มนักศึกษา" className="flex flex-wrap gap-2">
        {tabs.map(({ id: key, label, icon: Icon }, index) => <button key={key} type="button" role="tab"
          id={`${id}-${key}`} aria-selected={tab === key} aria-controls={`${id}-panel-${key}`} tabIndex={tab === key ? 0 : -1}
          ref={(node) => { tabButtons.current[index] = node; }} disabled={busy} onClick={() => showTab(key)}
          onKeyDown={(event) => navigateTabs(event, index)}
          className={`flex min-h-9 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${tab === key ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
          <Icon className="h-4 w-4" />{label}
        </button>)}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <section id={`${id}-panel-manual`} role="tabpanel" aria-labelledby={`${id}-manual`} hidden={tab !== 'manual'}>
        {tab === 'manual' && <div className="space-y-3">
          {confirmingManual ? <p className="rounded-xl bg-slate-50 p-3 text-sm">ยืนยันเพิ่มนักศึกษา {selected.length} คนเข้าสู่ตอนเรียนนี้</p> : <>
            <label className="relative block">
              <span className="sr-only">ค้นหารหัสนักศึกษา ชื่อ หรืออีเมล</span>
              <Search className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
              <input data-initial-focus type="search" value={query} onChange={(event) => { setQuery(event.target.value); setError(''); }}
                placeholder="ค้นหารหัสนักศึกษา ชื่อ หรืออีเมล" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm focus:outline-blue-600" />
            </label>
            {displayed.length ? <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">แสดง {displayed.length} จาก {searchResults.length} รายชื่อที่พบ</p>
                <button type="button" className={secondary} disabled={!displayedIds.some((id) => !selectedSet.has(id))}
                  onClick={() => replaceSelection([...new Set([...selected, ...displayedIds])])}>เลือกทั้งหมดที่แสดง</button>
              </div>
              <ul aria-label="ผลค้นหานักศึกษา" className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                {displayed.map(({ student, member, active, conflict, selectable }) => <li key={student.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <label className="flex min-w-0 flex-1 items-center gap-3">
                    <input type="checkbox" aria-label={`เลือก ${student.studentCode} ${student.fullName}`} disabled={!selectable}
                      checked={selectedSet.has(student.id)} onChange={(event) => replaceSelection(event.target.checked ? [...selected, student.id] : selected.filter((id) => id !== student.id))} />
                    <span className="min-w-0 text-xs">
                      <span className="font-mono font-semibold">{student.studentCode}</span> · {student.fullName}
                      {studentInfo(student) && <span className="block text-slate-600">{studentInfo(student)}</span>}
                    </span>
                  </label>
                  {member && <span className="text-xs text-slate-600">อยู่ในตอนเรียนแล้ว</span>}
                  {!member && !active && <span className="text-xs text-amber-800">นักศึกษาไม่ได้เปิดใช้งาน</span>}
                  {conflict && <div className="flex flex-wrap items-center gap-2 text-xs text-amber-800">
                    <span>อยู่ในตอนเรียนที่ {conflict.sectionNo}</span>
                    {conflict.manageable && <button type="button" className={secondary} onClick={() => onMove(student.id, conflict.sectionId)}>ย้ายมาตอนเรียนนี้</button>}
                  </div>}
                  {selectable && section.excludedStudentIds?.includes(student.id) && <span className="text-xs text-amber-800">เพิ่มกลับเข้าตอนเรียน</span>}
                </li>)}
              </ul>
            </> : <p className="text-xs text-slate-600">{query.trim() ? 'ไม่พบนักศึกษาในระบบ' : 'ค้นหานักศึกษาที่มีข้อมูลในระบบ'}</p>}
          </>}
          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p aria-live="polite" className="text-sm font-semibold">เลือกแล้ว {selected.length} คน</p>
              {!confirmingManual && selected.length > 0 && <button type="button" onClick={() => replaceSelection([])} className={secondary}>ล้างรายการที่เลือก</button>}
            </div>
            {selected.length > 0 && <ul className="max-h-36 space-y-1 overflow-y-auto" aria-label="นักศึกษาที่เลือก">
              {selected.map((studentId) => {
                const student = studentsById.get(studentId);
                return <li key={studentId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5 text-xs">
                  <span><span className="font-mono font-semibold">{student?.studentCode || studentId}</span> · {student?.fullName || 'ไม่พบนักศึกษา'}</span>
                  {!confirmingManual && <button type="button" aria-label={`เอา ${student?.studentCode || studentId} ออกจากรายการ`}
                    onClick={() => replaceSelection(selected.filter((id) => id !== studentId))} className="rounded px-2 py-1 font-semibold text-blue-700 hover:bg-blue-50">เอาออก</button>}
                </li>;
              })}
            </ul>}
          </div>
        </div>}
      </section>
      <section id={`${id}-panel-csv`} role="tabpanel" aria-labelledby={`${id}-csv`} hidden={tab !== 'csv'} className="space-y-3">
        {tab === 'csv' && <>
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-600">ใช้ CSV แบบ UTF-8 ขนาดสูงสุด 10 MB โดยมีหัวคอลัมน์ <span className="font-mono">student_id</span></p>
            <a download="section-students-template.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(template)}
              className="inline-block text-sm font-semibold text-blue-700 underline">ดาวน์โหลดตัวอย่าง CSV</a>
            <ImportFilePicker label="เลือกไฟล์ CSV" accept=".csv" fileName={fileName} busy={busy} onChoose={(file) => { void read(file); }} />
          </div>
          {busy && <p role="status" className="text-sm">กำลังอ่านไฟล์…</p>}
          {preview.error && <p role="alert" className="text-sm text-red-700">{preview.error}</p>}
          {rows.length > 0 && <SectionCsvPreview rows={rows} section={section} eligibleCount={eligible.length}
            invalidCount={invalidCount} page={page} setPage={setPage} />}
        </>}
      </section>
    </div>
  </Modal>;
}

function SectionCsvPreview({ rows, section, eligibleCount, invalidCount, page, setPage }: {
  rows: ReturnType<typeof reviewTeacherSectionImport>;
  section: Section;
  eligibleCount: number;
  invalidCount: number;
  page: number;
  setPage: (page: number) => void;
}) {
  const pages = Math.ceil(rows.length / previewPageSize);
  const summary = [
    ['แถวทั้งหมด', rows.length], ['พร้อมเพิ่ม', eligibleCount],
    ['สมาชิกเดิม', rows.filter((row) => row.status === 'EXISTING_MEMBERSHIP').length],
    ['แถวซ้ำ', rows.filter((row) => row.status === 'DUPLICATE_IN_FILE').length], ['ผิดพลาดหรือขัดแย้ง', invalidCount],
  ] as const;
  return <>
    <dl aria-label="สรุปผลตรวจ CSV" className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
      {summary.map(([label, count]) => <div key={label} className="rounded-lg bg-slate-50 p-2">
        <dt className="text-slate-600">{label}</dt><dd className="mt-1 font-mono text-base font-semibold">{count}</dd>
      </div>)}
    </dl>
    {invalidCount > 0 && <p role="alert" className="text-xs text-red-700">แก้แถวที่ผิดพลาดหรือขัดแย้งแล้วเลือกไฟล์ใหม่ ระบบจะบันทึกได้เมื่อทั้งชุดผ่านการตรวจ</p>}
    <div className="max-h-60 overflow-auto rounded-xl border border-slate-200">
      <table aria-label="ตัวอย่างนำเข้า CSV" className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-slate-100"><tr><th scope="col" className="p-2">แถว</th><th scope="col" className="p-2">รหัสนักศึกษา</th><th scope="col" className="p-2">ผลตรวจ</th></tr></thead>
        <tbody>{rows.slice(page * previewPageSize, (page + 1) * previewPageSize).map((row) => <tr key={row.line} className="border-t border-slate-200 [&>td]:p-2">
          <td className="font-mono">{row.line}</td>
          <td className="break-all"><span className="font-mono">{row.studentCode || '—'}</span>{row.student && <p className="break-words">{row.student.fullName}</p>}</td>
          <td className={row.error ? 'text-red-700' : 'text-slate-700'}><span>{teacherSectionImportLabels[row.status]}</span>
            {row.error && <p>{row.error}</p>}
            {row.status === 'ELIGIBLE' && section.excludedStudentIds?.includes(row.student.id) && <p>เพิ่มกลับเข้าตอนเรียน</p>}
          </td>
        </tr>)}</tbody>
      </table>
    </div>
    {pages > 1 && <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <button type="button" className={secondary} disabled={page === 0} onClick={() => setPage(page - 1)}>ก่อนหน้า</button>
      <span>หน้า {page + 1} / {pages}</span>
      <button type="button" className={secondary} disabled={page === pages - 1} onClick={() => setPage(page + 1)}>ถัดไป</button>
    </div>}
  </>;
}
