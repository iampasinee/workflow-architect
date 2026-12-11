import type { CourseSemester } from '../../types/course';
import { parseCourseSemester, semesterOptions } from '../../utils/academicPeriod';

export const periodSelectClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-blue-600';

export function AcademicYearSelect({ years, value, onChange, allowAll = false, showEra = false }: {
  years: number[]; value: string | number; onChange: (value: string) => void; allowAll?: boolean; showEra?: boolean;
}) {
  return <label className="block space-y-1 text-xs font-semibold text-slate-700">
    <span className={allowAll ? 'sr-only' : undefined}>{showEra ? 'ปีการศึกษา (พ.ศ.)' : 'ปีการศึกษา'}</span>
    <select aria-label="ปีการศึกษา" value={value} onChange={(event) => onChange(event.target.value)} className={periodSelectClass}>
      {allowAll && <option value="">ทุกปีการศึกษา</option>}
      {years.map((year) => <option key={year} value={year}>{year}</option>)}
    </select>
  </label>;
}

export function SemesterSelect({ value, onChange, allowAll = false }: {
  value: string | CourseSemester; onChange: (value: CourseSemester | '') => void; allowAll?: boolean;
}) {
  return <label className="block space-y-1 text-xs font-semibold text-slate-700">
    <span className={allowAll ? 'sr-only' : undefined}>ภาคการศึกษา</span>
    <select aria-label="ภาคการศึกษา" value={value} onChange={(event) => onChange(parseCourseSemester(event.target.value) || '')} className={periodSelectClass}>
      {allowAll && <option value="">ทุกภาคการศึกษา</option>}
      {!allowAll && !parseCourseSemester(String(value)) && <option value={value} disabled>เลือกภาคเรียนที่รองรับ</option>}
      {semesterOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}
