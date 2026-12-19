import { Modal } from '../common/Modal';
import { QuestionRequirementsTable } from '../common/QuestionRequirementsTable';
import { FileExtensionSelectorDialog } from './FileExtensionSelectorDialog';
import { questionExtensionMode, questionExtensionModeLabels, questionPolicyError, resolveQuestionPolicy, validPositiveCount } from '../../services/questionSubmission';
import { QuestionSubmissionFields } from './QuestionSubmissionFields';
import { formatSemester, parseCourseSemester } from '../../utils/academicPeriod';
import { useAcademicPeriod } from '../../utils/academicCalendar';
import { formatExamArea } from '../../services/examArea';
import { sectionIdOf } from '../../services/sectionIdentity';
import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileArchive,
  Globe2,
  Laptop,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ExamResourceRule, ExamSession, ExamType } from '../../types';
import {
  calculateExamDurationMinutes,
  applyRecommendedExamResources,
  createEmptyExamWizardState,
  createResourceRule,
  ExamDraftRecord,
  ExamWizardState,
  examResourceCategoryLabels,
  examWizardStateFromSession,
  examWizardToSession,
  filterWizardCourses,
  findExamRoomConflict,
  sameExamReservation,
  getExamRoomCapacity,
  getExamQuestionCount,
  examTypeLabels,
  examNameSuffix,
  wizardExamName,
  withQuestionPolicyDefaults,
  getExamResourceMeaning,
  getNextPolicySubStep,
  getPreviousPolicySubStep,
  getPolicySubStepLabel,
  getSelectedExamResources,
  initialPolicySubStep,
  isFinalPolicySubStep,
  normalizeResourceValue,
  policySubSteps,
  recommendedBlockedResources,
  removeExamDraft,
  resolveEligibleExamStudents,
  resolveWizardSection,
  setSelectedExamResources,
  sectionsForWizardCourse,
  validateExamWizard,
  validExamDate,
} from '../../services/examWizard';
import { canEditExamSetup, getEffectiveExamStatus } from '../../services/examStatus';
import { useExamClock } from '../../utils/useExamClock';

import { ExamParticipantRoster, ExamParticipants } from './ExamParticipants';
import { availableExamSeats, fullLayout } from '../../services/examLayout';

const steps = [
  'ข้อมูลการสอบ',
  'ผู้เข้าสอบ',
  'วันเวลาและห้องสอบ',
  'รูปแบบการสอบ',
  'ข้อกำหนดและนโยบาย',
  'ตรวจสอบและบันทึก',
];


const inputClass = 'h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-gray-100 disabled:text-gray-500';

interface ExamCreationWizardProps {
  editingExam?: ExamSession;
  initialDraft?: ExamDraftRecord;
  onClose: () => void;
  onSaved: (result: 'draft' | 'exam') => void;
}

const ToggleRow: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 hover:border-blue-200">
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
    <span className="min-w-0">
      <span className="block text-xs font-semibold text-gray-800">{label}</span>
      {description && <span className="mt-0.5 block text-[11px] leading-relaxed text-gray-500">{description}</span>}
    </span>
  </label>
);

const ErrorText: React.FC<{ message?: string }> = ({ message }) => message
  ? <p role="alert" className="mt-1 text-xs font-medium text-red-600">{message}</p>
  : null;

type WizardContext = ReturnType<typeof useApp>;
type WizardData = Pick<WizardContext, 'academicState' | 'courses' | 'examSessions' | 'roomReservations' |
  'studentDirectory' | 'students' | 'showToast'> & {
  currentTeacher: { id: string } | null;
  rooms: WizardContext['rooms'];
  saveTeacherExamDraft: (draft: ExamDraftRecord) => boolean | Promise<boolean>;
  createExamSession?: WizardContext['createExamSession'];
  updateExamSession?: WizardContext['updateExamSession'];
};

export function ExamCreationWizard(props: ExamCreationWizardProps) {
  const context = useApp();
  const now = useExamClock();
  const currentPeriod = useAcademicPeriod();
  return <ExamCreationWizardView {...props} now={now} currentPeriod={currentPeriod}
    data={{ ...context, rooms: context.rooms.filter(room => context.roomState.rooms.some(item => item.id === room.id)) }} />;
}

export function ExamCreationWizardView({ editingExam, initialDraft, onClose, onSaved, now, currentPeriod, data }:
  ExamCreationWizardProps & { now: Date; currentPeriod: ReturnType<typeof useAcademicPeriod>; data: WizardData }) {
  const { academicState, courses, currentTeacher, examSessions, roomReservations, studentDirectory, rooms, students,
    createExamSession, saveTeacherExamDraft, updateExamSession, showToast } = data;
  const [savingDraft, setSavingDraft] = useState(false);
  const [pendingQuestionCount, setPendingQuestionCount] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [policySubStep, setPolicySubStep] = useState(initialPolicySubStep);
  const [state, setState] = useState<ExamWizardState>(() => withQuestionPolicyDefaults(initialDraft?.state
    ? { ...structuredClone(initialDraft.state), examName: examNameSuffix(initialDraft.state.examType, initialDraft.state.examName), questionCount: initialDraft.state.questionCount ?? getExamQuestionCount() }
    : editingExam
      ? examWizardStateFromSession(editingExam)
      : createEmptyExamWizardState()));
  const [draftId] = useState(() => initialDraft?.id || `exam_draft_${crypto.randomUUID()}`);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingRoster, setPendingRoster] = useState(false);
  const [customNameOpen, setCustomNameOpen] = useState(Boolean(state.examName.trim()));
  const [confirmSectionChange, setConfirmSectionChange] = useState<{ courseId: string; sectionId?: string }>();
  const [extensionScope, setExtensionScope] = useState<number | null>(null);
  const [domainInput, setDomainInput] = useState('');
  const [resourceName, setResourceName] = useState('');
  const [resourceValue, setResourceValue] = useState('');
  const [resourceType, setResourceType] = useState<ExamResourceRule['type']>('website');
  const [resourceError, setResourceError] = useState('');

  const editingId = editingExam?.id || initialDraft?.editingExamId;
  const editingRecord = examSessions.find((exam) => exam.id === editingId);
  const originalSection = editingRecord && resolveWizardSection(examWizardStateFromSession(editingRecord), courses);
  const originalSemester = originalSection && parseCourseSemester(String(originalSection.semester));
  const period = editingId && originalSection && originalSemester
    ? { academicYear: originalSection.academicYear, semester: originalSemester } : currentPeriod;
  const availableCourses = filterWizardCourses(courses, currentTeacher?.id || '', period)
    .filter((course) => !editingId || course.id === editingRecord?.courseId);
  const selectedCourse = availableCourses.find((course) => course.id === state.courseId);
  const sectionOptions = sectionsForWizardCourse(availableCourses, state.courseId);
  const resolvedSection = state.sectionId ? resolveWizardSection(state, courses) : undefined;
  const selectedSection = sectionOptions.find((section) => section === resolvedSection);
  const selectedRoom = rooms.find((room) => room.id === state.roomId);
  const layoutForRoom = (room: NonNullable<typeof selectedRoom>) => editingRecord?.roomId === room.id ? editingRecord.layout : fullLayout(room);
  const layout = selectedRoom ? layoutForRoom(selectedRoom) : undefined;
  const resourceMeaning = getExamResourceMeaning(state.policy, state.format);
  const selectedResources = getSelectedExamResources(state.policy, state.format);
  const eligibleStudents = useMemo(() => resolveEligibleExamStudents(state, courses, students), [courses, state, students]);
  const durationMinutes = calculateExamDurationMinutes(state.startTime, state.endTime);
  const hasSchedule = validExamDate(state.examDate) && Boolean(durationMinutes);
  const roomOptions = hasSchedule ? rooms.filter((room) => {
    const proposed = { ...state, roomId: room.id, layout: layoutForRoom(room), adjustedMinutes: editingRecord?.adjustedMinutes,
      individualAdjustedMinutes: editingRecord?.individualAdjustedMinutes };
    if (editingRecord && sameExamReservation(editingRecord, proposed)) return true;
    return room.status === 'ready' && !findExamRoomConflict(roomReservations, { ...proposed, layout: editingRecord ? proposed.layout : undefined }, editingId);
  }) : [];
  const roomCapacity = selectedRoom ? availableExamSeats(selectedRoom, layout).length : 0;
  const editingStatus = editingRecord && getEffectiveExamStatus(editingRecord, now);

  const updateState = <K extends keyof ExamWizardState>(key: K, value: ExamWizardState[K]) => {
    setState((current) => {
      const next = { ...current, [key]: value };
      return key === 'questionCount' ? withQuestionPolicyDefaults(next) : next;
    });
    setErrors({});
  };

  const selectExamFormat = (format: ExamWizardState['format']) => {
    if (format !== state.format) setPolicySubStep((current) => Math.min(current, 2));
    updateState('format', format);
  };

  const updateCommonPolicy = (key: keyof ExamWizardState['policy']['common'], value: boolean) => {
    setState((current) => ({
      ...current,
      policy: { ...current.policy, common: { ...current.policy.common, [key]: value } },
    }));
  };

  function updateQuestion(number: number, patch: Partial<NonNullable<ExamWizardState['questionRequirements']>[number]>) {
    setState(current => {
      const entries = current.questionRequirements ?? [];
      const previous = entries.find(row => row.questionNumber === number);
      const updated = {
        questionNumber: number, fileCount: { mode: 'exact', count: 1 }, extensionMode: 'inherit_global',
        ...previous, ...patch,
      } satisfies NonNullable<ExamWizardState['questionRequirements']>[number];
      return { ...current, questionRequirements: previous
        ? entries.map(row => row.questionNumber === number ? updated : row)
        : [...entries, updated] };
    });
  }

  const updateFilePolicy = (key: keyof ExamWizardState['policy']['file'], value: boolean) => {
    setState((current) => ({
      ...current,
      policy: { ...current.policy, file: { ...current.policy.file, [key]: value } },
    }));
  };

  const updateOnlinePolicy = <K extends keyof ExamWizardState['policy']['online']>(
    key: K,
    value: ExamWizardState['policy']['online'][K],
  ) => {
    setState((current) => ({
      ...current,
      policy: { ...current.policy, online: { ...current.policy.online, [key]: value } },
    }));
  };

  const updateOfflinePolicy = <K extends keyof ExamWizardState['policy']['offline']>(
    key: K,
    value: ExamWizardState['policy']['offline'][K],
  ) => {
    setState((current) => ({
      ...current,
      policy: { ...current.policy, offline: { ...current.policy.offline, [key]: value } },
    }));
  };

  const environment = {
    courses,
    students,
    rooms,
    examSessions,
    roomReservations,
    academicPeriod: period,
    editingExamId: editingId,
  };

  const validate = () => {
    const problems = validateExamWizard({ ...state, layout }, environment);
    if (state.courseId && !selectedCourse) problems.courseId = 'กรุณาเลือกรายวิชาในภาคการศึกษาที่แสดง';
    if (!selectedSection) problems.sectionNo = 'กรุณาเลือกตอนเรียนที่ได้รับมอบหมายในภาคการศึกษาที่แสดง';
    return problems;
  };

  const stepErrorKeys = [
    ['courseId', 'sectionNo'],
    ['students'],
    ['examDate', 'time', 'roomId', 'conflict', 'capacity', 'layout'],
    [],
    ['questionCount', 'files', 'maxSizeMb', 'questions', 'onlinePolicy', 'offlinePolicy'],
    [],
  ];

  const validateControlPolicyStep = () => {
    if (state.format === 'online' && !['allowlist', 'blocklist'].includes(state.policy.online.resourceMode)) {
      return { onlinePolicy: 'กรุณาเลือกรูปแบบการควบคุมออนไลน์' };
    }
    if (state.format === 'offline' && state.policy.offline.localServerOnly && !state.policy.offline.localServerHost.trim()) {
      return { offlinePolicy: 'กรุณาระบุ Local Exam Server' };
    }
    return {};
  };

  const validateFilePolicyStep = () => {
    const fileErrors = Object.fromEntries(Object.entries(validate()).filter(([key]) => ['questionCount', 'files', 'maxSizeMb', 'questions'].includes(key)));
    if (!Object.keys(fileErrors).length) return true;
    setErrors(fileErrors);
    setPolicySubStep(1);
    return false;
  };

  const jumpPolicySubStep = (target: number) => {
    if (target > 1 && target > policySubStep && !validateFilePolicyStep()) return;
    if (policySubStep <= 2 && target > 2) {
      const policyErrors = validateControlPolicyStep();
      if (Object.keys(policyErrors).length) {
        setPolicySubStep(2);
        setErrors(policyErrors);
        return;
      }
    }
    setErrors({});
    setPolicySubStep(target);
  };

  const moveNext = () => {
    if (step === 1 && pendingRoster) { setErrors({ students: 'กรุณายืนยันรายชื่อหรือยกเลิกการนำเข้าก่อน' }); return; }
    if (step === 4 && !isFinalPolicySubStep(policySubStep)) {
      if (policySubStep === 1 && !validateFilePolicyStep()) return;
      if (policySubStep === 2) {
        const policyErrors = validateControlPolicyStep();
        if (Object.keys(policyErrors).length) {
          setErrors(policyErrors);
          return;
        }
      }
      setErrors({});
      setPolicySubStep((current) => getNextPolicySubStep(current));
      return;
    }
    const nextErrors = validate();
    const relevantErrors = Object.fromEntries(Object.entries(nextErrors).filter(([key]) => stepErrorKeys[step].includes(key)));
    if (Object.keys(relevantErrors).length) {
      if (relevantErrors.questions || relevantErrors.questionCount || relevantErrors.files || relevantErrors.maxSizeMb) setPolicySubStep(1);
      setErrors(relevantErrors);
      return;
    }
    setErrors({});
    setStep((current) => Math.min(current + 1, steps.length - 1));
  };

  const moveBack = () => {
    setPendingRoster(false);
    setErrors({});
    if (step === 4 && policySubStep > 0) {
      setPolicySubStep((current) => getPreviousPolicySubStep(current));
      return;
    }
    setStep((current) => Math.max(current - 1, 0));
  };

  const saveDraft = async () => {
    if (!currentTeacher || savingDraft) return;
    setSavingDraft(true);
    try {
    if (!await saveTeacherExamDraft({
        id: draftId,
        teacherId: currentTeacher.id,
        editingExamId: editingExam?.id || initialDraft?.editingExamId,
        updatedAt: new Date().toISOString(),
        state,
    })) return;
    showToast('บันทึกร่างแล้ว', 'คุณสามารถกลับมาแก้ไขและสร้างการสอบภายหลังได้', 'success');
    onSaved('draft');
    } finally { setSavingDraft(false); }
  };

  const createOrUpdateExam = async () => {
    if (!createExamSession || !updateExamSession) return;
    const nextErrors = validate();
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      const firstError = Object.keys(nextErrors)[0];
      const targetStep = stepErrorKeys.findIndex((keys) => keys.includes(firstError));
      if (targetStep >= 0) setStep(targetStep);
      if (['questionCount', 'files', 'maxSizeMb', 'questions'].includes(firstError)) setPolicySubStep(1);
      showToast('ยังสร้างการสอบไม่ได้', Object.values(nextErrors)[0], 'error');
      return;
    }

    const editingId = editingExam?.id || initialDraft?.editingExamId;
    const existing = examSessions.find((exam) => exam.id === editingId);
    if (existing && !canEditExamSetup(existing, new Date())) {
      showToast('ไม่สามารถแก้ไขการสอบได้', 'การสอบที่กำลังดำเนินการหรือเสร็จสิ้นแล้วไม่อนุญาตให้แก้ไขข้อมูลหลัก', 'error');
      return;
    }
    const payload = examWizardToSession({ ...state, layout }, existing?.status || 'upcoming');
    const saved = editingId ? await updateExamSession(editingId, payload) : createExamSession(payload);
    if (!saved) return;
    try { removeExamDraft(draftId); } catch {
      showToast('ยังมีร่างเดิมอยู่', 'กรุณาตรวจสอบรายการสอบก่อนสร้างซ้ำ', 'warning');
    }
    onSaved('exam');
  };

  const addAllowedDomain = () => {
    const normalized = normalizeResourceValue(domainInput, 'website');
    if (!normalized) {
      setErrors({ onlinePolicy: 'รูปแบบโดเมนไม่ถูกต้อง เช่น docs.python.org' });
      return;
    }
    updateOnlinePolicy('allowedDomains', Array.from(new Set([...state.policy.online.allowedDomains, normalized])));
    setDomainInput('');
    setErrors({});
  };

  const togglePresetResource = (rule: ExamResourceRule) => {
    const exists = selectedResources.some((resource) => resource.id === rule.id);
    setState((current) => ({
      ...current,
      policy: setSelectedExamResources(current.policy, current.format, exists
        ? getSelectedExamResources(current.policy, current.format).filter((resource) => resource.id !== rule.id)
        : [...getSelectedExamResources(current.policy, current.format), rule]),
    }));
  };

  const addCustomResource = () => {
    const result = createResourceRule(resourceName, resourceType, resourceValue);
    const rule = result.rule;
    if (!rule) {
      setResourceError(result.error || 'ข้อมูลไม่ถูกต้อง');
      return;
    }
    setState((current) => ({
      ...current,
      policy: setSelectedExamResources(current.policy, current.format, [...getSelectedExamResources(current.policy, current.format), rule]),
    }));
    setResourceName('');
    setResourceValue('');
    setResourceError('');
  };

  const applyRecommendedPolicy = () => {
    setState((current) => ({ ...current, policy: applyRecommendedExamResources(current.policy, current.format) }));
    showToast('ใช้ชุดแนะนำแล้ว', resourceMeaning === 'allowed' ? 'เพิ่มเอกสารอ้างอิงที่อนุญาตแบบจำลอง' : 'เพิ่มทรัพยากรที่บล็อกแบบจำลอง', 'info');
  };

  const applySectionChange = (courseId: string, sectionId?: string) => {
    const section = sectionsForWizardCourse(availableCourses, courseId).find((item) => sectionIdOf(courseId, item) === sectionId);
    setState((current) => ({
      ...current, courseId, sectionId, sectionNo: section?.sectionNo || '', importedStudentIds: undefined, participantMode: 'all',
    }));
    setErrors({});
    setPendingRoster(false);
    setConfirmSectionChange(undefined);
  };

  const changeSection = (courseId: string, sectionId?: string) => {
    if (state.importedStudentIds?.length) setConfirmSectionChange({ courseId, sectionId });
    else applySectionChange(courseId, sectionId);
  };

  const renderStep = () => {
    if (step === 0) return (
      <div className="space-y-5">
        <div><h2 className="text-lg font-bold text-gray-900">ข้อมูลการสอบ</h2><p className="text-xs text-gray-500">เลือกรายวิชาและ Section ที่คุณได้รับมอบหมายเท่านั้น</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-gray-700">รายวิชา *
            <select value={selectedCourse?.id || ''} disabled={Boolean(editingId)} onChange={(event) => changeSection(event.target.value)} className={`${inputClass} mt-1`}>
              <option value="">เลือกรายวิชา</option>
              {availableCourses.map((course) => <option key={course.id} value={course.id}>{course.courseCode} — {course.courseName}</option>)}
            </select><ErrorText message={errors.courseId} />
          </label>
          <label className="text-xs font-semibold text-gray-700">Section *
            <select value={selectedSection ? sectionIdOf(state.courseId, selectedSection) : ''} disabled={!selectedCourse} onChange={(event) => changeSection(state.courseId, event.target.value || undefined)} className={`${inputClass} mt-1`}>
              <option value="">เลือก Section</option>
              {sectionOptions.map((section) => <option key={section.id || section.sectionNo} value={sectionIdOf(state.courseId, section)}>ตอนเรียน {section.sectionNo}</option>)}
            </select><ErrorText message={errors.sectionNo} />
          </label>
          <label className="text-xs font-semibold text-gray-700">ประเภทการสอบ
            <select value={state.examType} onChange={(event) => updateState('examType', event.target.value as ExamType)} className={`${inputClass} mt-1`}>
              {Object.entries(examTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="sm:col-span-2">
            {customNameOpen ? (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-700">ชื่อเพิ่มเติม (ไม่บังคับ)
                  <input autoFocus value={state.examName} placeholder="เช่น ครั้งที่ 1" onChange={(event) => updateState('examName', event.target.value)} className={`${inputClass} mt-1`} />
                </label>
                <p className="break-words text-sm text-gray-700">ชื่อที่จะแสดง: <strong>{wizardExamName(state)}</strong></p>
                <button type="button" onClick={() => { updateState('examName', ''); setCustomNameOpen(false); }} className="text-xs font-semibold text-blue-700 hover:underline">ใช้ชื่อตามประเภทการสอบ</button>
              </div>
            ) : (
              <button type="button" onClick={() => setCustomNameOpen(true)} className="rounded-xl border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">เพิ่มชื่อต่อท้ายประเภทการสอบ</button>
            )}
          </div>
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600">
            <span className="font-semibold text-gray-800">ภาคการศึกษา / ปีการศึกษา</span>
            <p className="mt-2">{formatSemester(period.semester)} · ปีการศึกษา {period.academicYear}</p>
            {!availableCourses.length && <p role="status" className="mt-1 text-amber-800">{editingId ? "ไม่พบตอนเรียนเดิมที่แก้ไขได้" : "ไม่มีรายวิชาที่ได้รับมอบหมายในภาคการศึกษานี้"}</p>}
            {state.sectionNo && !selectedSection && <p className="mt-1 text-amber-800">เลือกตอนเรียนอีกครั้งเพื่อยืนยันความสัมพันธ์ของร่าง</p>}
          </div>
        </div>
      </div>
    );

    if (step === 1) return (
      <ExamParticipants directory={studentDirectory} eligible={resolveEligibleExamStudents({ ...state, importedStudentIds: undefined }, courses, students)}
        participants={eligibleStudents} academic={academicState} mode={state.participantMode || (state.importedStudentIds ? "import" : "all")}
        selected={state.importedStudentIds} pending={pendingRoster} error={errors.students} onPending={setPendingRoster}
        onChange={(participantMode, importedStudentIds) => {
          setState((current) => ({ ...current, participantMode, importedStudentIds }));
          setErrors({});
        }} />
    );

    if (step === 2) return (
      <div className="space-y-5">
        <div><h2 className="text-lg font-bold text-gray-900">วันเวลาและห้องสอบ</h2><p className="text-xs text-gray-500">ระบบตรวจช่วงเวลาซ้อนและความจุห้องจาก ExamRoom ที่ผู้ดูแลระบบเปิดไว้</p></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-xs font-semibold text-gray-700">วันที่สอบ *<input type="date" value={state.examDate} onChange={(event) => updateState('examDate', event.target.value)} className={`${inputClass} mt-1`} /><ErrorText message={errors.examDate} /></label>
          <label className="text-xs font-semibold text-gray-700">เวลาเริ่ม *<input type="time" value={state.startTime} onChange={(event) => updateState('startTime', event.target.value)} className={`${inputClass} mt-1`} /></label>
          <label className="text-xs font-semibold text-gray-700">เวลาสิ้นสุด *<input type="time" value={state.endTime} onChange={(event) => updateState('endTime', event.target.value)} className={`${inputClass} mt-1`} /><ErrorText message={errors.time} /></label>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900"><Clock className="mr-2 inline h-4 w-4" />{durationMinutes ? `${state.startTime} - ${state.endTime} • ระยะเวลา ${Math.floor(durationMinutes / 60) ? `${Math.floor(durationMinutes / 60)} ชั่วโมง ` : ''}${durationMinutes % 60 ? `${durationMinutes % 60} นาที` : ''}` : 'กรุณากำหนดเวลาเริ่มและสิ้นสุดให้ถูกต้อง'}</div>
        <label className="block text-xs font-semibold text-gray-700">ห้องสอบ *
          <select value={roomOptions.some((room) => room.id === state.roomId) ? state.roomId : ""}
            disabled={!hasSchedule || !roomOptions.length} onChange={(event) => updateState("roomId", event.target.value)}
            className={inputClass + " mt-1"}>
            <option value="">เลือกห้องสอบ</option>
            {roomOptions.map((room) => {
              const capacity = availableExamSeats(room, layoutForRoom(room)).length;
              return <option key={room.id} value={room.id} disabled={capacity < eligibleStudents.length}>
                {room.labName} — พร้อมสอบ {capacity} เครื่อง{capacity < eligibleStudents.length ? " · จำนวนเครื่องไม่เพียงพอ" : ""}
              </option>;
            })}
          </select>
        </label>
        {!hasSchedule && <p className="text-sm text-gray-600">ระบุวันที่และเวลาที่ถูกต้องเพื่อดูห้องที่ว่าง</p>}
        {hasSchedule && !roomOptions.some((room) => availableExamSeats(room, layoutForRoom(room)).length >= eligibleStudents.length) &&
          <p role="status" className="text-sm text-amber-800">ไม่มีห้องสอบที่ว่างและรองรับผู้เข้าสอบในช่วงเวลานี้</p>}
        {hasSchedule && selectedRoom && !roomOptions.includes(selectedRoom) &&
          <ErrorText message={"ห้อง " + selectedRoom.labName + " ที่เลือกไว้ใช้ในช่วงเวลานี้ไม่ได้ กรุณาเลือกใหม่"} />}
        {selectedRoom && <div className="rounded-xl border border-gray-200 bg-slate-50 p-4 text-sm">
          <p className="font-bold"><MapPin className="mr-1 inline h-4 w-4 text-blue-600" />{selectedRoom.labName} · ชั้น {selectedRoom.floor}</p>
          <p className="mt-1">{getExamRoomCapacity(selectedRoom)} ที่นั่งจริง · พร้อมสอบ {roomCapacity} เครื่อง · ผู้เข้าสอบ {eligibleStudents.length} คน</p>
          <p className="mt-1 text-xs text-gray-600">{editingId ? formatExamArea(layout) : "เริ่มต้นจองทั้งห้องและจัดที่นั่งอัตโนมัติ"}</p>
        </div>}
        <ErrorText message={errors.roomId || errors.conflict || errors.layout || errors.capacity ||
          (selectedRoom && roomCapacity < eligibleStudents.length ? "จำนวนที่นั่งไม่เพียงพอสำหรับผู้เข้าสอบ" : undefined)} />
      </div>
    );

    if (step === 3) return (
      <div className="space-y-5">
        <div><h2 className="text-lg font-bold text-gray-900">รูปแบบการสอบ</h2><p className="text-xs text-gray-500">เป็นการตั้งค่า frontend เท่านั้น ยังไม่มีการควบคุมเครือข่ายจริง</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <button type="button" onClick={() => selectExamFormat('online')} className={`rounded-2xl border p-5 text-left transition-all ${state.format === 'online' ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500/20' : 'border-gray-200 bg-white hover:border-blue-300'}`}><Globe2 className="h-7 w-7 text-blue-600" /><h3 className="mt-3 font-bold text-gray-900">ออนไลน์</h3><p className="mt-1 text-xs leading-relaxed text-gray-600">เชื่อมต่อระบบส่วนกลาง และกำหนดรายการเว็บไซต์/โปรแกรมตาม Policy</p>{state.format === 'online' && <CheckCircle2 className="mt-3 h-5 w-5 text-blue-600" />}</button>
          <button type="button" onClick={() => selectExamFormat('offline')} className={`rounded-2xl border p-5 text-left transition-all ${state.format === 'offline' ? 'border-purple-500 bg-purple-50 ring-2 ring-purple-500/20' : 'border-gray-200 bg-white hover:border-purple-300'}`}><WifiOff className="h-7 w-7 text-purple-600" /><h3 className="mt-3 font-bold text-gray-900">ออฟไลน์</h3><p className="mt-1 text-xs leading-relaxed text-gray-600">ใช้เครือข่ายและ Local Exam Server ภายในห้องสอบ โดยไม่ใช้งานอินเทอร์เน็ต</p>{state.format === 'offline' && <CheckCircle2 className="mt-3 h-5 w-5 text-purple-600" />}</button>
        </div>
      </div>
    );

    if (step === 4) {
      const groupedResources = Object.entries(recommendedBlockedResources.reduce<Record<string, ExamResourceRule[]>>((groups, rule) => {
        const category = rule.category || 'อื่น ๆ';
        groups[category] = [...(groups[category] || []), rule];
        return groups;
      }, {}));
      const commonPolicyRows: Array<[keyof ExamWizardState['policy']['common'], string]> = [
        ['requireRegisteredDevice', 'ต้องใช้เครื่องที่ลงทะเบียน'], ['requireAgent', 'ต้องตรวจ Agent ก่อนเริ่มสอบ'], ['requireFaceBeforeExam', 'ตรวจใบหน้าก่อนเข้าสอบ'], ['requirePeriodicFaceCheck', 'ตรวจใบหน้าระหว่างสอบ'], ['preventDuplicateSession', 'ป้องกันการเข้าสอบซ้ำ'], ['blockUsbStorage', 'ป้องกัน USB Storage'], ['logViolations', 'บันทึกเหตุการณ์ผิดปกติ'],
      ];
      const filePolicyRows: Array<[keyof ExamWizardState['policy']['file'], string]> = [
        ['requireExamWorkspace', 'ไฟล์ต้องมาจาก Exam Workspace'], ['requireDeviceSignature', 'ต้องผ่าน Device Signature'], ['lockAfterFinalSubmit', 'ล็อก Submission หลังส่งขั้นสุดท้าย'], ['blockExternalStorageSource', 'ไม่อนุญาตอัปโหลดจาก External Storage'],
      ];
      return <div className={`space-y-5 [&>section]:hidden ${policySubStep === 0 ? '[&>section:nth-of-type(1)]:block' : policySubStep === 1 ? '[&>section:nth-of-type(2)]:block' : policySubStep === 2 ? '[&>section:nth-of-type(4)]:block' : '[&>section:nth-of-type(3)]:block'}`}>
        <div><h2 className="text-lg font-bold text-gray-900">ข้อกำหนดและนโยบาย</h2><p className="text-xs text-gray-500">นโยบายนี้จะถูกใช้โดย SecureLab Agent เมื่อเชื่อมต่อระบบจริง ปัจจุบันเป็น configuration mock เท่านั้น</p></div>
        <nav aria-label="ขั้นย่อยข้อกำหนดและนโยบาย" className="rounded-xl border border-blue-100 bg-blue-50/60 p-3">
          <div className="flex items-center justify-between gap-3"><p className="text-xs font-bold text-blue-900">ขั้นย่อย {policySubStep + 1} จาก {policySubSteps.length}</p><p className="text-[11px] font-medium text-blue-700">{getPolicySubStepLabel(policySubStep, state.format)}</p></div>
          <ol className="mt-3 grid grid-cols-4 gap-1.5">{policySubSteps.map((label, index) => <li key={label} className="min-w-0"><button type="button" onClick={() => jumpPolicySubStep(index)} aria-label={`ขั้นย่อย ${index + 1} ${getPolicySubStepLabel(index, state.format)}`} aria-current={index === policySubStep ? 'step' : undefined} className={`flex min-h-9 w-full items-center justify-center gap-1 rounded-lg border px-1.5 text-[10px] font-semibold transition-colors ${index === policySubStep ? 'border-blue-500 bg-white text-blue-700 shadow-sm' : index < policySubStep ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-blue-100 bg-white/60 text-gray-500'}`}><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${index === policySubStep ? 'bg-blue-600 text-white' : index < policySubStep ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500'}`}>{index < policySubStep ? <Check className="h-3 w-3" /> : index + 1}</span><span className="hidden truncate sm:inline">{getPolicySubStepLabel(index, state.format)}</span></button></li>)}</ol>
        </nav>
        <section className="rounded-2xl border border-gray-200 bg-gray-50 p-4"><h3 className="flex items-center gap-2 text-sm font-bold text-gray-900"><ShieldCheck className="h-5 w-5 text-blue-600" />A. การยืนยันตัวตนและเครื่อง</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{commonPolicyRows.map(([key, label]) => <ToggleRow key={key} label={label} checked={state.policy.common[key]} onChange={(value) => updateCommonPolicy(key, value)} />)}</div></section>
        <section className="rounded-2xl border border-gray-200 bg-gray-50 p-4"><h3 className="flex items-center gap-2 text-sm font-bold text-gray-900"><FileArchive className="h-5 w-5 text-emerald-600" />B. การส่งไฟล์คำตอบ</h3>
          <label className="mt-3 block text-xs font-semibold text-gray-700 sm:max-w-xs">จำนวนข้อสอบ *
            <input type="number" required min={1} step={1} value={state.questionCount || ''} onChange={(event) => {
              const count = Number(event.target.value);
              if (validPositiveCount(count) && state.questionRequirements?.some((row) => row.questionNumber > count)) {
                setPendingQuestionCount(count);
              } else updateState('questionCount', count);
            }} className={`${inputClass} mt-1`} />
            <ErrorText message={errors.questionCount} />
          </label>
          <section className="mt-3 space-y-2">
            <h4 className="text-sm font-semibold">ประเภทไฟล์ที่อนุญาตโดยรวม</h4>
            {!(state.extensionMode === undefined && state.questionRequirements?.length) && <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={state.extensionMode === 'allow_all'} onChange={event =>
                updateState('extensionMode', event.target.checked ? 'allow_all' : 'allow_list')} />อนุญาตทุกประเภทไฟล์
            </label>}
            <p className="text-xs text-slate-600">เมื่อเลือกแล้ว ระบบจะไม่จำกัดนามสกุลไฟล์โดยรวม แต่ยังสามารถกำหนดประเภทไฟล์แยกรายข้อได้</p>
            {state.extensionMode === 'allow_all' ? <p className="text-sm font-semibold">อนุญาตทุกนามสกุลไฟล์</p> : <>
              <p className="text-xs">ประเภทไฟล์ที่เลือก ({state.acceptedExtensions.length})</p>
              <div className="flex max-h-14 flex-wrap gap-2 overflow-hidden">{state.acceptedExtensions.map(ext =>
                <span key={ext} className="rounded-full bg-blue-50 px-2 py-1 font-mono text-xs">{ext}</span>)}</div>
              <button type="button" className="rounded-xl border px-3 py-2 text-xs font-semibold" onClick={() => setExtensionScope(0)}>กำหนดประเภทไฟล์</button>
            </>}
          </section>
          <ErrorText message={errors.files} />
          <label className="mt-3 block text-xs font-semibold text-gray-700">ขนาดไฟล์สูงสุด (MB)<input type="number" min="1" max="500" value={state.maxSizeMb} onChange={event => updateState('maxSizeMb', Number(event.target.value))} className={`${inputClass} mt-1 sm:max-w-xs`} /></label>
          <ErrorText message={errors.maxSizeMb} />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{filePolicyRows.map(([key, label]) => <ToggleRow key={key} label={label} checked={state.policy.file[key]} onChange={value => updateFilePolicy(key, value)} />)}</div>
          {state.extensionMode === undefined && state.questionRequirements?.length ? <>
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
              ข้อสอบนี้ใช้เงื่อนไขการส่งไฟล์รายข้อแบบเดิม ระบบจะบันทึกการแก้ไขตามรูปแบบเดิมเพื่อรักษากติกาของข้อสอบ
            </p>
            <QuestionSubmissionFields state={state} onChange={entries => updateState('questionRequirements', entries)} />
          </> :
            <section className="mt-4 space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={state.questionPolicyEnabled === true}
                onChange={event => {
                  const checked = event.target.checked;
                  setState(current => withQuestionPolicyDefaults({ ...current, extensionMode: current.extensionMode ?? 'allow_list', questionPolicyEnabled: checked }));
                }} />กำหนดเงื่อนไขการส่งไฟล์แยกรายข้อ</label>
              {state.questionPolicyEnabled && Array.from({ length: getExamQuestionCount(state.questionCount) }, (_, index) => {
                const number = index + 1;
                const row = state.questionRequirements?.find(item => item.questionNumber === number);
                const mode = questionExtensionMode(row);
                const effective = resolveQuestionPolicy({ questionCount: state.questionCount, fileRequirements: state }, number);
                return <div key={number} className="flex flex-wrap items-center gap-3 rounded-xl border p-3 text-xs">
                  <strong>ข้อที่ {number}</strong>
                  <label>จำนวนไฟล์ <input type="number" min="1" step="1" value={row?.fileCount?.count ?? 1}
                    className="w-20 rounded-lg border px-2 py-1" onChange={event => {
                      const count = Number(event.target.value);
                      updateQuestion(number, { fileCount: { mode: 'exact', count } });
                    }} /></label>
                  <fieldset className="flex flex-wrap gap-x-3 gap-y-1">
                    <legend className="sr-only">{`ประเภทไฟล์ ข้อที่ ${number}`}</legend>
                    {(['inherit_global', 'custom_allow_list'] as const).map(option => <label key={option} className="flex items-center gap-1">
                      <input type="radio" name={`question-extension-${number}`} value={option} checked={mode === option}
                        onChange={() => updateQuestion(number, { extensionMode: option })} />{questionExtensionModeLabels[option]}
                    </label>)}
                  </fieldset>
                  <span className="min-w-0 flex-1 break-words">{mode === 'inherit_global'
                    ? effective.allowAll ? 'อนุญาตทุกนามสกุลไฟล์' : effective.extensions.join(', ') || 'ยังไม่ได้กำหนดประเภทไฟล์โดยรวม'
                    : row?.allowedExtensions?.join(', ') || 'ยังไม่ได้เลือกประเภทไฟล์'}</span>
                  {mode === 'custom_allow_list' && <button type="button" className="rounded-xl border px-3 py-2 font-semibold"
                    aria-label={`กำหนดประเภทไฟล์ ข้อที่ ${number}`} onClick={() => setExtensionScope(number)}>กำหนดประเภทไฟล์</button>}
                </div>;
              })}
            </section>}
          {extensionScope !== null && <FileExtensionSelectorDialog question={extensionScope || undefined}
            value={extensionScope ? state.questionRequirements?.find(row => row.questionNumber === extensionScope)?.allowedExtensions ?? [] : state.acceptedExtensions}
            allowed={extensionScope && state.extensionMode !== 'allow_all' ? state.acceptedExtensions : undefined}
            onClose={() => setExtensionScope(null)} onSave={value => {
              if (extensionScope) updateQuestion(extensionScope, { allowedExtensions: value });
              else updateState('acceptedExtensions', value);
              setExtensionScope(null);
            }} />}
          {state.extensionMode && state.questionPolicyEnabled && <ErrorText message={questionPolicyError({ questionCount: state.questionCount, fileRequirements: state })} />}
        </section>
        <section className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900"><Laptop className="h-5 w-5 text-orange-600" />D. {resourceMeaning === 'allowed' ? 'ทรัพยากรที่อนุญาตในการสอบ' : 'ทรัพยากรที่ไม่อนุญาตในการสอบ'}</h3>
            <button type="button" onClick={applyRecommendedPolicy} className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">ใช้ชุดแนะนำ</button>
          </div>
          <p className="mt-2 text-xs font-medium text-gray-700">{resourceMeaning === 'allowed' ? 'เลือกทรัพยากรที่อนุญาต: เฉพาะรายการที่เลือกจะสามารถใช้งานได้' : 'เลือกทรัพยากรที่ต้องการบล็อก: รายการที่เลือกจะถูกบล็อก ส่วนรายการอื่นใช้งานได้ตามนโยบายหลัก'}</p>
          {state.format === 'offline' && <p className="mt-1 text-[11px] text-gray-500">รายการนี้เป็นข้อจำกัดเพิ่มเติมจากนโยบายเครือข่ายออฟไลน์</p>}
          {state.format === 'online' && state.policy.online.resourceMode === 'allowlist' && Boolean(state.policy.online.blockedResources.length) && <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">รายการบล็อกที่เคยบันทึกไว้ยังคงอยู่ตามเดิม ไม่ถูกเปลี่ยนเป็นรายการอนุญาต</p>}
          <div className="mt-4 space-y-3">{groupedResources.map(([category, resources]) => <div key={category}>
            <p className="text-[10px] font-bold tracking-wide text-gray-500">{examResourceCategoryLabels[category] || category}</p>
            <div className="mt-2 flex flex-wrap gap-2">{resources.map((rule) => {
              const selected = selectedResources.some((item) => item.id === rule.id);
              return <button key={rule.id} type="button" aria-pressed={selected} onClick={() => togglePresetResource(rule)} className={`rounded-full border px-3 py-1.5 text-xs ${selected ? resourceMeaning === 'allowed' ? 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-800' : 'border-red-300 bg-red-50 font-semibold text-red-700' : 'border-gray-300 bg-white text-gray-600'}`}>
                {selected && <Check className="mr-1 inline h-3 w-3" />}{rule.name}{selected && <span className="ml-1">• {resourceMeaning === 'allowed' ? 'อนุญาต' : 'บล็อก'}</span>}
              </button>;
            })}</div>
          </div>)}</div>
          {selectedResources.some((rule) => !recommendedBlockedResources.some((preset) => preset.id === rule.id)) && <div className="mt-4 flex flex-wrap gap-2">{selectedResources.filter((rule) => !recommendedBlockedResources.some((preset) => preset.id === rule.id)).map((rule) => <button key={rule.id} type="button" onClick={() => togglePresetResource(rule)} className="max-w-full break-all rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-800" aria-label={`ลบ ${rule.name}`}>{rule.name} ({rule.value}) • {resourceMeaning === 'allowed' ? 'อนุญาต' : 'บล็อก'} <X className="inline h-3 w-3" /></button>)}</div>}
          {state.format === 'online' && state.policy.online.resourceMode === 'allowlist' && <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/40 p-3">
            <p className="text-xs font-semibold text-blue-900">เว็บไซต์ที่อนุญาตโดยโดเมน</p>
            <div className="mt-2 flex flex-wrap gap-2">{state.policy.online.allowedDomains.map((domain) => <span key={domain} className="inline-flex max-w-full items-center gap-1 break-all rounded-full border border-blue-200 bg-white px-3 py-1 text-xs text-blue-700">{domain}<button type="button" onClick={() => updateOnlinePolicy('allowedDomains', state.policy.online.allowedDomains.filter((item) => item !== domain))} aria-label={`ลบ ${domain}`}><X className="h-3 w-3" /></button></span>)}</div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row"><input value={domainInput} onChange={(event) => setDomainInput(event.target.value)} placeholder="docs.python.org" className={inputClass} /><button type="button" onClick={addAllowedDomain} className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white">+ เพิ่มโดเมน</button></div>
            <ErrorText message={errors.onlinePolicy} />
          </div>}
          <div className="mt-4 rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-xs font-semibold text-gray-800">เพิ่มเว็บไซต์ เว็บแอป หรือโปรแกรมที่{resourceMeaning === 'allowed' ? 'อนุญาต' : 'บล็อก'}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_130px_1fr_auto]"><input value={resourceName} onChange={(event) => setResourceName(event.target.value)} placeholder="ชื่อเว็บไซต์ / โปรแกรม" className={inputClass} /><select value={resourceType} onChange={(event) => setResourceType(event.target.value as ExamResourceRule['type'])} className={inputClass}><option value="website">เว็บไซต์</option><option value="web_app">เว็บแอป</option><option value="application">โปรแกรม</option></select><input value={resourceValue} onChange={(event) => setResourceValue(event.target.value)} placeholder={resourceType === 'application' ? 'ชื่อโปรแกรม' : 'docs.python.org'} className={inputClass} /><button type="button" onClick={addCustomResource} className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white"><Plus className="mr-1 inline h-4 w-4" />เพิ่ม</button></div>
            {resourceError && <p role="alert" className="mt-2 text-xs text-red-600">{resourceError}</p>}
          </div>
        </section>
        {state.format === 'online' ? <section className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-blue-950"><Globe2 className="h-5 w-5" />C. การตั้งค่านโยบายออนไลน์</h3>
          <p className="mt-2 text-xs text-blue-800">กำหนดรูปแบบการควบคุมก่อน จากนั้นเลือกเว็บไซต์ แอป และทรัพยากรในขั้นถัดไป</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button type="button" aria-pressed={state.policy.online.resourceMode === 'allowlist'} onClick={() => updateOnlinePolicy('resourceMode', 'allowlist')} className={`rounded-xl border p-3 text-left text-xs ${state.policy.online.resourceMode === 'allowlist' ? 'border-blue-500 bg-white ring-2 ring-blue-500/20' : 'border-gray-200 bg-white'}`}><strong>Allowlist — แนะนำ</strong><span className="mt-1 block text-gray-600">อนุญาตเฉพาะเว็บไซต์ / แอป / ทรัพยากรที่กำหนด</span></button>
            {editingRecord?.policy?.online.resourceMode === 'blocklist' && <button type="button" aria-pressed={state.policy.online.resourceMode === 'blocklist'} onClick={() => updateOnlinePolicy('resourceMode', 'blocklist')} className={`rounded-xl border p-3 text-left text-xs ${state.policy.online.resourceMode === 'blocklist' ? 'border-blue-500 bg-white ring-2 ring-blue-500/20' : 'border-gray-200 bg-white'}`}><strong>Blocklist</strong><span className="mt-1 block text-gray-600">อนุญาตการใช้งานทั่วไป แต่บล็อกรายการที่กำหนด</span></button>}
          </div>
          <ErrorText message={errors.onlinePolicy} />
          <p className="mt-3 text-[11px] text-gray-600">รายการทรัพยากรของแต่ละโหมดจะถูกเก็บแยกกัน การเปลี่ยนโหมดไม่ลบรายการที่เคยเลือก</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <ToggleRow label="ป้องกันโปรแกรมที่ไม่ได้รับอนุญาต" checked={state.policy.online.blockUnknownApplications} onChange={(value) => updateOnlinePolicy('blockUnknownApplications', value)} />
            <ToggleRow label="จำกัดเว็บเบราว์เซอร์" checked={state.policy.online.restrictBrowser} onChange={(value) => updateOnlinePolicy('restrictBrowser', value)} />
          </div>
          <p className="mt-4 text-xs font-semibold text-gray-800">การบล็อกทั้งหมวด (มีผลก่อนรายการเฉพาะ)</p>
          <p className="mt-1 text-[11px] text-gray-600">ถ้าเปิดใช้การบล็อกทั้งหมวด รายการในหมวดนั้นที่เลือกในขั้นทรัพยากรจะไม่เป็นข้อยกเว้น</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <ToggleRow label="บล็อกโปรแกรมสื่อสารทั้งหมด" checked={state.policy.online.blockCommunicationApps} onChange={(value) => updateOnlinePolicy('blockCommunicationApps', value)} />
            <ToggleRow label="บล็อกโปรแกรมควบคุมระยะไกลทั้งหมด" checked={state.policy.online.blockRemoteDesktop} onChange={(value) => updateOnlinePolicy('blockRemoteDesktop', value)} />
          </div>
        </section> : <section className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-purple-950"><WifiOff className="h-5 w-5" />C. การตั้งค่านโยบายออฟไลน์</h3>
          <p className="mt-2 text-xs text-purple-800">กำหนดว่าเครื่องสอบเชื่อมต่ออะไรได้บ้างระหว่างการสอบแบบออฟไลน์</p>
          <label className="mt-3 block text-xs font-semibold text-gray-700">Local Exam Server<input value={state.policy.offline.localServerHost} onChange={(event) => updateOfflinePolicy('localServerHost', event.target.value)} className={`${inputClass} mt-1 sm:max-w-sm`} /></label>
          <ErrorText message={errors.offlinePolicy} />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{([['blockInternet', 'ปิดการเข้าถึง Internet'], ['localServerOnly', 'อนุญาตเฉพาะ Local Exam Server'], ['isolateClients', 'ป้องกันเครื่องนักศึกษาสื่อสารกันโดยตรง'], ['blockSsh', 'ปิด SSH'], ['blockSmb', 'ปิด SMB / File Sharing'], ['blockFtp', 'ปิด FTP'], ['blockScp', 'ปิด SCP'], ['blockRemoteDesktop', 'ปิด Remote Desktop'], ['blockExternalNetwork', 'ปิดการเข้าถึงเครือข่ายภายนอก']] as Array<[keyof ExamWizardState['policy']['offline'], string]>).map(([key, label]) => key !== 'localServerHost' ? <ToggleRow key={key} label={label} checked={state.policy.offline[key] as boolean} onChange={(value) => updateOfflinePolicy(key, value)} /> : null)}</div>
        </section>}
      </div>;
    }

    return <div className="space-y-5">
      <div><h2 className="text-lg font-bold text-gray-900">ตรวจสอบและบันทึก</h2><p className="text-xs text-gray-500">ตรวจสอบข้อมูลทั้งหมดก่อนบันทึกลง ExamSession</p></div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4">
          <h3 className="font-bold text-gray-900">ข้อมูลการสอบ</h3>
          <dl className="mt-3 grid grid-cols-[110px_minmax(0,1fr)] gap-y-2 text-xs"><dt className="text-gray-500">รายวิชา</dt><dd className="break-words font-semibold">{selectedCourse?.courseCode} {selectedCourse?.courseName}</dd><dt className="text-gray-500">ตอนเรียน</dt><dd>{state.sectionNo} · {formatSemester(period.semester)} · ปีการศึกษา {period.academicYear}</dd><dt className="text-gray-500">ชื่อการสอบ</dt><dd className="break-words">{wizardExamName(state)}</dd><dt className="text-gray-500">จำนวนข้อสอบ</dt><dd>{state.questionCount} ข้อ</dd><dt className="text-gray-500">ประเภท</dt><dd>{examTypeLabels[state.examType]}</dd><dt className="text-gray-500">วันที่</dt><dd>{state.examDate}</dd><dt className="text-gray-500">เวลา</dt><dd>{state.startTime} - {state.endTime} ({durationMinutes || 0} นาที)</dd><dt className="text-gray-500">ห้อง</dt><dd>{selectedRoom?.labName} • ชั้น {selectedRoom?.floor}</dd><dt className="text-gray-500">พื้นที่สอบ</dt><dd>{editingId ? formatExamArea(layout) : "จองทั้งห้อง · " + formatExamArea(layout)}</dd><dt className="text-gray-500">ผู้เข้าสอบ</dt><dd>{eligibleStudents.length} คน · พร้อมสอบ {roomCapacity} เครื่อง</dd><dt className="text-gray-500">รูปแบบ</dt><dd className="font-semibold">{state.format === 'online' ? 'ออนไลน์' : 'ออฟไลน์'}</dd></dl>
        {state.questionPolicyEnabled !== false && state.questionRequirements !== undefined && <div className="mt-4">
          {!editingId && <p className="mt-2 text-xs text-gray-600">ปรับพื้นที่จัดสอบได้จากหน้าจัดการสอบหลังบันทึก</p>}
          <details className="my-3">
            <summary className="cursor-pointer text-xs font-semibold text-blue-700">ดูรายชื่อผู้มีสิทธิ์สอบ</summary>
            <ExamParticipantRoster students={eligibleStudents} academic={academicState} />
          </details>
          <QuestionRequirementsTable exam={{ questionCount: state.questionCount, fileRequirements: state }} />
        </div>}
        </section>
        <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4">
          <h3 className="font-bold text-gray-900">นโยบายหลัก</h3>
          <dl className="mt-3 grid grid-cols-[110px_minmax(0,1fr)] gap-y-2 text-xs"><dt className="text-gray-500">เครื่องลงทะเบียน</dt><dd>{state.policy.common.requireRegisteredDevice ? 'บังคับ' : 'ไม่บังคับ'}</dd><dt className="text-gray-500">ตรวจใบหน้า</dt><dd>{state.policy.common.requireFaceBeforeExam ? 'ก่อนเข้าสอบ' : 'ไม่บังคับ'}</dd><dt className="text-gray-500">Agent</dt><dd>{state.policy.common.requireAgent ? 'บังคับ' : 'ไม่บังคับ'}</dd><dt className="text-gray-500">USB Storage</dt><dd>{state.policy.common.blockUsbStorage ? 'บล็อก' : 'อนุญาต'}</dd><dt className="text-gray-500">ประเภทไฟล์</dt><dd>{state.extensionMode === 'allow_all' ? 'อนุญาตทุกนามสกุลไฟล์' : state.acceptedExtensions.join(', ')}</dd><dt className="text-gray-500">ขนาดไฟล์สูงสุด</dt><dd>{state.maxSizeMb} MB</dd><dt className="text-gray-500">การส่งขั้นสุดท้าย</dt><dd>{state.policy.file.lockAfterFinalSubmit ? 'ไม่อนุญาตแก้ไขหลังส่ง' : 'อนุญาตตามขั้นตอน'}</dd></dl>
          {state.format === 'online' ? <div className="mt-4 rounded-xl bg-blue-50 p-3 text-xs text-blue-900"><strong>นโยบายออนไลน์: {state.policy.online.resourceMode === 'allowlist' ? 'Allowlist — อนุญาตเฉพาะรายการที่กำหนด' : 'Blocklist — บล็อกรายการที่กำหนด'}</strong></div> : <div className="mt-4 rounded-xl bg-purple-50 p-3 text-xs text-purple-900"><strong>นโยบายออฟไลน์</strong><p className="mt-1">Internet: {state.policy.offline.blockInternet ? 'ปิด' : 'เปิด'} • Local Exam Server: {state.policy.offline.localServerOnly ? state.policy.offline.localServerHost || 'ไม่ได้กำหนด' : 'ไม่บังคับ'} • แยกเครื่องนักศึกษา: {state.policy.offline.isolateClients ? 'เปิด' : 'ปิด'}</p></div>}
        </section>
      </div>
      <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 text-xs">
        <h3 className="font-bold text-gray-900">{resourceMeaning === 'allowed' ? 'ทรัพยากรที่อนุญาต' : 'ทรัพยากรที่บล็อก'}</h3>
        <p className="mt-2 break-words text-gray-700">{selectedResources.length ? selectedResources.map((resource) => `${resource.name} (${resource.value})`).join(', ') : 'ไม่ได้กำหนด'}</p>
        {state.format === 'online' && state.policy.online.resourceMode === 'allowlist' && <p className="mt-2 break-all text-gray-600">โดเมนที่อนุญาต: {state.policy.online.allowedDomains.join(', ') || 'ไม่ได้กำหนด'}</p>}
        {state.format === 'online' && state.policy.online.resourceMode === 'allowlist' && state.policy.online.blockedResources.length > 0 && <p className="mt-2 break-words text-amber-800">รายการบล็อกเดิมที่ยังคงอยู่: {state.policy.online.blockedResources.map((resource) => resource.name).join(', ')}</p>}
      </section>
      {Object.keys(errors).length > 0 && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"><strong>กรุณาตรวจสอบข้อมูล:</strong><ul className="mt-2 list-inside list-disc">{Object.values(errors).map((error) => <li key={error}>{error}</li>)}</ul></div>}
    </div>;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 text-left">
      <Modal isOpen={Boolean(confirmSectionChange)} title="ยืนยันเปลี่ยนรายวิชาหรือตอนเรียน" onClose={() => setConfirmSectionChange(undefined)}
        footer={<><button type="button" className="rounded-xl border px-3 py-2 text-sm" onClick={() => setConfirmSectionChange(undefined)}>ยกเลิก</button>
          <button type="button" className="rounded-xl bg-blue-600 px-3 py-2 text-sm text-white" onClick={() => {
            if (confirmSectionChange) applySectionChange(confirmSectionChange.courseId, confirmSectionChange.sectionId);
          }}>ยืนยันเปลี่ยนและล้างรายชื่อ</button></>}>
        <p className="text-sm">รายชื่อที่เลือกจะถูกล้างและคำนวณจำนวนผู้มีสิทธิ์สอบตามตอนเรียนใหม่ ระบบจะตรวจความจุของห้องอีกครั้ง</p>
      </Modal>
      <Modal isOpen={pendingQuestionCount !== null} title="ยืนยันการลดจำนวนข้อสอบ" onClose={() => setPendingQuestionCount(null)} footer={<>
        <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={() => setPendingQuestionCount(null)}>คงจำนวนข้อเดิม</button>
        <button type="button" className="rounded-lg bg-blue-600 px-3 py-2 text-sm text-white" onClick={() => {
          if (pendingQuestionCount === null) return;
          setState((current) => ({ ...current, questionCount: pendingQuestionCount,
            questionRequirements: current.questionRequirements?.filter(({ questionNumber }) => questionNumber <= pendingQuestionCount) }));
          setPendingQuestionCount(null);
        }}>ยืนยันลดจำนวนข้อ</button>
      </>}>
        <p className="text-sm">เงื่อนไขของข้อที่เกิน {pendingQuestionCount} จะถูกนำออกจากร่าง ส่วนข้อที่ยังอยู่จะคงเงื่อนไขเดิม</p>
      </Modal>
      <div className="flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div><button type="button" onClick={onClose} className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-blue-600"><ArrowLeft className="h-4 w-4" />กลับไปหน้าจัดการสอบ</button><h1 className="text-2xl font-bold text-gray-900">{editingExam || initialDraft?.editingExamId ? 'แก้ไขการสอบ' : initialDraft ? 'ดำเนินการจากร่าง' : 'สร้างการสอบ'}</h1><p className="text-xs text-gray-500">ขั้นตอนที่ {step + 1} จาก {steps.length}: {steps[step]}</p></div>
        {editingStatus && editingStatus !== 'upcoming' && <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">สถานะนี้ไม่อนุญาตให้บันทึกแก้ไขข้อมูลหลัก</span>}
      </div>
      <nav aria-label="ขั้นตอนสร้างการสอบ" className="rounded-2xl border border-gray-200 bg-white p-3 shadow-xs"><ol className="grid grid-cols-6 gap-1">{steps.map((label, index) => <li key={label} className="min-w-0 text-center"><button type="button" onClick={() => { if (index < step) { setPendingRoster(false); setStep(index); } }} className="w-full" aria-current={index === step ? 'step' : undefined}><span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold ${index < step ? 'border-emerald-500 bg-emerald-500 text-white' : index === step ? 'border-blue-600 bg-blue-600 text-white ring-4 ring-blue-100' : 'border-gray-300 bg-white text-gray-400'}`}>{index < step ? <Check className="h-4 w-4" /> : index + 1}</span><span className={`mt-1 hidden truncate text-[10px] font-semibold md:block ${index === step ? 'text-blue-700' : 'text-gray-500'}`}>{label}</span></button></li>)}</ol><p className="mt-2 text-center text-xs font-semibold text-blue-700 md:hidden">{steps[step]}</p></nav>
      <main className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-6">{renderStep()}</main>
      <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white/95 p-3 shadow-lg backdrop-blur"><button type="button" disabled={savingDraft || step === 1 && pendingRoster} onClick={saveDraft} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"><Save className="h-4 w-4" />บันทึกร่าง</button><div className="ml-auto flex gap-2">{step > 0 && <button type="button" onClick={moveBack} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"><ArrowLeft className="h-4 w-4" />ย้อนกลับ</button>}{step < steps.length - 1 ? <button type="button" onClick={moveNext} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700">{step === 4 && isFinalPolicySubStep(policySubStep) ? 'ไปตรวจสอบและบันทึก' : 'ถัดไป'}<ArrowRight className="h-4 w-4" /></button> : <button type="button" disabled={!createExamSession || Boolean(editingStatus && editingStatus !== 'upcoming')} onClick={createOrUpdateExam} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"><CheckCircle2 className="h-4 w-4" />{editingExam || initialDraft?.editingExamId ? 'บันทึกการแก้ไข' : createExamSession ? 'สร้างการสอบ' : 'ยังไม่เปิดเผยแพร่การสอบ'}</button>}</div></footer>
    </div>
  );
};
