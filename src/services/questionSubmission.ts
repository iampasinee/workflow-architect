import type { ExamSession } from '../types';
import type { QuestionSubmissionRequirement, SubmissionCompliance } from '../types/questionSubmission';

export const validPositiveCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;

// Existing exams without a count used two question buttons.
export const getExamQuestionCount = (count?: number) => validPositiveCount(count) ? count : 2;

export const normalizeFileExtension = (value: string) => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9.]/g, '');
  if (!normalized) return '';
  const extension = normalized.startsWith('.') ? normalized : `.${normalized}`;
  return /^\.[a-z0-9]+(?:\.[a-z0-9]+)*$/.test(extension) ? extension : '';
};

export const getFileExtension = (name: string) => name.match(/\.[^.]+$/)?.[0].toLowerCase() || '';

type ExamFilePolicy = Pick<ExamSession, 'questionCount' | 'fileRequirements'>;

export interface AnswerFileIdentity {
  questionNumber?: number;
  originalName: string;
  sizeBytes: number;
  submissionName?: string;
}

export const fileCountLabels = { exact: 'เท่ากับ', minimum: 'อย่างน้อย', maximum: 'ไม่เกิน' } as const;
export const normalizedExtensions = (extensions: string[]) =>
  [...new Set(extensions.map(normalizeFileExtension).filter(Boolean))];

export const questionExtensionMode = (row?: QuestionSubmissionRequirement) =>
  row?.extensionMode ?? (row?.allowedExtensions !== undefined ? 'custom_allow_list' : 'inherit_global');

export const questionExtensionModeLabels = {
  inherit_global: 'อิงตามข้อกำหนดโดยรวม',
  custom_allow_list: 'กำหนดประเภทไฟล์เฉพาะข้อนี้',
} as const;

export function resolveQuestionPolicy(exam: ExamFilePolicy, questionNumber: number) {
  const global = normalizedExtensions(exam.fileRequirements.acceptedExtensions);
  const policy = exam.fileRequirements.questionPolicyEnabled === false ? undefined : exam.fileRequirements.questionRequirements?.find((entry) => entry.questionNumber === questionNumber);
  const unrestricted = exam.fileRequirements.extensionMode === 'allow_all';
  const extensionMode = questionExtensionMode(policy);
  const custom = extensionMode === 'custom_allow_list';
  const extensions = custom ? normalizedExtensions(policy?.allowedExtensions ?? []).filter((ext) => unrestricted || global.includes(ext)) : global;
  const count = policy?.fileCount;
  return {
    policy,
    extensions,
    extensionMode,
    allowAll: unrestricted && !custom,
    count,
    quantities: (policy?.requiredExtensionCounts || []).map((item) => ({ ...item, extension: normalizeFileExtension(item.extension) })),
    maxFiles: count && count.mode !== 'minimum' ? count.count : undefined,
    multiplePerExtension: Boolean(unrestricted || count || policy?.requiredExtensionCounts?.length),
  };
}

export function questionPolicyError(exam: ExamFilePolicy): string | undefined {
  const { questionRequirements: requirements, acceptedExtensions, requiredFileCount } = exam.fileRequirements;
  if (exam.fileRequirements.extensionMode) {
    const all = exam.fileRequirements.extensionMode === 'allow_all';
    const valid = (values: string[]) => values.length > 0 &&
      new Set(values).size === values.length && values.every(ext => /^\.[a-z0-9]+$/.test(ext));
    if (!all && !valid(acceptedExtensions)) return 'กรุณาเลือกประเภทไฟล์ที่อนุญาตโดยรวม';
    if (exam.fileRequirements.questionPolicyEnabled !== true) return;
    if (!validPositiveCount(exam.questionCount)) return 'จำนวนข้อสอบไม่ถูกต้อง';
    const seen = new Set<number>();
    for (const row of requirements ?? []) {
      if (!validPositiveCount(row.questionNumber) || row.questionNumber > exam.questionCount || seen.has(row.questionNumber)) return 'หมายเลขข้อสอบไม่ถูกต้องหรือซ้ำกัน';
      seen.add(row.questionNumber);
      const label = `ข้อ ${row.questionNumber}`;
      if (row.fileCount?.mode !== 'exact' || !validPositiveCount(row.fileCount.count) || row.requiredExtensionCounts?.length) return `${label} · ระบุจำนวนไฟล์ที่ต้องส่งเป็นจำนวนเต็มบวก`;
      if (questionExtensionMode(row) === 'inherit_global') continue;
      if (!row.allowedExtensions || !valid(row.allowedExtensions)) return `${label} · เลือกประเภทไฟล์อย่างน้อยหนึ่งประเภท`;
      const conflicts = row.allowedExtensions.filter(ext => !acceptedExtensions.includes(ext));
      if (!all && conflicts.length) return `${label} · นอกเหนือจากประเภทไฟล์โดยรวม ${conflicts.join(', ')}`;
    }
    if (seen.size !== exam.questionCount) return 'กรุณากำหนดประเภทและจำนวนไฟล์ให้ครบทุกข้อ';
    return;
  }
  if (requirements === undefined) return;
  if (!validPositiveCount(exam.questionCount)) return 'จำนวนข้อสอบไม่ถูกต้อง';
  if (!Array.isArray(requirements)) return 'รูปแบบเงื่อนไขรายข้อไม่ถูกต้อง';
  const global = normalizedExtensions(acceptedExtensions).filter((ext) => /^\.[a-z0-9]+$/.test(ext));
  if (!global.length) return 'ไม่มีนามสกุลไฟล์ทั่วไปที่ใช้ส่งคำตอบได้';
  const seen = new Set<number>();
  let boundedQuestions = 0;
  let totalLimit = 0;
  for (const row of requirements) {
    if (!row || !validPositiveCount(row.questionNumber) || row.questionNumber > exam.questionCount || seen.has(row.questionNumber)) {
      return 'พบหมายเลขข้อสอบซ้ำหรืออยู่นอกจำนวนข้อที่กำหนด';
    }
    seen.add(row.questionNumber);
    const label = `ข้อ ${row.questionNumber}`;
    if ((row.allowedExtensions !== undefined && (!Array.isArray(row.allowedExtensions) || row.allowedExtensions.some((ext) => typeof ext !== 'string'))) ||
      (row.requiredExtensionCounts !== undefined && !Array.isArray(row.requiredExtensionCounts))) return `${label} · รูปแบบเงื่อนไขไฟล์ไม่ถูกต้อง`;
    const allowed = row.allowedExtensions ? normalizedExtensions(row.allowedExtensions) : global;
    if (!allowed.length || allowed.some((ext) => !global.includes(ext))) return `${label} · เลือกนามสกุลจากรายการที่อนุญาตทั่วไปอย่างน้อยหนึ่งรายการ`;
    const count = row.fileCount;
    if (count && (!Object.hasOwn(fileCountLabels, count.mode) || !validPositiveCount(count.count))) {
      return `${label} · จำนวนไฟล์ต้องเป็นจำนวนเต็มบวก`;
    }
    const types = new Set<string>();
    let required = 0;
    for (const entry of row.requiredExtensionCounts || []) {
      if (!entry || typeof entry.extension !== 'string') return `${label} · ประเภทไฟล์ที่ต้องส่งไม่ถูกต้อง`;
      const ext = normalizeFileExtension(entry.extension);
      if (!allowed.includes(ext) || types.has(ext) || !validPositiveCount(entry.count)) return `${label} · ตรวจนามสกุลและจำนวนไฟล์ที่ต้องส่ง`;
      types.add(ext);
      required += entry.count;
    }
    if (!Number.isSafeInteger(required)) return `${label} · ผลรวมจำนวนไฟล์เกินขอบเขตที่รองรับ`;
    if (count && count.mode !== 'minimum') {
      if (required > count.count) return `${label} · จำนวนไฟล์ตามประเภทเกินจำนวนไฟล์รวมที่อนุญาต`;
      boundedQuestions++;
      totalLimit += count.count;
    } else if (!count && !required) {
      boundedQuestions++;
      totalLimit += allowed.length;
    }
  }
  if (boundedQuestions === seen.size &&
    totalLimit + (exam.questionCount - seen.size) * global.length < (requiredFileCount || 1)) {
    return 'จำนวนไฟล์รวมตามเงื่อนไขรายข้อต่ำกว่าจำนวนขั้นต่ำของการสอบ';
  }
}

export function normalizeQuestionRequirements(requirements?: QuestionSubmissionRequirement[]) {
  return requirements?.filter((row) => row.fileCount || row.allowedExtensions || row.requiredExtensionCounts?.length)
    .map((row) => ({
      ...row,
      allowedExtensions: row.allowedExtensions ? normalizedExtensions(row.allowedExtensions) : undefined,
      requiredExtensionCounts: row.requiredExtensionCounts?.map(({ extension, count }) => ({
        extension: normalizeFileExtension(extension), count,
      })),
    })).sort((a, b) => a.questionNumber - b.questionNumber);
}

export function answerFileError(exam: ExamFilePolicy, file: AnswerFileIdentity): string | undefined {
  const number = file.questionNumber;
  if (!validPositiveCount(number) || number > getExamQuestionCount(exam.questionCount)) return 'กรุณาเลือกข้อสอบที่ถูกต้อง';
  const { extensions, allowAll } = resolveQuestionPolicy(exam, number);
  if (exam.fileRequirements.extensionMode && (!file.originalName.trim() || /[/\\\u0000-\u001f\u007f]/.test(file.originalName) ||
    file.originalName === '.' || file.originalName === '..')) return 'ชื่อไฟล์ต้นฉบับไม่ถูกต้อง';
  const extension = getFileExtension(file.originalName);
  if (!allowAll && !extensions.includes(extension)) return `ข้อ ${number} · ไม่อนุญาตไฟล์ ${extension || 'ที่ไม่มีนามสกุล'} รองรับ ${extensions.join(', ')}`;
  if (file.submissionName && getFileExtension(file.submissionName) !== extension) return 'นามสกุลของชื่อส่งไฟล์ไม่ตรงกับไฟล์ต้นฉบับ';
  if (!validPositiveCount(file.sizeBytes)) return 'ไฟล์ที่เลือกว่างเปล่าหรือมีขนาดไม่ถูกต้อง';
  if (file.sizeBytes > exam.fileRequirements.maxSizeMb * 1024 * 1024) return `ไฟล์มีขนาดเกิน ${exam.fileRequirements.maxSizeMb} MB`;
}

export function answerFileCountError(exam: ExamFilePolicy, question: number, extensions: string[]) {
  const { maxFiles, multiplePerExtension } = resolveQuestionPolicy(exam, question);
  if (maxFiles !== undefined && extensions.length > maxFiles) return `ข้อ ${question} ส่งได้ไม่เกิน ${maxFiles} ไฟล์`;
  if (!multiplePerExtension && new Set(extensions).size !== extensions.length) return 'เลือกได้หนึ่งไฟล์ต่อนามสกุลในแต่ละข้อ';
}

export function questionCompliance(exam: ExamFilePolicy, number: number, extensions: string[]) {
  const { count, quantities, extensions: allowed, policy } = resolveQuestionPolicy(exam, number);
  const issues: string[] = [];
  const upperError = answerFileCountError(exam, number, extensions);
  if (upperError) issues.push(upperError);
  if (count && count.mode !== 'maximum' && extensions.length < count.count) {
    issues.push(`ขาดไฟล์อีก ${count.count - extensions.length} ไฟล์`);
  }
  for (const item of quantities) {
    const missing = item.count - extensions.filter((ext) => ext === item.extension).length;
    if (missing > 0) issues.push(`ขาด ${item.extension} จำนวน ${missing} ไฟล์`);
  }
  return { questionNumber: number, files: extensions.length, issues, requirement: { ...policy, questionNumber: number, allowedExtensions: allowed } };
}

export function submissionCompliance(exam: ExamFilePolicy, files: AnswerFileIdentity[]): SubmissionCompliance {
  const byQuestion = new Map<number, string[]>();
  const issues: string[] = [];
  let eligible = 0;
  for (const file of files) {
    const failure = exam.fileRequirements.extensionMode && answerFileError(exam, file);
    if (failure) { issues.push(failure); continue; }
    eligible++;
    if (!file.questionNumber) continue;
    const group = byQuestion.get(file.questionNumber) || [];
    group.push(getFileExtension(file.originalName));
    byQuestion.set(file.questionNumber, group);
  }
  const seen = new Set([...byQuestion.keys(), ...(exam.fileRequirements.questionPolicyEnabled === false ? [] : exam.fileRequirements.questionRequirements || []).map((row) => row.questionNumber)]);
  const questions = [...seen].sort((a, b) => a - b).map((number) => questionCompliance(exam, number, byQuestion.get(number) || []));
  if (eligible < (exam.fileRequirements.requiredFileCount || 1)) issues.push(`ต้องมีไฟล์พร้อมส่งอย่างน้อย ${exam.fileRequirements.requiredFileCount || 1} ไฟล์`);
  const configError = questionPolicyError(exam);
  if (configError) issues.push(configError);
  return { status: issues.length || questions.some((item) => item.issues.length) ? 'incomplete' : 'complete', issues, questions };
}

export function submissionPolicyChanged(previous: ExamFilePolicy, next: ExamFilePolicy) {
  const policy = ({ questionCount, fileRequirements }: ExamFilePolicy) => [
    getExamQuestionCount(questionCount), fileRequirements.extensionMode, fileRequirements.questionPolicyEnabled, normalizedExtensions(fileRequirements.acceptedExtensions).sort(),
    fileRequirements.maxSizeMb, fileRequirements.requiredFileCount, fileRequirements.filenamePattern,
    fileRequirements.automaticFilenamePattern, normalizeQuestionRequirements(fileRequirements.questionRequirements)?.map(row => ({
      questionNumber: row.questionNumber,
      fileCount: row.fileCount,
      extensionMode: questionExtensionMode(row),
      allowedExtensions: questionExtensionMode(row) === 'custom_allow_list' ? row.allowedExtensions?.sort() : undefined,
      requiredExtensionCounts: row.requiredExtensionCounts,
    })),
  ];
  return JSON.stringify(policy(previous)) !== JSON.stringify(policy(next));
}
