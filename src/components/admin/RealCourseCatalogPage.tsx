import { useEffect, useMemo, useRef, useState } from 'react';
import type { Course, Teacher } from '../../types';
import type { CourseInput, CourseTerm, SectionInput, TeachingAssignmentInput } from '../../types/course';
import { api, AuthError } from '../../services/realApi';
import { directoryMessage, listAll, withDirectoryError } from '../../services/realDirectory';
import { projectSection, sectionPath, type SectionRow } from '../../services/realRoster';
import { parseCourseSemester } from '../../utils/academicPeriod';
import { CourseImportView, type CourseImportSource } from './CourseImportDialog';
import { CoursesAndSectionsView } from './CoursesAndSectionsPage';
import { loadCatalog } from './RealAcademicPage';
import { TeachingAssignmentView } from './TeachingAssignmentDialog';
import { TeachingImportView, type TeachingImportSource } from './TeachingImportDialog';
import { RealSectionRosterDialog } from './RealSectionRosterDialog';
import { RealSectionRosterImportDialog } from './RealSectionRosterImportDialog';

interface CourseRow {
  id: string;
  code: string;
  name: string;
  facultyId: string;
  departmentId: string | null;
  status: Course['status'];
  version: number;
  periods: { academicYear: number; semester: '1' | '2' | 'summer'; explicitPlan: boolean }[];
  sections: SectionRow[];
}

interface TeacherRow {
  id: string;
  code: string;
  fullName: string;
  email: string;
  status: Teacher['accountStatus'];
  facultyId: string | null;
  departmentId: string | null;
}

async function loadCourses(signal?: AbortSignal) {
  const rows: CourseRow[] = [];
  let after: string | null = null;
  do {
    const query = new URLSearchParams({ limit: '200' });
    if (after) query.set('afterId', after);
    const response = await api<{ items: CourseRow[]; nextId: string | null }>('/courses?' + query, undefined, signal);
    rows.push(...response.items);
    after = response.nextId;
  } while (after);
  return rows;
}

export function RealCourseCatalogPage({ csrf, sectionAssignments, rosters }: {
  csrf: string; sectionAssignments?: boolean; rosters?: boolean;
}) {
  const [data, setData] = useState<{
    rows: CourseRow[]; teachingStaff: TeacherRow[]; catalog: Awaited<ReturnType<typeof loadCatalog>>;
  }>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const keys = useRef(new Map<string, string>());
  const reload = () => setRevision(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    Promise.all([loadCourses(controller.signal), loadCatalog(controller.signal),
      sectionAssignments ? listAll<TeacherRow>('/teachers', controller.signal) : [],
    ])
      .then(([rows, catalog, teachingStaff]) => {
        if (!controller.signal.aborted) setData({ rows, catalog, teachingStaff });
      })
      .catch(failure => { if (!controller.signal.aborted) setError(directoryMessage(failure)); });
    return () => controller.abort();
  }, [revision, sectionAssignments]);

  async function write(action: () => Promise<unknown>) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    try {
      await withDirectoryError(action);
      reload();
      return true;
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  const imports = useMemo<CourseImportSource>(() => ({
    review: (file, facultyId, signal) => withDirectoryError(async () => {
      const form = new FormData();
      form.set('file', file);
      form.set('facultyId', facultyId);
      return await api('/catalog/imports/preview', { csrf, body: form }, signal);
    }),
    commit: (reviewToken, digest) => withDirectoryError(async () => {
      const result = await api<{ created: number; skipped: number }>(
        '/catalog/imports/commit', { csrf, body: { reviewToken, digest } },
      );
      setRevision(value => value + 1);
      return result;
    }),
  }), [csrf]);

  const teachingImports = useMemo<TeachingImportSource>(() => ({
    review: async (file, scope, signal) => withDirectoryError(async () => {
      const form = new FormData();
      form.set('file', file);
      form.set('academicYear', String(scope.academicYear));
      form.set('semester', String(scope.semester));
      form.set('createMissing', String(scope.createMissing));
      if (scope.createMissing && scope.facultyId) form.set('facultyId', scope.facultyId);
      type Preview = Awaited<ReturnType<TeachingImportSource['review']>>;
      const result = await api<Omit<Preview, 'rows'> & {
        rows: (Omit<Preview['rows'][number], 'error'> & { errorCode: string | null })[];
      }>('/teaching/imports/preview', { csrf, body: form }, signal);
      return { ...result, rows: result.rows.map(row => ({
        ...row, error: row.errorCode ? directoryMessage(new AuthError(422, row.errorCode)) : '',
      })) };
    }),
    commit: (reviewToken, digest) => withDirectoryError(async () => {
      const result = await api<Awaited<ReturnType<TeachingImportSource['commit']>>>(
        '/teaching/imports/commit', { csrf, body: { reviewToken, digest } },
      );
      setRevision(value => value + 1);
      return result;
    }),
  }), [csrf]);

  const fetchSections = useMemo(() => (values: Record<string, string>, signal: AbortSignal) => {
    const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value !== ''));
    return withDirectoryError(() => api<{ ids: string[]; filteredCount: number }>(
      '/sections?' + query, undefined, signal,
    ));
  }, [data]);

  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
    {error} <button type="button" className="underline" onClick={reload}>ลองอีกครั้ง</button>
  </p>;
  if (!data) return <p role="status">กำลังโหลดรายวิชา</p>;
  const academic = data.catalog.state;
  const project = (row: CourseRow): Course => ({
    id: row.id, courseCode: row.code, courseName: row.name, status: row.status,
    facultyId: row.facultyId, faculty: academic.faculties.find(item => item.id === row.facultyId)?.name ?? '—',
    departmentId: row.departmentId ?? undefined,
    department: academic.departments.find(item => item.id === row.departmentId)?.name ?? '',
    plannedTerms: row.periods.filter(period => period.explicitPlan).map(period => ({
      academicYear: period.academicYear, semester: parseCourseSemester(period.semester)!,
    })),
    sections: row.sections.map(projectSection),
  });
  const courses = data.rows.map(project);
  const teachers = data.teachingStaff.map((row): Teacher => ({
    id: row.id, teacherCode: row.code, fullName: row.fullName, email: row.email,
    accountStatus: row.status, facultyId: row.facultyId ?? undefined, departmentId: row.departmentId ?? undefined,
    faculty: academic.faculties.find(item => item.id === row.facultyId)?.name ?? '—',
    department: academic.departments.find(item => item.id === row.departmentId)?.name ?? '—',
    role: 'teacher', icitProfileStatus: 'pending',
  }));
  const versionOf = (id: string) => data.rows.find(row => row.id === id)?.version;

  async function create(path: string, body: object) {
    const fingerprint = JSON.stringify([path, body]);
    const key = keys.current.get(fingerprint) ?? crypto.randomUUID();
    keys.current.set(fingerprint, key);
    try {
      const result = await api(path, { csrf, body, idempotencyKey: key });
      keys.current.delete(fingerprint);
      return result;
    } catch (failure) {
      if (failure instanceof AuthError && failure.status < 500) keys.current.delete(fingerprint);
      throw failure;
    }
  }

  async function save(input: CourseInput, id?: string) {
    try {
      return { success: await write(async () => {
        const body = { ...input, departmentId: input.departmentId || undefined };
        if (id) return api('/courses/' + id, { csrf, body, method: 'PUT', version: versionOf(id) });
        return create('/courses', body);
      }) };
    } catch (failure) {
      if (failure instanceof AuthError) return { success: false, error: directoryMessage(failure) };
      return { success: false, error: failure instanceof Error ? failure.message : directoryMessage(failure) };
    }
  }

  async function openSections(draft: TeachingAssignmentInput) {
    try {
      return {
        success: await write(() => create('/sections/batch', { ...draft, semester: String(draft.semester) })),
      };
    } catch (failure) {
      return { success: false, error: failure instanceof Error ? failure.message : directoryMessage(failure) };
    }
  }

  async function plan(id: string, term: CourseTerm, action: 'add' | 'remove') {
    try {
      return { success: await write(() => api('/courses/' + id + '/teaching-plans', {
        method: 'PUT', version: versionOf(id), csrf, body: { ...term, semester: String(term.semester), action },
      })) };
    } catch (failure) {
      return { success: false, error: failure instanceof Error ? failure.message : directoryMessage(failure) };
    }
  }

  function sectionUpdate(id: string, method: 'PUT' | 'DELETE', version?: number, body?: object, action = '') {
    return write(() => api(sectionPath(id) + action, { method, body, version, csrf }))
      .then(success => ({ success }));
  }

  const sectionActions = rosters ? {
    saveSectionRecord: (input: SectionInput, id?: string, version?: number) => id
      ? sectionUpdate(id, 'PUT', version, {
        courseId: input.courseId, academicYear: input.academicYear, semester: String(input.semester),
        sectionNumber: input.sectionNumber, primaryTeacherId: input.primaryTeacherId,
        coTeacherIds: input.coTeacherIds, status: input.status,
      }) : { success: false },
    setSectionStatus: (id: string, status: 'active' | 'inactive', version?: number) =>
      sectionUpdate(id, 'PUT', version, { status }, '/status'),
    deleteSectionRecord: (id: string, version?: number) => sectionUpdate(id, 'DELETE', version),
  } : undefined;

  return <CoursesAndSectionsView courses={courses} academicState={academic} currentPeriod={data.catalog.currentPeriod}
    fetchSections={rosters ? fetchSections : undefined}
    students={[]} teachers={teachers} examSessions={[]} busy={busy} sectionActions={sectionActions}
    realSectionRoster={rosters ? props => <RealSectionRosterDialog {...props} csrf={csrf}
      academicState={academic} currentYear={data.catalog.currentPeriod.academicYear} onChanged={reload}
      importer={(_section, changed, close) => <RealSectionRosterImportDialog {...props} csrf={csrf}
        academicState={academic} onChanged={changed} onClose={close} />} /> : undefined}
    realSectionImport={rosters ? props => <RealSectionRosterImportDialog {...props} csrf={csrf}
      academicState={academic} onChanged={reload} /> : undefined}
    saveCourseRecord={save} deleteCourse={id => write(() => api('/courses/' + id, {
      method: 'DELETE', version: versionOf(id), csrf,
    }))} saveCoursePlan={plan} courseImport={close =>
      <CourseImportView academicState={academic} real={imports} onClose={close} />}
    sectionWizard={sectionAssignments ? props => <TeachingAssignmentView {...props}
      courses={courses} academicState={academic} teachers={teachers} saveTeachingAssignment={openSections}
      refreshCourses={async () => {
        const rows = await withDirectoryError(() => loadCourses());
        setData(current => current ? { ...current, rows } : current);
        return rows.map(project);
      }} /> : undefined}
    teachingImporter={sectionAssignments ? props => <TeachingImportView {...props}
      academicState={academic} real={teachingImports} /> : undefined} />;
}
