import { useEffect, useRef, useState } from 'react';
import { api, AuthError } from '../../services/realApi';
import { directoryMessage, listAll, projectStudent, type StudentRow } from '../../services/realDirectory';
import type { AcademicInput, AcademicResult, AcademicState, AcademicStatus, AcademicTier } from '../../types/academic';
import type { CourseTerm } from '../../types/course';
import type {
  AcademicStructureTransactionResult, AcademicStructureWizardDraft,
} from '../../services/academicStructureWizard';
import { FacultiesAndGroupsView } from './FacultiesAndGroupsPage';

interface AcademicItem {
  id: string;
  code: string;
  name?: string;
  status: AcademicStatus;
  version: number;
}

type ChildItem = AcademicItem & { parentId: string };
type GroupItem = AcademicItem & { majorId: string; admissionYear: number; sequence: number };
type CounterItem = Pick<GroupItem, 'majorId' | 'admissionYear'> & { lastSequence: number };
interface Catalog {
  state: AcademicState;
  versions: Map<string, number>;
  currentAcademicYear: number;
  currentPeriod: CourseTerm;
}

function academicPath(tier: AcademicTier) {
  return '/academic/' + (tier === 'classGroups' ? 'class-groups' : tier);
}

function project({ id, code, name, status }: AcademicItem) {
  return { id, code, name: name ?? '', status, updatedAt: '' };
}

export async function loadCatalog(signal?: AbortSignal): Promise<Catalog> {
  const [faculties, departments, majors, groups, counters, settings] = await Promise.all([
    listAll<AcademicItem>(academicPath('faculties'), signal),
    listAll<ChildItem>(academicPath('departments'), signal),
    listAll<ChildItem>(academicPath('majors'), signal),
    listAll<GroupItem>(academicPath('classGroups'), signal),
    api<{ items: CounterItem[] }>('/academic-settings/class-group-counters', undefined, signal),
    api<{ currentAcademicYear: number; term: '1' | '2' | 'summer' }>('/academic-settings', undefined, signal),
  ]);
  const sorted = (records: AcademicItem[]) => records.sort((a, b) => a.code.localeCompare(b.code));
  return {
    currentAcademicYear: settings.currentAcademicYear,
    currentPeriod: { academicYear: settings.currentAcademicYear,
      semester: settings.term === 'summer' ? 'summer' : settings.term === '1' ? 1 : 2 },
    versions: new Map([...faculties, ...departments, ...majors, ...groups].map(item => [item.id, item.version])),
    state: {
      faculties: sorted(faculties).map(project),
      departments: departments.sort((a, b) => a.code.localeCompare(b.code))
        .map(item => ({ ...project(item), facultyId: item.parentId })),
      majors: majors.sort((a, b) => a.code.localeCompare(b.code))
        .map(item => ({ ...project(item), departmentId: item.parentId })),
      classGroups: groups.sort((a, b) => a.admissionYear - b.admissionYear || a.sequence - b.sequence)
        .map(({ majorId, admissionYear, sequence, ...item }) => ({ ...project(item), majorId, admissionYear, sequence })),
      classGroupSequenceCounters: Object.fromEntries(counters.items.map(
        ({ majorId, admissionYear, lastSequence }) => [`${majorId}:${admissionYear}`, lastSequence],
      )),
    },
  };
}

function mutationError(error: unknown) {
  if (error instanceof AuthError) {
    switch (error.code) {
      case 'ACADEMIC_DUPLICATE': return 'มีชื่อหรือรหัสนี้ในระบบแล้ว';
      case 'ACADEMIC_REFERENCED': return 'รายการนี้ยังมีข้อมูลอ้างอิงอยู่ กรุณาปิดใช้งานแทน';
      case 'INVALID_ACADEMIC_PARENT':
      case 'INACTIVE_ACADEMIC_PARENT': return 'กรุณาเลือกรายการที่เปิดใช้งานและอยู่ในโครงสร้างเดียวกัน';
      case 'INVALID_ADMISSION_YEAR': return 'กรุณาเลือกปีที่เข้าศึกษาที่ถูกต้อง';
      case 'STALE_VERSION':
      case 'ACADEMIC_RECORD_NOT_FOUND': return 'รายการเปลี่ยนแปลงแล้ว กรุณาโหลดหน้าใหม่ก่อนดำเนินการ';
      case 'AUTH_REQUIRED': return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง';
      case 'STUDENT_COHORT_MISMATCH':
      case 'SECTION_MEMBERSHIP_CONFLICT':
      case 'GROUP_REASSIGNMENT_REQUIRED': return directoryMessage(error);
    }
  }
  return 'ระบบยังยืนยันผลการบันทึกไม่ได้ กรุณาลองอีกครั้ง';
}

export function RealAcademicPage({ csrf, accountManagementAvailable }: {
  csrf: string; accountManagementAvailable?: boolean;
}) {
  const [catalog, setCatalog] = useState<Catalog>();
  const [students, setStudents] = useState<ReturnType<typeof projectStudent>[]>([]);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const pendingKeys = useRef(new Map<string, string>());

  async function refresh(signal?: AbortSignal) {
    const [next, rows] = await Promise.all([
      loadCatalog(signal),
      accountManagementAvailable ? listAll<StudentRow>('/students', signal) : [],
    ]);
    if (signal?.aborted) return;
    setCatalog(next);
    setStudents(rows.map(projectStudent));
  }

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [reload, accountManagementAvailable]);

  async function commit<T>(action: () => Promise<T>): Promise<(AcademicResult & { value?: T })> {
    if (inFlight.current) return { success: false, error: 'กำลังบันทึกข้อมูล' };
    inFlight.current = true;
    setBusy(true);
    try {
      const value = await action();
      await refresh().catch(() => setFailed(true));
      return { success: true, value };
    } catch (error) {
      return { success: false, error: mutationError(error) };
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function sendIdempotent<T>(path: string, body: object, method: 'POST' | 'PUT' = 'POST') {
    const command = JSON.stringify([method, path, body]);
    const key = pendingKeys.current.get(command) ?? crypto.randomUUID();
    pendingKeys.current.set(command, key);
    try {
      const result = await api<T>(path, { method, body, csrf, idempotencyKey: key });
      pendingKeys.current.delete(command);
      return result;
    } catch (error) {
      if (error instanceof AuthError && error.status < 500) pendingKeys.current.delete(command);
      throw error;
    }
  }

  if (failed) return <div role="alert" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
    <p>โหลดข้อมูลโครงสร้างการศึกษาล่าสุดไม่ได้</p>
    <button className="mt-3 rounded-xl border px-4 py-2 text-blue-700" type="button"
      onClick={() => { setCatalog(undefined); setFailed(false); setReload(value => value + 1); }}>
      โหลดข้อมูลอีกครั้ง
    </button>
  </div>;
  if (!catalog) return <p role="status" className="text-sm text-slate-600">กำลังโหลดโครงสร้างการศึกษา</p>;

  function save(tier: AcademicTier, input: AcademicInput, id?: string) {
    const body = {
      status: input.status, name: input.name || undefined,
      code: tier === 'classGroups' ? undefined : input.code,
      parentId: tier === 'departments' ? input.facultyId : tier === 'majors' ? input.departmentId : undefined,
      majorId: tier === 'classGroups' ? input.majorId : undefined,
      admissionYear: tier === 'classGroups' ? input.admissionYear : undefined,
    };
    return commit(() => id
      ? api(academicPath(tier) + '/' + id, { method: 'PUT', body, csrf, version: catalog!.versions.get(id) })
      : sendIdempotent(academicPath(tier), body));
  }

  return <FacultiesAndGroupsView academicState={catalog.state} currentAcademicYear={catalog.currentAcademicYear}
    busy={busy} students={students} courses={[]} saveAcademicRecord={save}
    assignStudentsToClassGroup={accountManagementAvailable ? (id, studentIds, allowReassign) =>
      commit(() => sendIdempotent('/academic/class-groups/' + id + '/members', { studentIds, allowReassign }, 'PUT')) : undefined}
    deleteAcademicRecord={(tier, id) => commit(() =>
      api(academicPath(tier) + '/' + id, { method: 'DELETE', csrf, version: catalog.versions.get(id) }))}
    setAcademicStatus={(tier, id, status) => {
      const record = catalog.state[tier].find(item => item.id === id);
      if (!record) return { success: false, error: 'ไม่พบรายการที่ต้องการเปลี่ยนสถานะ' };
      return save(tier, {
        ...record, status, facultyId: 'facultyId' in record ? record.facultyId : '',
        departmentId: 'departmentId' in record ? record.departmentId : '',
      }, id);
    }}
    saveAcademicStructure={async (draft: AcademicStructureWizardDraft) => {
      const choice = (value: AcademicStructureWizardDraft['faculty']) =>
        ({ ...value, existingId: value.existingId || undefined });
      const result = await commit(() => sendIdempotent<AcademicStructureTransactionResult>('/academic-structures', {
        ...draft, faculty: choice(draft.faculty), department: choice(draft.department), major: choice(draft.major),
      }));
      return { success: result.success, error: result.error, ...(result.value ?? { groupCodes: [] }) };
    }} />;
}
