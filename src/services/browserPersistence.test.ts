import test from 'node:test';
import assert from 'node:assert/strict';
import { journalKey, openPersistence, readCollection } from './browserPersistence';
import { persistExamDraft } from './examWizard';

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
