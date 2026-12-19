import type { Student } from '../../types';
import type { studentAccountStatus } from '../../services/studentMaster';

export const operationalStatusLabels: Record<Student['accountStatus'], string> = {
  active: 'ปกติ',
  suspended: 'ถูกระงับ',
  graduated_inactive: 'พ้นสภาพ',
};

export const studentRegistrationLabel = (registered: boolean) => registered ? 'ลงทะเบียนแล้ว' : 'ยังไม่ลงทะเบียน';

export interface StudentStatusFilters {
  status: string;
  registration: string;
  face: string;
}

type StudentAuthStatus = ReturnType<typeof studentAccountStatus>;

export function matchesStudentStatusFilters(student: Student, auth: StudentAuthStatus, filters: StudentStatusFilters) {
  return (!filters.status || student.accountStatus === filters.status)
    && (!filters.registration || auth.registered === (filters.registration === 'yes'))
    && (!filters.face || auth.faceEnrolled === (filters.face === 'yes'));
}

const statusOptions = {
  status: Object.entries(operationalStatusLabels),
  registration: [['yes', studentRegistrationLabel(true)], ['no', studentRegistrationLabel(false)]],
  face: [['yes', 'ลงทะเบียนใบหน้าแล้ว (จำลอง)'], ['no', 'ยังไม่ลงทะเบียนใบหน้า']],
};

export function StudentStatusFilterField({ field, label, allLabel = 'ทั้งหมด', value, onChange, selectClass }: {
  field: keyof StudentStatusFilters;
  label: string;
  allLabel?: string;
  value: string;
  onChange: (value: string) => void;
  selectClass: string;
}) {
  return <label className="block min-w-0 space-y-1 text-xs font-semibold text-slate-700">
    <span>{label}</span>
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={selectClass}>
      <option value="">{allLabel}</option>
      {statusOptions[field].map(([key, text]) => <option value={key} key={key}>{text}</option>)}
    </select>
  </label>;
}

function StatusBadge({ tone, label, className }: { tone: 'positive' | 'neutral' | 'danger'; label: string; className?: string }) {
  const color = {
    positive: 'bg-emerald-50 text-emerald-800',
    neutral: 'bg-slate-100 text-slate-600',
    danger: 'bg-red-50 text-red-700',
  }[tone];
  return <td className={className}><span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 font-medium ${color}`}>{label}</span></td>;
}

export function StudentRosterStatusCells({ status, registered, faceEnrolled, faceDeferred, cellClass }: StudentAuthStatus & {
  status: Student['accountStatus'];
  cellClass: string;
  faceDeferred?: boolean;
}) {
  return <>
    <StatusBadge className={cellClass} tone={status === 'active' ? 'positive' : 'danger'} label={operationalStatusLabels[status]} />
    <StatusBadge className={cellClass} tone={registered ? 'positive' : 'neutral'} label={studentRegistrationLabel(registered)} />
    <StatusBadge className={cellClass} tone={faceEnrolled ? 'positive' : 'neutral'} label={faceDeferred ? 'ยังไม่เปิดใช้' : studentRegistrationLabel(faceEnrolled)} />
  </>;
}
