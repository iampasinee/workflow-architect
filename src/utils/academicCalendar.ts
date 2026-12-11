import { useSyncExternalStore } from 'react';
import type { CourseTerm } from '../types/course';

export const academicCalendarPolicy = {
  timeZone: 'Asia/Bangkok',
  yearStartMonth: 6,
  secondSemesterMonth: 12,
  summerMonth: 4,
} as const;

const localClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: academicCalendarPolicy.timeZone, calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
});

function localParts(now: Date) {
  return Object.fromEntries(localClock.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
}

export function resolveAcademicCalendar(now = new Date()): CourseTerm {
  const { year, month } = localParts(now);
  const { yearStartMonth, secondSemesterMonth, summerMonth } = academicCalendarPolicy;
  const inNewYear = month >= yearStartMonth;
  return {
    academicYear: year + 543 - (inNewYear ? 0 : 1),
    semester: inNewYear && month < secondSemesterMonth ? 1 : !inNewYear && month >= summerMonth ? 'summer' : 2,
  };
}

let snapshot = resolveAcademicCalendar();
function getSnapshot(): CourseTerm {
  const next = resolveAcademicCalendar();
  if (next.academicYear !== snapshot.academicYear || next.semester !== snapshot.semester) snapshot = next;
  return snapshot;
}

function subscribe(listener: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const refresh = () => {
    clearTimeout(timer);
    const now = new Date();
    const { hour, minute, second } = localParts(now);
    // Asia/Bangkok has no seasonal clock offset. Wake at the next local midnight.
    timer = setTimeout(refresh, (86400 - hour * 3600 - minute * 60 - second) * 1000 - now.getMilliseconds() + 20);
    listener();
  };
  refresh();
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}

export const useAcademicPeriod = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
