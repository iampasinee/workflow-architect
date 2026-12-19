export type QuestionFileCountMode = 'exact' | 'minimum' | 'maximum';
export type QuestionExtensionMode = 'inherit_global' | 'custom_allow_list';

export interface QuestionSubmissionRequirement {
  questionNumber: number;
  extensionMode?: QuestionExtensionMode;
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
