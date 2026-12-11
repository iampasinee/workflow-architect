import { StagedUploadRecord } from '../types/stagedUpload';

const DATABASE_NAME = 'securelab-staged-uploads';
const DATABASE_VERSION = 6;
const LEGACY_STORE_NAME = 'uploads';
const STORE_NAME = 'uploadsByUploadId';
const COUNTER_STORE_NAME = 'uploadSequenceCounters';
const SESSION_INDEX = 'sessionKey';

interface LegacyStagedUploadRecord extends Omit<StagedUploadRecord, 'uploadId' | 'uploadSequence' | 'originalName' | 'submissionName'> {
  id: string;
  name: string;
}

type MigratingStagedUploadRecord = Omit<StagedUploadRecord, 'uploadSequence'> & {
  uploadSequence?: number;
  displayName?: string;
};

const createUploadId = () =>
  globalThis.crypto?.randomUUID?.() || `upload_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error('กรุณาปิดแท็บอื่นที่กำลังใช้พื้นที่จัดเก็บไฟล์'));
    };
    request.onupgradeneeded = (event) => {
      if (blocked) { request.transaction?.abort(); return; }
      const database = request.result;
      const store = database.objectStoreNames.contains(STORE_NAME)
        ? request.transaction!.objectStore(STORE_NAME)
        : database.createObjectStore(STORE_NAME, { keyPath: 'uploadId' });
      if (!store.indexNames.contains(SESSION_INDEX)) {
        store.createIndex(SESSION_INDEX, SESSION_INDEX, { unique: false });
      }
      const counterStore = database.objectStoreNames.contains(COUNTER_STORE_NAME)
        ? request.transaction!.objectStore(COUNTER_STORE_NAME)
        : database.createObjectStore(COUNTER_STORE_NAME, { keyPath: 'sessionKey' });

      const migrateStagedRecords = () => {
        const recordsRequest = store.getAll();
        recordsRequest.onsuccess = () => {
          const grouped = new Map<string, MigratingStagedUploadRecord[]>();
          (recordsRequest.result as MigratingStagedUploadRecord[]).forEach((record) => {
            const group = grouped.get(record.sessionKey) || [];
            group.push(record);
            grouped.set(record.sessionKey, group);
          });
          grouped.forEach((records, sessionKey) => {
            records.sort((a, b) => a.lastUpdated.localeCompare(b.lastUpdated));
            let nextSequence = records.reduce(
              (maximum, record) => Math.max(maximum, record.uploadSequence || 0),
              0
            ) + 1;
            records.forEach((migrating) => {
              const { displayName, ...record } = migrating;
              const uploadSequence = migrating.uploadSequence || nextSequence++;
              store.put({
                ...record,
                uploadSequence,
                submissionName: record.submissionName || displayName || record.originalName,
              });
            });
            const existing = counterStore.get(sessionKey);
            existing.onsuccess = () => {
              const previous = existing.result?.nextSequence ?? 1;
              if (!Number.isSafeInteger(previous) || previous < 1) {
                counterStore.transaction.abort();
                return;
              }
              counterStore.put({ sessionKey, nextSequence: Math.max(previous, nextSequence) });
            };
          });
        };
      };

      if (event.oldVersion < 2 && database.objectStoreNames.contains(LEGACY_STORE_NAME)) {
        const legacyStore = request.transaction!.objectStore(LEGACY_STORE_NAME);
        const cursorRequest = legacyStore.openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) {
            migrateStagedRecords();
            return;
          }
          const legacy = cursor.value as LegacyStagedUploadRecord;
          const { id, name, ...record } = legacy;
          store.put({
            ...record,
            uploadId: id || createUploadId(),
            originalName: name,
            submissionName: name,
          });
          cursor.continue();
        };
      } else if (event.oldVersion < 6) {
        migrateStagedRecords();
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (blocked) database.close();
      else resolve(database);
    };
    request.onerror = () => reject(request.error);
  });

async function runTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, result: (value: T) => void) => void,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      let result: T;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error || new Error('ยกเลิกการบันทึกไฟล์'));
      try {
        operation(transaction.objectStore(storeName), (value) => { result = value; });
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

export const getStagedUploads = (sessionKey: string) =>
  runTransaction<StagedUploadRecord[]>(STORE_NAME, 'readonly', (store, result) => {
    const request = store.index(SESSION_INDEX).getAll(sessionKey);
    request.onsuccess = () => result(request.result);
  });

export const hasExamStagedFiles = (examId: string) =>
  runTransaction<boolean>(STORE_NAME, 'readonly', (store, result) => {
    const prefix = `${examId}:`;
    const request = store.index(SESSION_INDEX).openKeyCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'));
    request.onsuccess = () => result(request.result !== null);
  });

export const saveQuestionFiles = (records: StagedUploadRecord[], guard?: (current: StagedUploadRecord[]) => boolean) =>
  runTransaction<void>(STORE_NAME, 'readwrite', (store) => {
    const write = () => records.forEach((record) => store.put(record));
    if (!guard || !records.length) { write(); return; }
    const request = store.index(SESSION_INDEX).getAll(records[0].sessionKey);
    request.onsuccess = () => {
      try {
        if (guard(request.result)) write();
        else store.transaction.abort();
      } catch { store.transaction.abort(); }
    };
  });

export const saveStagedUpload = (record: StagedUploadRecord) => saveQuestionFiles([record]);

export const deleteStagedUpload = (uploadId: string) =>
  runTransaction<void>(STORE_NAME, 'readwrite', (store) => { store.delete(uploadId); });

export const patchStagedUpload = (sessionKey: string, uploadId: string, updates: Partial<Pick<StagedUploadRecord,
  'submissionName' | 'status' | 'progress' | 'lastUpdated' | 'errorReason'>>) =>
  runTransaction<StagedUploadRecord>(STORE_NAME, 'readwrite', (store, result) => {
    const request = store.get(uploadId);
    request.onsuccess = () => {
      const record: StagedUploadRecord | undefined = request.result;
      if (!record || record.sessionKey !== sessionKey || record.status === 'submitted') {
        store.transaction.abort();
        return;
      }
      const updated = { ...record, ...updates };
      store.put(updated);
      result(updated);
    };
  });

export const reserveUploadSequences = (sessionKey: string, count: number): Promise<number[]> => {
  if (!Number.isSafeInteger(count) || count < 0) return Promise.reject(new Error('จำนวนไฟล์ไม่ถูกต้อง'));
  if (!count) return Promise.resolve([]);
  return runTransaction<number[]>(COUNTER_STORE_NAME, 'readwrite', (store, result) => {
    const request = store.get(sessionKey);
    request.onsuccess = () => {
      const next = request.result === undefined ? 1 : request.result.nextSequence;
      if (!Number.isSafeInteger(next) || next < 1 || !Number.isSafeInteger(next + count)) {
        store.transaction.abort();
        return;
      }
      store.put({ sessionKey, nextSequence: next + count });
      result(Array.from({ length: count }, (_, index) => next + index));
    };
  });
};
