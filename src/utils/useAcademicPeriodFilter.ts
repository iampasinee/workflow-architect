import { useState } from 'react';
import { useAcademicPeriod } from './academicCalendar';
import type { AcademicPeriodFilter } from './academicPeriod';

export function useAcademicPeriodFilter() {
  const currentPeriod = useAcademicPeriod();
  const [overrides, setOverrides] = useState<Partial<AcademicPeriodFilter>>({});
  const currentYear = String(currentPeriod.academicYear);
  const filter: AcademicPeriodFilter = {
    academicYear: overrides.academicYear ?? currentYear,
    semester: overrides.semester ?? currentPeriod.semester,
  };
  return {
    filter,
    currentPeriod,
    setYear: (academicYear: string) => setOverrides((previous) => ({ ...previous, academicYear })),
    setSemester: (semester: AcademicPeriodFilter['semester']) => setOverrides((previous) => ({ ...previous, semester })),
  };
}
