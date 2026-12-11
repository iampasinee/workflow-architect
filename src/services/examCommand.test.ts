import test from 'node:test';
import assert from 'node:assert/strict';
import { initialTeachers, initialStudents } from '../data/initialData';
import { fixtureCourses, fixtureExams } from '../../e2e/fixtures';
import { migrateAcademicStudents, createInitialAcademicState } from './academicState';
import { examTimeCommandError, planExamTimeAdjustment, type ExamCommandEnvironment } from './examCommand';

test('time commands validate canonical assignment, active actor, target, values and state', () => {
  const courses = fixtureCourses();
  const exam = { ...fixtureExams(courses)[0], examDate: '2030-01-01', startTime: '09:00', endTime: '12:00' };
  const now = new Date('2030-01-01T10:00:00');
  const environment: ExamCommandEnvironment = { role: 'teacher', teacher: initialTeachers[0], courses, students: migrateAcademicStudents(initialStudents, createInitialAcademicState()) };
  const run = (env = environment, minutes = 5, scope: 'room' | 'student' = 'room', target?: string) => examTimeCommandError(env, exam, 'adjust', minutes, scope, target, 'ชดเชยเวลา', now);
  assert.equal(run(), undefined);
  assert.equal(run(environment, 5, 'student', 'std_0001'), undefined);
  assert.ok(run({ ...environment, role: 'student' }));
  assert.ok(run({ ...environment, teacher: { ...initialTeachers[0], id: 'unassigned' } }));
  assert.ok(run(environment, NaN));
  assert.ok(run(environment, 1.5));
  assert.ok(run(environment, 5, 'student', 'missing'));
  assert.ok(run(environment, 5, 'room', 'std_0001'));
  assert.ok(examTimeCommandError(environment, { ...exam, status: 'completed' }, 'adjust', 5, 'room', undefined, 'เหตุผล', now));
  assert.ok(examTimeCommandError(environment, exam, 'reopen', 61, 'room', undefined, 'เหตุผล', now));
});

test('ADR16 applies the same row and time boundaries to room and individual requests', () => {
  const exam = { ...fixtureExams(fixtureCourses())[0], examDate: '2030-01-01', startTime: '09:00', endTime: '12:00',
    layout: { firstRow: 1, rows: 1, columns: 3 } };
  const next = { ...exam, id: 'following', startTime: '12:05', endTime: '14:00' };
  assert.equal(planExamTimeAdjustment(exam, [exam, next], 5).updated?.adjustedMinutes, 5);
  assert.ok(planExamTimeAdjustment(exam, [next], 6).error);
  assert.ok(planExamTimeAdjustment(exam, [next], 6, 'std_0001').error);
  const extended = planExamTimeAdjustment(exam, [next], 5, 'std_0001').updated!;
  assert.ok(planExamTimeAdjustment(extended, [next], 1, 'std_0001').error);
  const disjoint = { ...next, layout: { firstRow: 2, rows: 1, columns: 3 } };
  assert.equal(planExamTimeAdjustment(exam, [disjoint], 10).updated?.adjustedMinutes, 10);
  const legacy = { ...next, startTime: '11:30' };
  assert.ok(planExamTimeAdjustment(exam, [legacy], 5).error);
  assert.ok(planExamTimeAdjustment(exam, [legacy], -5).updated);
  assert.equal(exam.individualAdjustedMinutes, undefined);
});
