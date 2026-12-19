import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Users } from 'lucide-react';
import type { Course } from '../../types';
import { api } from '../../services/realApi';
import { directoryMessage } from '../../services/realDirectory';
import { projectSection, type AssignedSection } from '../../services/realRoster';
import { formatAcademicPeriod, matchesAcademicPeriod, type AcademicPeriodFilter } from '../../utils/academicPeriod';
import { AcademicYearSelect, SemesterSelect, periodSelectClass } from '../common/AcademicPeriodFields';
import { RealSectionRosterDialog } from '../admin/RealSectionRosterDialog';
import { RealSectionRosterImportDialog } from '../admin/RealSectionRosterImportDialog';

export function RealTeachingRosterPage({ csrf, period, teacherId }: {
  csrf: string;
  period: { academicYear: number; semester: 1 | 2 | 'summer' };
  teacherId: string;
}) {
  const [sections, setSections] = useState<AssignedSection[]>();
  const [periodFilter, setPeriodFilter] = useState<AcademicPeriodFilter>({
    academicYear: String(period.academicYear), semester: period.semester,
  });
  const [search, setSearch] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    api<{ items: AssignedSection[] }>('/me/sections', undefined, controller.signal)
      .then(({ items }) => { setSections(items); setError(''); })
      .catch(failure => { if (!controller.signal.aborted) setError(directoryMessage(failure)); });
    return () => controller.abort();
  }, [revision]);

  const years = [...new Set([period.academicYear, ...(sections ?? []).map(item => item.academicYear)])].sort((a, b) => b - a);
  const offerings = new Map<string, AssignedSection[]>();
  const query = search.trim().toLocaleLowerCase();
  for (const section of sections ?? []) {
    if (!matchesAcademicPeriod(section, periodFilter) || !`${section.courseCode} ${section.courseName}`.toLocaleLowerCase().includes(query)) continue;
    const key = `${section.courseId}/${section.academicYear}/${section.semester}`;
    const items = offerings.get(key);
    if (items) items.push(section);
    else offerings.set(key, [section]);
  }
  const offering = offerings.get(offeringId);
  const selected = offering?.find(item => item.id === sectionId);
  const course: Course | undefined = selected ? {
    id: selected.courseId, courseCode: selected.courseCode, courseName: selected.courseName,
    status: selected.courseStatus, faculty: '', department: '', sections: offering!.map(projectSection),
  } : undefined;

  return <div className="space-y-5">
    <header className="border-b border-gray-200 pb-4">
      <h1 className="flex items-center gap-2 text-xl font-bold"><BookOpen className="h-5 w-5 text-blue-600" />จัดการรายวิชา & กลุ่มเรียน</h1>
      <p className="mt-1 text-sm text-slate-600">เลือกรายวิชาและตอนเรียนที่ได้รับมอบหมาย</p>
    </header>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
      {error} <button type="button" className="underline" onClick={refresh}>ลองอีกครั้ง</button>
    </p>}
    {!sections && !error && <p role="status" className="text-sm">กำลังโหลดรายวิชา</p>}
    {sections && !offering && <>
      <section className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-xs sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
        <label className="text-xs font-semibold">ค้นหารายวิชา
          <input type="search" className={periodSelectClass} value={search} placeholder="ค้นหารหัสวิชา หรือชื่อวิชา" onChange={event => setSearch(event.target.value)} />
        </label>
        <AcademicYearSelect years={years} value={periodFilter.academicYear} allowAll
          onChange={academicYear => setPeriodFilter(previous => ({ ...previous, academicYear }))} />
        <SemesterSelect value={periodFilter.semester} allowAll
          onChange={semester => setPeriodFilter(previous => ({ ...previous, semester }))} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {[...offerings.entries()].map(([key, items]) => <article key={key} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
          <p className="text-xs text-slate-600"><span className="mr-2 font-mono font-bold text-blue-700">{items[0].courseCode}</span>{formatAcademicPeriod(items[0])}</p>
          <h2 className="my-3 font-semibold">{items[0].courseName}</h2>
          <p className="mb-3 text-sm text-slate-600">{items.length} ตอนเรียน</p>
          <button type="button" className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white" onClick={() => setOfferingId(key)}>ดูรายละเอียด</button>
        </article>)}
      </div>
      {!offerings.size && <p className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-slate-600">ไม่พบรายวิชาที่ได้รับมอบหมายตามตัวกรอง</p>}
    </>}
    {offering && <>
      <button type="button" className="inline-flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-xs font-semibold text-blue-700"
        onClick={() => { setOfferingId(''); setSectionId(''); }}><ArrowLeft className="h-4 w-4" />กลับไปรายวิชาของฉัน</button>
      <h2 className="text-lg font-bold"><span className="font-mono">{offering[0].courseCode}</span> · {offering[0].courseName}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {offering.map(item => <article key={item.id} className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="font-semibold">ตอนเรียนที่ {item.sectionNumber}</h3>
          <p className="my-2 text-xs text-slate-600">{item.primaryTeacherId === teacherId ? 'ผู้สอนหลัก' : 'ผู้สอนร่วม'} · {item.studentCount ?? 0} คน</p>
          <button type="button" className="inline-flex items-center gap-2 rounded-xl border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700"
            onClick={() => setSectionId(item.id)}><Users className="h-4 w-4" />จัดการรายชื่อนักศึกษา</button>
        </article>)}
      </div>
    </>}
    {course && selected && <RealSectionRosterDialog course={course} section={projectSection(selected)}
      csrf={csrf} onClose={() => setSectionId('')} onChanged={refresh}
      importer={(section, changed, close) => <RealSectionRosterImportDialog course={course}
        section={projectSection(section)} csrf={csrf} onChanged={changed} onClose={close} />}
      destinations={offering?.filter(item => item.id !== selected.id && item.status === 'active' && item.courseStatus === 'active')} />}
  </div>;
}
