import test from 'node:test';
import assert from 'node:assert/strict';
import { currentAcademicYearKey, journalKey, openPersistence, planningAcademicYearKey, readCollection } from './browserPersistence';
import { persistExamDraft } from './examWizard';
import { upgradeDemoMajorNames, upgradeLegacyAcademicDemo } from './academicDemoMigration';
import fe011Academic from '../../e2e/fixtures/fe011-academic.json' with { type: 'json' };
import legacyDemo from '../data/legacyAcademicDemo.json' with { type: 'json' };
import legacyStorage from '../../e2e/fixtures/pre-fe01-demo.json' with { type: 'json' };

class MemoryStorage implements Storage {
  values = new Map<string, string>();
  failAt = '';
  get length() { return this.values.size; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (key === this.failAt) throw new DOMException('quota', 'QuotaExceededError');
    this.values.set(key, value);
  }
  clear() { this.values.clear(); }
  removeItem(key: string) { this.values.delete(key); }
}

test('room layout commits explicit unused positions through the journal and does not reinterpret legacy blanks', () => {
  const key = 'securelab_room_state';
  const storage = new MemoryStorage();
  const room = { id: 'exam', physicalRoomId: 'physical', rows: 1, columns: 2, status: 'ready' };
  const legacy = { version: 2, floors: [{ id: 'floor' }], physicalRooms: [{ id: 'physical', floorId: 'floor' }],
    rooms: [room], seats: [{ id: 'seat', roomId: 'exam', row: 1, column: 1 }], computers: [] };
  storage.setItem(key, JSON.stringify(legacy));
  const persistence = openPersistence(storage);
  assert.deepEqual(readCollection(storage, key, null), legacy);
  const updated = { ...legacy, rooms: [{ ...room, unusedPositions: [{ row: 1, column: 2 }] }] };
  storage.failAt = key;
  assert.throws(() => persistence.commit({ [key]: JSON.stringify(updated) }));
  assert.deepEqual(readCollection(storage, key, null), legacy);
  assert.ok(storage.getItem(journalKey));
  storage.failAt = '';
  openPersistence(storage);
  assert.deepEqual(readCollection(storage, key, null), updated);
  const invalid = { ...legacy, rooms: [{ ...room, unusedPositions: [{ row: 1, column: 1 }] }] };
  storage.setItem(key, JSON.stringify(invalid));
  assert.throws(() => readCollection(storage, key, null));
  assert.equal(storage.getItem(key), JSON.stringify(invalid));
});

test('academic year replays from an interrupted journal and malformed years remain available for recovery', () => {
  const storage = new MemoryStorage();
  const persistence = openPersistence(storage);
  storage.failAt = planningAcademicYearKey;
  assert.throws(() => persistence.commit({ [currentAcademicYearKey]: '2570', [planningAcademicYearKey]: '2576' }));
  assert.equal(storage.getItem(planningAcademicYearKey), null);
  assert.ok(storage.getItem(journalKey));
  storage.failAt = '';
  openPersistence(storage);
  assert.equal(readCollection(storage, currentAcademicYearKey, 2569), 2570);
  assert.equal(readCollection(storage, planningAcademicYearKey, null), 2576);
  assert.equal(storage.getItem(journalKey), null);
  storage.setItem(currentAcademicYearKey, '"70"');
  assert.throws(() => readCollection(storage, currentAcademicYearKey, 2569));
  assert.equal(storage.getItem(currentAcademicYearKey), '"70"');
});

test('schema 7 journals only matching demo names and replays with stable IDs and custom records intact', () => {
  const storage = new MemoryStorage();
  const key = 'securelab_academic_state';
  const academic = structuredClone(fe011Academic);
  const edited = academic.majors.find((major) => major.id === 'program_itt')!;
  edited.updatedAt = '2026-11-29T00:00:00.000Z';
  academic.majors.push({ ...edited, id: 'qa12', code: 'QA12' });
  storage.setItem('securelab_academic_schema_version', '6');
  const original = JSON.stringify(academic);
  storage.setItem(key, original);
  storage.failAt = key;
  assert.throws(() => upgradeDemoMajorNames(storage, openPersistence(storage)));
  assert.equal(storage.getItem(key), original);
  assert.equal(storage.getItem('securelab_academic_schema_version'), '6');
  storage.failAt = '';
  upgradeDemoMajorNames(storage, openPersistence(storage));
  const migrated = JSON.parse(storage.getItem(key)!);
  assert.equal(storage.getItem('securelab_academic_schema_version'), '7');
  assert.equal(storage.getItem(journalKey), null);
  assert.deepEqual(migrated.classGroups, academic.classGroups);
  assert.deepEqual(migrated.majors.find((major: { id: string }) => major.id === edited.id), edited);
  assert.deepEqual(migrated.majors.at(-1), academic.majors.at(-1));
  assert.equal(migrated.majors.find((major: { id: string }) => major.id === 'program_iti').name, 'สาขาวิชาเทคโนโลยีสารสนเทศ');
  const snapshot = [...storage.values];
  upgradeDemoMajorNames(storage, openPersistence(storage));
  assert.deepEqual([...storage.values], snapshot);
});

test('academic v6 keeps modified records and protects legacy references in drafts, without reapplying on restart', () => {
  const storage = new MemoryStorage();
  for (const [key, value] of Object.entries(legacyStorage)) storage.setItem(key, value);
  const changed = legacyDemo.students.map((item) => item.id === 'std_0003' ? { ...item, fullName: 'ชื่อ ผู้ดูแลแก้ไข' } : item);
  storage.setItem('securelab_students', JSON.stringify(changed));
  storage.setItem('securelab_teachers', JSON.stringify(legacyDemo.teachers));
  const draft = JSON.stringify([{ id: 'opaque', state: { cohorts: [{ majorId: 'prog_003', classGroupIds: ['group_007'] }] } }]);
  storage.setItem('securelab_teacher_exam_drafts_v1', draft);
  upgradeLegacyAcademicDemo(storage, openPersistence(storage));
  const result = JSON.parse(storage.getItem('securelab_academic_state')!);
  assert.equal(storage.getItem('securelab_academic_schema_version'), '6');
  assert.deepEqual(JSON.parse(storage.getItem('securelab_students')!)[2], changed[2]);
  assert.ok(result.majors.some((record: { id: string }) => record.id === 'prog_003'));
  assert.ok(result.classGroups.some((record: { id: string }) => record.id === 'group_007'));
  assert.ok(result.departments.some((record: { id: string }) => record.id === 'dep_002'));
  assert.ok(result.majors.some((record: { id: string }) => record.id === 'prog_004'));
  assert.equal(storage.getItem('securelab_teacher_exam_drafts_v1'), draft);
  const entries = [...storage.values];
  upgradeLegacyAcademicDemo(storage, openPersistence(storage));
  assert.deepEqual([...storage.values], entries);
});

for (const raw of ['bad json', '{}', '[null]', '[{"id":"s1"}]']) {
  test('malformed Student remains byte-identical: ' + raw, () => {
    const storage = new MemoryStorage();
    storage.setItem('securelab_students', raw);
    assert.throws(() => readCollection(storage, 'securelab_students', []));
    assert.equal(storage.getItem('securelab_students'), raw);
  });
}

test('metadata and audit replay together after interrupted write, recovery is idempotent', () => {
  const storage = new MemoryStorage();
  const session = openPersistence(storage);
  storage.failAt = 'securelab_exams';
  const batch = { securelab_audit_log: '[]', securelab_exams: '[]' };
  assert.throws(() => session.commit(batch));
  assert.ok(storage.getItem(journalKey));
  storage.failAt = '';
  openPersistence(storage);
  openPersistence(storage);
  for (const [key, value] of Object.entries(batch)) assert.equal(storage.getItem(key), value);
  assert.equal(storage.getItem(journalKey), null);
});

test('denied reads, unknown versions and a full journal fail closed', () => {
  const storage = new MemoryStorage();
  storage.setItem('securelab_academic_schema_version', '99');
  assert.throws(() => openPersistence(storage));
  storage.removeItem('securelab_academic_schema_version');
  storage.failAt = journalKey;
  assert.throws(() => openPersistence(storage).commit({ securelab_students: '[]' }));
  assert.equal(storage.length, 0);
  assert.throws(() => readCollection({ getItem() { throw new DOMException('denied', 'SecurityError'); } }, 'securelab_courses', []));
});

test('sequential stale-tab write is rejected before mutation', () => {
  const storage = new MemoryStorage();
  const a = openPersistence(storage);
  const b = openPersistence(storage);
  a.commit({ securelab_submissions: '[]' });
  assert.throws(() => b.commit({ securelab_exams: '[]' }));
  assert.equal(storage.getItem('securelab_exams'), null);
});

test('malformed draft collection survives attempted save', () => {
  const storage = new MemoryStorage();
  storage.setItem('securelab_teacher_exam_drafts_v1', '{}');
  assert.throws(() => persistExamDraft({ id: 'test' } as Parameters<typeof persistExamDraft>[0], storage));
  assert.equal(storage.getItem('securelab_teacher_exam_drafts_v1'), '{}');
});

test('legacy nested Section ownership can be restored from the containing Course', () => {
  const storage = new MemoryStorage();
  const courses = [{ id: 'c', courseName: 'course', courseCode: 'C', sections: [{
    id: 's', courseId: 'old-parent', sectionNo: '1', academicYear: 2569, teacherId: 't',
  }] }];
  storage.setItem('securelab_courses', JSON.stringify(courses));
  assert.deepEqual(readCollection(storage, 'securelab_courses', []), courses);
});
