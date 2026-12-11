import type { ExamSession, Submission } from '../types';
import { DEMO_TIME_ENABLED } from './demoTime';
import { canSubmitToExam } from './examStatus';

/** Frontend-only workflow switch. Disable with the demo controls in a non-demo shell. */
export const FRONTEND_DEMO_MODE = DEMO_TIME_ENABLED;
export const demoSubmissionStorageKey = 'securelab_demo_submission_attempts_v1';

export const canSubmitStudentAttempt = (
  exam: ExamSession,
  now: Date,
  hasActiveReopening: boolean,
  hasFinalSubmission: boolean,
  demoMode = FRONTEND_DEMO_MODE,
  studentId?: string,
): boolean => (demoMode || canSubmitToExam(exam, now, hasActiveReopening, studentId)) &&
  (demoMode || !hasFinalSubmission || hasActiveReopening);

export const isDemoSubmissionRetry = (
  hasFinalSubmission: boolean,
  hasActiveReopening: boolean,
  demoMode = FRONTEND_DEMO_MODE,
): boolean => demoMode && hasFinalSubmission && !hasActiveReopening;

export const createFreshStudentExamAttemptId = (): string =>
  globalThis.crypto?.randomUUID?.() || `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

export const getStudentAttemptStagingKey = (
  examId: string,
  studentId: string,
  attemptId: string,
): string => `${examId}:${studentId}:attempt:${attemptId}`;

const resumeKey = (examId: string, studentId: string) => `securelab_resume_attempt:${examId}:${studentId}`;

export function resumeConfiguredAttempt(examId: string, studentId: string, fallback: string) {
  try {
    const key = resumeKey(examId, studentId);
    const existing = sessionStorage.getItem(key);
    if (existing && /^[\w-]{1,120}$/.test(existing)) return existing;
    sessionStorage.setItem(key, fallback);
  } catch { /* Staging remains available without resumability in restricted contexts. */ }
  return fallback;
}

export function clearConfiguredAttempt(examId: string, studentId: string) {
  try { sessionStorage.removeItem(resumeKey(examId, studentId)); } catch { /* Optional browser session state. */ }
}

export const recordStudentSubmission = (
  canonical: Submission[],
  demoAttempts: Submission[],
  submission: Submission,
  demoRetry: boolean,
): { canonical: Submission[]; demoAttempts: Submission[] } => demoRetry
  ? { canonical, demoAttempts: [...demoAttempts, submission] }
  : {
    canonical: [
      ...canonical.filter((item) => !(item.examId === submission.examId && item.studentId === submission.studentId)),
      submission,
    ],
    demoAttempts,
  };
