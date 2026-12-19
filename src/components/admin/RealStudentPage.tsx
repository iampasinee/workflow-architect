import { useEffect, useMemo, useState } from 'react';
import type { Student } from '../../types';
import { api } from '../../services/realApi';
import { directoryMessage, projectStudent, withDirectoryError, type StudentRow } from '../../services/realDirectory';
import { AccountAccessDialog, type AccessTarget } from './AccountAccessDialog';
import { loadCatalog } from './RealAcademicPage';
import { StudentImportView, type ImportPreviewRow, type StudentImportSource } from './StudentImportDialog';
import { StudentManagementView, type RealStudentSource } from './StudentManagement';

export function studentPayload(draft: Omit<Student, 'id'>) {
  return {
    code: draft.studentCode, fullName: draft.fullName, email: draft.email,
    majorId: draft.majorId, admissionYear: draft.admissionYear, classGroupId: draft.classGroupId,
    status: draft.accountStatus,
  };
}

export function RealStudentPage({ csrf, canProvision }: { csrf: string; canProvision: boolean }) {
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>>>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [target, setTarget] = useState<AccessTarget>();
  const [importCount, setImportCount] = useState<number>();
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadCatalog(controller.signal).then(setCatalog).catch(failure => {
      if (!controller.signal.aborted) setError(directoryMessage(failure));
    });
    return () => controller.abort();
  }, [reload]);

  const source = useMemo<RealStudentSource>(() => {
    const keys = new Map<string, string>();
    const imports: StudentImportSource = {
      review: async (file, scope, signal) => withDirectoryError(async () => {
        const form = new FormData();
        form.set('file', file);
        form.set('majorId', scope.majorId);
        form.set('admissionYear', String(scope.admissionYear));
        if (scope.classGroupId) form.set('classGroupId', scope.classGroupId);
        const result = await api<{
          rows: (ImportPreviewRow & { errorCode: string | null })[];
          reviewToken: string; sourceDigest: string;
        }>('/students/imports/preview', { csrf, body: form }, signal);
        return { ...result, rows: result.rows.map(row => ({
          ...row, error: row.errorCode ? 'กรุณาตรวจข้อมูลในไฟล์และขอบเขตวิชาการ' : undefined,
        })) };
      }),
      commit: (reviewToken, digest) => withDirectoryError(() =>
        api('/students/imports/commit', { csrf, body: { reviewToken, digest } })),
    };
    return {
      list: async (search, signal) => withDirectoryError(async () => {
        const result = await api<Omit<Awaited<ReturnType<RealStudentSource['list']>>, 'items'> & {
          items: StudentRow[];
        }>('/students?' + search, undefined, signal);
        return { ...result, items: result.items.map(projectStudent) };
      }),
      detail: id => withDirectoryError(async () => projectStudent(await api<StudentRow>('/students/' + id))),
      save: async (draft, student) => withDirectoryError(async () => {
        const body = studentPayload(draft);
        if (student) await api('/students/' + student.id, { csrf, method: 'PUT', version: student.version, body });
        else {
          const fingerprint = JSON.stringify(body);
          const key = keys.get(fingerprint) ?? crypto.randomUUID();
          keys.set(fingerprint, key);
          await api('/students', { csrf, body, idempotencyKey: key });
          keys.delete(fingerprint);
        }
        return true;
      }),
      remove: student => withDirectoryError(async () => {
        await api('/students/' + student.id, { csrf, method: 'DELETE', version: student.version });
        return true;
      }),
      changeStatus: (student, status, reason) => withDirectoryError(async () => {
        await api('/students/' + student.id + '/status', { csrf, method: 'PUT', version: student.version,
          body: { status, reason } });
        return true;
      }),
      openAccount: canProvision ? student => setTarget({
        id: student.id, role: 'student', fullName: student.fullName, accountId: student.linkedAccountId,
      }) : undefined,
      importDialog: (close, done) => catalog && <StudentImportView real={imports} onClose={close}
        academicState={catalog.state} currentAcademicYear={catalog.currentAcademicYear}
        onImported={count => { setImportCount(count); done(); }} />,
    };
  }, [catalog, csrf, canProvision]);

  if (error) return <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
    {error} <button type="button" className="underline" onClick={() => { setError(''); setReload(r => r + 1); }}>ลองอีกครั้ง</button>
  </div>;
  if (!catalog) return <p role="status">กำลังโหลดข้อมูลการศึกษา</p>;
  return <>
    {importCount !== undefined && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
      บันทึกรายชื่อใหม่ {importCount} รายการ
    </p>}
    <StudentManagementView academicState={catalog.state} currentAcademicYear={catalog.currentAcademicYear}
      real={source} revision={revision} />
    {target && <AccountAccessDialog target={target} csrf={csrf} close={() => setTarget(undefined)}
      onChange={() => setRevision(value => value + 1)} />}
  </>;
}
