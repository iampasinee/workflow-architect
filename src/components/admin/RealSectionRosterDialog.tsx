import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Course, Section, SectionCohort } from '../../types';
import type { AcademicState } from '../../types/academic';
import { sectionRosterLabel } from '../../services/courseState';
import { api } from '../../services/realApi';
import { directoryMessage } from '../../services/realDirectory';
import { loadRoster, projectSection, rosterPath, type Roster, type RosterMember, type SectionRow } from '../../services/realRoster';
import { formatAcademicPeriod } from '../../utils/academicPeriod';
import { getAdmissionCode } from '../../utils/academicYear';
import { periodSelectClass } from '../common/AcademicPeriodFields';
import { Modal } from '../common/Modal';
import { operationalStatusLabels, studentRegistrationLabel, StudentStatusFilterField } from '../common/StudentRosterStatus';
import { SectionCohortFieldsView } from './SectionRosterDialog';

const secondary = 'rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40';
const primary = 'rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';

type Props = {
  course: Course;
  section: Section;
  csrf: string;
  onClose: () => void;
  onChanged: () => void;
  academicState?: AcademicState;
  currentYear?: number;
  destinations?: SectionRow[];
  importer?: (section: SectionRow, changed: () => void, close: () => void) => ReactNode;
};

export function RealSectionRosterDialog({ course, section, csrf, onClose, onChanged, academicState,
  currentYear, destinations = [], importer }: Props) {
  const id = section.id!;
  const [roster, setRoster] = useState<Roster>();
  const [view, setView] = useState<'members' | 'add' | 'cohorts' | 'import'>('members');
  const [cohorts, setCohorts] = useState<SectionCohort[]>([]);
  const [clearedExceptions, setClearedExceptions] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [lookup, setLookup] = useState('');
  const [candidates, setCandidates] = useState<RosterMember[]>();
  const [selected, setSelected] = useState<string[]>([]);
  const [memberQuery, setMemberQuery] = useState('');
  const [memberStatus, setMemberStatus] = useState('');
  const [registration, setRegistration] = useState('');
  const [confirm, setConfirm] = useState<{ member: RosterMember; action: 'exclude' | 'move' }>();
  const [destination, setDestination] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const writable = roster?.section.status === 'active' && course.status === 'active';
  const normalized = memberQuery.trim().toLocaleLowerCase();
  const displayedMembers = roster?.items.filter(item =>
    `${item.code} ${item.fullName}`.toLocaleLowerCase().includes(normalized)
    && (!memberStatus || item.status === memberStatus)
    && (!registration || (item.registration === 'activated') === (registration === 'yes')),
  ) ?? [];

  useEffect(() => {
    const controller = new AbortController();
    loadRoster(id, controller.signal).then(setRoster).catch(failure => {
      if (!controller.signal.aborted) setError(directoryMessage(failure));
    });
    return () => controller.abort();
  }, [id, revision]);

  useEffect(() => {
    if (view !== 'add' || !lookup) return;
    const controller = new AbortController();
    api<{ items: RosterMember[] }>(rosterPath(id) + '/candidates?' + new URLSearchParams({ q: lookup }), undefined, controller.signal)
      .then(({ items }) => setCandidates(items))
      .catch(failure => { if (!controller.signal.aborted) setError(directoryMessage(failure)); });
    return () => controller.abort();
  }, [id, lookup, view, revision]);

  function changeView(next: typeof view) {
    setError('');
    setConfirm(undefined);
    setView(next);
  }

  function refresh() {
    setRevision(value => value + 1);
    onChanged();
  }

  async function write(path: string, body: object, method: 'POST' | 'PUT' = 'POST') {
    if (inFlight.current || !roster) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await api(rosterPath(id) + path, { body, method, csrf, version: roster.section.version });
      setRoster(await loadRoster(id));
      setSelected([]);
      changeView('members');
      onChanged();
    } catch (failure) {
      setError(directoryMessage(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setError('');
    setCandidates(undefined);
    setSelected([]);
    if (lookup === query.trim()) setRevision(value => value + 1);
    setLookup(query.trim());
  }

  if (view === 'import' && roster && importer) return importer(roster.section, refresh, () => changeView('members'));
  const current = roster ? projectSection(roster.section) : section;
  return <Modal isOpen title={confirm?.action === 'move' ? 'ยืนยันการย้ายตอนเรียน'
    : confirm ? 'ยืนยันการนำออกจากตอนเรียน' : 'จัดการรายชื่อนักศึกษา'} maxWidth="4xl" busy={busy}
    onClose={confirm ? () => changeView('members') : onClose} footer={<>
      <button type="button" className={secondary} disabled={busy} onClick={confirm ? () => changeView('members') : onClose}>{confirm ? 'ยกเลิก' : 'ปิด'}</button>
      {confirm?.action === 'exclude' && <button type="button" className={primary} disabled={busy} onClick={() =>
        void write('/batch', { action: 'exclude', studentIds: [confirm.member.id] })}>นำออกจากตอนเรียน</button>}
      {confirm?.action === 'move' && <button type="button" className={primary} disabled={busy || !destination} onClick={() => {
        const target = destinations.find(item => item.id === destination);
        if (target) void write('/moves', { studentId: confirm.member.id, destinationSectionId: target.id, destinationVersion: target.version });
      }}>ยืนยันการย้าย</button>}
      {!confirm && view === 'add' && <button type="button" className={primary} disabled={busy || !selected.length} onClick={() =>
        void write('/batch', { action: 'include', studentIds: selected })}>เพิ่มนักศึกษาที่เลือก</button>}
      {!confirm && view === 'cohorts' && <button type="button" className={primary} disabled={busy} onClick={() =>
        void write('/configuration', { cohorts,
          includedStudentIds: current.includedStudentIds?.filter(student => !clearedExceptions.includes(student)) ?? [],
          excludedStudentIds: current.excludedStudentIds?.filter(student => !clearedExceptions.includes(student)) ?? [],
        }, 'PUT')}>บันทึกกลุ่มเรียน</button>}
    </>}>
    <div className="space-y-4">
      <header className="rounded-xl border border-blue-100 bg-blue-50 p-4">
        <h4 className="text-lg font-semibold"><span className="font-mono">{course.courseCode}</span> · {course.courseName}</h4>
        <p className="mt-1 text-sm">ตอนเรียนที่ {current.sectionNo} · {formatAcademicPeriod(current)}</p>
        {roster && <p className="mt-1 text-sm"><span className="font-mono font-semibold">{roster.items.length}</span> คน · {sectionRosterLabel(current)}</p>}
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}{' '}
        <button type="button" className="underline" disabled={busy} onClick={() => { changeView('members'); refresh(); }}>โหลดรายชื่อล่าสุด</button>
      </p>}
      {!roster && !error && <p role="status" className="text-sm">กำลังโหลดรายชื่อ</p>}
      {confirm ? <div className="space-y-3 text-sm">
        <p><span className="font-mono">{confirm.member.code}</span> · {confirm.member.fullName}</p>
        {confirm.action === 'move' && <label>ตอนเรียนปลายทาง
          <select className={periodSelectClass} value={destination} onChange={event => setDestination(event.target.value)}>
            <option value="">เลือกตอนเรียนปลายทาง</option>
            {destinations.map(item => <option value={item.id} key={item.id}>ตอนเรียนที่ {item.sectionNumber}</option>)}
          </select>
        </label>}
      </div> : roster && <>
        <nav aria-label="จัดการรายชื่อตอนเรียน" className="flex flex-wrap gap-2">
          <button type="button" className={secondary} aria-pressed={view === 'members'} onClick={() => changeView('members')}>รายชื่อนักศึกษาในตอนเรียน</button>
          <button type="button" className={secondary} disabled={!writable} aria-pressed={view === 'add'} onClick={() => changeView('add')}>เพิ่มนักศึกษารายคน</button>
          {importer && <button type="button" className={secondary} disabled={!writable} onClick={() => changeView('import')}>นำเข้ารายชื่อ</button>}
          {academicState && <button type="button" className={secondary} disabled={!writable} aria-pressed={view === 'cohorts'} onClick={() => {
            setCohorts(current.cohorts ?? []);
            setClearedExceptions([]);
            changeView('cohorts');
          }}>จัดการกลุ่มและข้อยกเว้นเดิม</button>}
        </nav>
        {view === 'cohorts' && academicState && currentYear && <>
          <SectionCohortFieldsView course={course} value={cohorts} onChange={setCohorts} academicState={academicState} currentYear={currentYear} />
          {roster.exceptions.length > 0 && <fieldset className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
            <legend className="text-sm font-semibold">รายชื่อที่เพิ่มหรือยกเว้นรายบุคคล</legend>
            {roster.exceptions.map(item => <label key={item.id} className="flex flex-wrap items-center gap-2 text-xs">
              <input type="checkbox" checked={clearedExceptions.includes(item.id)} onChange={event =>
                setClearedExceptions(previous => event.target.checked ? [...previous, item.id] : previous.filter(value => value !== item.id))} />
              {item.effect === 'include' ? 'เลิกเพิ่มรายบุคคล' : 'เลิกยกเว้น'} · <span className="font-mono">{item.code}</span> {item.fullName}
            </label>)}
          </fieldset>}
        </>}
        {view === 'add' && <form className="flex flex-wrap items-end gap-2" onSubmit={search}>
          <label className="min-w-48 flex-1 text-xs font-semibold">ค้นหานักศึกษาเพื่อเพิ่ม
            <input className={periodSelectClass} maxLength={150} value={query} placeholder="ค้นหาด้วยรหัสหรือชื่อ" onChange={event => setQuery(event.target.value)} />
          </label>
          <button type="submit" className={secondary} disabled={!query.trim() || busy}>ค้นหา</button>
        </form>}
        {view === 'members' && <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
          <label className="text-xs font-semibold">ค้นหาในรายชื่อตอนเรียน
            <input type="search" className={periodSelectClass} value={memberQuery} onChange={event => setMemberQuery(event.target.value)} />
          </label>
          <StudentStatusFilterField field="status" label="สถานะ" value={memberStatus} onChange={setMemberStatus} selectClass={periodSelectClass} />
          <StudentStatusFilterField field="registration" label="การลงทะเบียน" value={registration}
            onChange={setRegistration} selectClass={periodSelectClass} />
        </div>}
        {(view === 'members' || (view === 'add' && candidates)) && <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-100"><tr>{['รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'สาขาวิชา', 'ปีที่เข้าศึกษา', 'กลุ่มเรียน', 'สถานะ',
              ...(view === 'members' ? ['การลงทะเบียน', 'การลงทะเบียนใบหน้า'] : []), 'การจัดการ']
              .map(label => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
            <tbody>{(view === 'members' ? displayedMembers : candidates ?? []).map(item => <tr key={item.id} className="border-t border-slate-200 [&>td]:p-2">
              <td className="font-mono">{item.code}</td><td>{item.fullName}</td>
              <td className="font-mono">{item.majorCode ?? '—'}</td><td>{getAdmissionCode(item.admissionYear)}</td>
              <td className="font-mono">{item.classGroupCode ?? '—'}</td>
              <td>{operationalStatusLabels[item.status]}</td>
              {view === 'members' && <><td>{studentRegistrationLabel(item.registration === 'activated')}</td><td>ยังไม่เปิดใช้</td></>}
              <td>{view === 'add' ? item.eligibility === 'eligible' ? <input type="checkbox" aria-label={`เลือก ${item.code}`}
                checked={selected.includes(item.id)} onChange={event => setSelected(previous => event.target.checked
                  ? [...previous, item.id] : previous.filter(value => value !== item.id))} />
                : item.eligibility === 'existing' ? 'อยู่ในตอนเรียนแล้ว' : item.eligibility === 'excluded' ? 'อยู่ในรายการยกเว้น' : 'อยู่ในตอนเรียนอื่น'
                : writable && <div className="flex flex-wrap gap-2">
                  {item.status === 'active' && destinations.length > 0 && <button type="button" className={secondary} onClick={() => {
                    setDestination('');
                    setConfirm({ member: item, action: 'move' });
                  }}>ย้ายตอนเรียน</button>}
                  <button type="button" className={secondary} onClick={() => setConfirm({ member: item, action: 'exclude' })}>นำออก</button>
                </div>}
              </td>
            </tr>)}</tbody>
          </table>
          {(view === 'members' ? !displayedMembers.length : !candidates?.length) && <p className="p-3 text-sm text-slate-600">
            {view === 'members' && !roster.items.length ? 'ยังไม่มีนักศึกษาในตอนเรียน' : 'ไม่พบนักศึกษาที่ตรงกับคำค้นหา'}
          </p>}
        </div>}
      </>}
    </div>
  </Modal>;
}
