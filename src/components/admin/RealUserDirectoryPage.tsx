import { useEffect, useRef, useState } from 'react';
import type { AccountStatus } from '../../types';
import type { UserManagementView } from '../../utils/adminRoutes';
import { api } from '../../services/realApi';
import { directoryMessage, listAll, withDirectoryError } from '../../services/realDirectory';
import { AccountAccessDialog, type AccessTarget } from './AccountAccessDialog';
import { loadCatalog } from './RealAcademicPage';
import { studentPayload } from './RealStudentPage';
import { StudentEditorView } from './StudentManagement';
import { GeneralUserRoleView, type RealUserManagement, type UnifiedUser } from './UserRoleManager';

interface Entry {
  id: string; code: string; fullName: string; email: string; version: number;
  accountId: string | null;
  accountStatus?: UnifiedUser['lifecycleStatus'];
  status: AccountStatus | 'provisioned' | 'archived';
  facultyId?: string | null; departmentId?: string | null; yearLevel?: number;
  bootstrap?: boolean;
}

const endpoints = { student: '/students', teacher: '/teachers', admin: '/admins' } as const;

export function RealUserDirectoryPage({ view, csrf, currentAdminCode, canProvision }: {
  view: Exclude<UserManagementView, 'students'>; csrf: string; currentAdminCode: string; canProvision: boolean;
}) {
  const [result, setResult] = useState<{ records: UnifiedUser[]; catalog: Awaited<ReturnType<typeof loadCatalog>> }>();
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [target, setTarget] = useState<AccessTarget>();
  const requestKeys = useRef(new Map<string, string>());
  const refresh = () => setReload(value => value + 1);

  function project(row: Entry, role: UnifiedUser['role'], catalog: Awaited<ReturnType<typeof loadCatalog>>): UnifiedUser {
    return {
      id: row.id, code: row.code, name: row.fullName, email: row.email, role, version: row.version,
      accountId: row.accountId, bootstrap: row.bootstrap, lifecycleStatus: role === 'admin'
        ? row.status === 'graduated_inactive' ? 'archived' : row.status
        : row.accountStatus,
      status: row.status === 'archived' ? 'graduated_inactive' : row.status === 'provisioned' ? 'active' : row.status,
      facultyId: row.facultyId ?? undefined,
      faculty: catalog.state.faculties.find(record => record.id === row.facultyId)?.name ?? '—',
      departmentId: row.departmentId ?? undefined,
      department: catalog.state.departments.find(record => record.id === row.departmentId)?.name ?? '—',
      year: row.yearLevel, assignedCourses: [],
    };
  }

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    setError('');
    const roles: UnifiedUser['role'][] = view === 'overview' ? ['student', 'teacher', 'admin'] : [view === 'teachers' ? 'teacher' : 'admin'];
    Promise.all([
      loadCatalog(signal),
      Promise.all(roles.map(async role => ({ role, items: await listAll<Entry>(endpoints[role], signal) }))),
    ]).then(([catalog, groups]) => {
      if (!signal.aborted) setResult({ catalog, records: groups.flatMap(({ role, items }) => items.map(row => project(row, role, catalog))) });
    }).catch(failure => { if (!signal.aborted) setError(directoryMessage(failure)); });
    return () => controller.abort();
  }, [view, reload]);

  async function create(path: string, body: object) {
    const fingerprint = path + JSON.stringify(body);
    const key = requestKeys.current.get(fingerprint) ?? crypto.randomUUID();
    requestKeys.current.set(fingerprint, key);
    await api(path, { csrf, idempotencyKey: key, body });
    requestKeys.current.delete(fingerprint);
    refresh();
  }

  if (!result || error) return error
    ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error} <button onClick={refresh} className="underline">ลองอีกครั้ง</button></p>
    : <p role="status">กำลังโหลดรายชื่อผู้ใช้งาน</p>;

  const real: RealUserManagement = {
    records: result.records,
    academicState: result.catalog.state,
    currentAdminCode,
    canProvision,
    save: (role, draft, user) => withDirectoryError(async () => {
      const body = {
        code: draft.code.trim(), fullName: draft.name.trim(), email: draft.email.trim(),
        ...(role === 'teacher' ? { facultyId: draft.facultyId || undefined, departmentId: draft.departmentId || undefined } : {}),
      };
      if (user) {
        await api(endpoints[role] + '/' + user.id, { csrf, method: 'PUT', version: user.version, body });
        refresh();
      } else await create(endpoints[role], body);
    }),
    detail: user => withDirectoryError(async () =>
      user.role === 'admin' ? user : project(await api<Entry>(endpoints[user.role] + '/' + user.id), user.role, result.catalog)),
    remove: user => withDirectoryError(async () => {
      await api(endpoints[user.role] + '/' + user.id, { csrf, method: 'DELETE', version: user.version });
      refresh();
    }),
    changeStatus: (user, status, reason) => withDirectoryError(async () => {
      await api(endpoints[user.role] + '/' + user.id + '/status', {
        csrf, method: 'PUT', version: user.version, body: { status, reason },
      });
      refresh();
    }),
    account: user => setTarget({ id: user.id, role: user.role, fullName: user.name, accountId: user.accountId }),
    studentEditor: (close, done) => <StudentEditorView
      onCancel={close} onSuccess={done} secondaryLabel="ย้อนกลับ" real students={[]}
      academicState={result.catalog.state} currentAcademicYear={result.catalog.currentAcademicYear}
      save={draft => withDirectoryError(async () => { await create('/students', studentPayload(draft)); return true; })} />,
  };
  return <>
    <GeneralUserRoleView view={view} real={real} />
    {target && <AccountAccessDialog target={target} csrf={csrf} close={() => setTarget(undefined)} onChange={refresh} />}
  </>;
}
