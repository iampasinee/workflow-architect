export type QuestionFileCountMode = 'exact' | 'minimum' | 'maximum';

export interface QuestionSubmissionRequirement {
  questionNumber: number;
  fileCount?: { mode: QuestionFileCountMode; count: number };
  allowedExtensions?: string[];
  requiredExtensionCounts?: { extension: string; count: number }[];
}

export interface QuestionCompliance {
  questionNumber: number;
  files: number;
  issues: string[];
  requirement: QuestionSubmissionRequirement;
}

export interface SubmissionCompliance {
  status: 'complete' | 'incomplete';
  issues: string[];
  questions: QuestionCompliance[];
}
