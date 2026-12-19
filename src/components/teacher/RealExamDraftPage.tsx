import { useEffect, useRef, useState } from 'react';
import type { Course, Room, Student } from '../../types';
import type { CourseTerm } from '../../types/course';
import { api } from '../../services/realApi';
import { directoryMessage } from '../../services/realDirectory';
import { loadRoster, projectSection, type AssignedSection } from '../../services/realRoster';
import { createEmptyExamWizardState, wizardExamName, type ExamDraftRecord } from '../../services/examWizard';
import { ExamCreationWizardView } from './ExamCreationWizard';

type Draft = ExamDraftRecord & { version: number };
type RoomRow = { id: string; roomCode: string; floorNumber: number; rows: number; columns: number };
const academic = { faculties: [], departments: [], majors: [], classGroups: [], classGroupSequenceCounters: {} };
const button = 'rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700';

async function loadDrafts(signal: AbortSignal) {
  const result: Draft[] = [];
  let afterId: string | null = null;
  do {
    const query = new URLSearchParams({ limit: '200' });
    if (afterId) query.set('afterId', afterId);
    const page = await api<{ items: Draft[]; nextId: string | null }>('/exam-drafts?' + query, undefined, signal);
    result.push(...page.items);
    afterId = page.nextId;
  } while (afterId);
  return result;
}

function restoreDraft(draft: Draft): Draft {
  const defaults = createEmptyExamWizardState();
  const supplied = Object.fromEntries(Object.entries(draft.state).filter(([, value]) => value !== null));
  return { ...draft, state: { ...defaults, ...supplied,
    extensionMode: draft.state.extensionMode ?? (draft.state.questionRequirements?.length ? undefined : defaults.extensionMode),
    questionPolicyEnabled: draft.state.extensionMode ? (draft.state.questionPolicyEnabled ?? false) : undefined,
    policy: {
      common: { ...defaults.policy.common, ...draft.state.policy?.common },
      file: { ...defaults.policy.file, ...draft.state.policy?.file },
      online: { ...defaults.policy.online, ...draft.state.policy?.online },
      offline: { ...defaults.policy.offline, ...draft.state.policy?.offline },
    },
  } };
}

async function loadInputs(signal: AbortSignal) {
  const [sections, inventory] = await Promise.all([
    api<{ items: AssignedSection[] }>('/me/sections', undefined, signal),
    api<{ items: RoomRow[] }>('/rooms', undefined, signal),
  ]);
  const courses = new Map<string, Course>();
  const students = new Map<string, Student>();
  const rooms: Room[] = [];
  for (const item of sections.items) {
    const roster = await loadRoster(item.id, signal);
    for (const row of roster.items) students.set(row.id, {
      id: row.id, studentCode: row.code, fullName: row.fullName, email: '', admissionYear: row.admissionYear,
      programCode: row.majorCode, classGroup: row.classGroupCode, accountStatus: row.status,
      faculty: '', department: '', year: 0, faceReferenceUrl: '',
    });
    const course = courses.get(item.courseId) ?? {
      id: item.courseId, courseCode: item.courseCode, courseName: item.courseName,
      status: item.courseStatus, faculty: '', department: '', sections: [],
    };
    course.sections.push({ ...projectSection(item), cohorts: [], excludedStudentIds: [],
      includedStudentIds: roster.items.map(row => row.id) });
    courses.set(course.id, course);
  }
  for (const row of inventory.items) {
    const { seats } = await api<{ seats: { row: number; col: number; seatCode: string; ready: boolean }[] }>(
      `/rooms/${row.id}/seats`, undefined, signal,
    );
    rooms.push({ id: row.id, floor: row.floorNumber, labName: row.roomCode, rows: row.rows, columns: row.columns,
      status: 'ready', building: '', deskOrientation: 'front', seats: seats.map(seat => ({
        seatNo: seat.seatCode, machineNo: seat.seatCode, ip: '', mac: '',
        status: seat.ready ? 'online' : 'unavailable', disabled: !seat.ready,
      })) });
  }
  return { courses: [...courses.values()], students: [...students.values()], rooms };
}

export function RealExamDraftPage({ csrf, teacherId, period }: { csrf: string; teacherId: string; period: CourseTerm }) {
  const [target, setTarget] = useState<Draft | 'new'>();
  const [drafts, setDrafts] = useState<Draft[]>();
  const [inputs, setInputs] = useState<Awaited<ReturnType<typeof loadInputs>>>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const key = useRef('');

  useEffect(() => {
    const controller = new AbortController();
    loadDrafts(controller.signal).then(setDrafts).catch(failure => {
      if (!controller.signal.aborted) setError(directoryMessage(failure));
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (!target) return;
    const controller = new AbortController();
    loadInputs(controller.signal).then(setInputs).catch(failure => {
      if (!controller.signal.aborted) setError(directoryMessage(failure));
    });
    return () => controller.abort();
  }, [target]);

  async function save(draft: ExamDraftRecord) {
    if (!target) return false;
    try {
      const path = target === 'new' ? '/exam-drafts' : `/exam-drafts/${target.id}`;
      await api(path, { csrf, method: target === 'new' ? 'POST' : 'PUT',
        idempotencyKey: target === 'new' ? key.current : undefined,
        version: target === 'new' ? undefined : target.version, body: { state: draft.state } });
      return true;
    } catch (failure) {
      setError(directoryMessage(failure));
      return false;
    }
  }

  function open(draft: Draft | 'new') {
    setInputs(undefined);
    setError('');
    key.current = crypto.randomUUID();
    setTarget(draft);
  }

  return <div className="space-y-4">
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {target ? inputs ? <ExamCreationWizardView now={new Date()} currentPeriod={period}
      initialDraft={target === 'new' ? undefined : restoreDraft(target)}
      onClose={() => setTarget(undefined)} onSaved={() => { setTarget(undefined); setRevision(value => value + 1); }}
      data={{ ...inputs, currentTeacher: { id: teacherId }, studentDirectory: inputs.students,
        academicState: academic, roomReservations: [], examSessions: [], saveTeacherExamDraft: save,
        showToast: (title, message, type) => { if (type === 'error') setError(message || title); } }} />
      : <><p role="status">กำลังโหลดข้อมูลร่างการสอบ</p><button type="button" className={button} onClick={() => setTarget(undefined)}>กลับ</button></>
      : <><header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <h1 className="text-xl font-bold">จัดการสอบ</h1>
        <button type="button" className={button} onClick={() => open('new')}>สร้างการสอบ</button>
      </header>
      <section className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">ร่างการสอบ</h2>
        {!drafts ? <p role="status">กำลังโหลดร่าง</p> : !drafts.length ? <p className="text-sm text-slate-600">ยังไม่มีร่างการสอบ</p>
          : drafts.map(draft => <article key={draft.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
            <p className="text-sm">{wizardExamName({ examType: draft.state.examType || 'final', examName: draft.state.examName })}</p>
            <button type="button" className={button} onClick={async () => {
              try { open(await api<Draft>(`/exam-drafts/${draft.id}`)); }
              catch (failure) { setError(directoryMessage(failure)); }
            }}>แก้ไขต่อ</button>
          </article>)}
      </section></>}
  </div>;
}
