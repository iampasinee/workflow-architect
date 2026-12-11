export type StagedUploadStatus =
  | 'uploading'
  | 'ready'
  | 'invalid'
  | 'failed'
  | 'submitted';

export interface StagedUploadRecord {
  uploadId: string;
  questionNumber?: number;
  uploadSequence: number;
  sessionKey: string;
  originalName: string;
  submissionName: string;
  sizeBytes: number;
  extension: string;
  lastUpdated: string;
  /** Prototype exam clock when the bytes were admitted. Legacy records omit it. */
  admittedAtMs?: number;
  reopeningDeadlineMs?: number;
  progress: number;
  status: StagedUploadStatus;
  errorReason?: string;
  blob: Blob;
}
