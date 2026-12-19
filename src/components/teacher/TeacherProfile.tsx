import type { ReactNode } from 'react';
import { BookOpen, ShieldCheck, UserRound } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { teacherAcademicFields } from '../../services/academicState';
import { getMockAccountStatus, resolveTeacherAccount } from '../../services/authState';
import { isInCourseTerm } from '../../services/courseState';
import { sectionIdOf } from '../../services/sectionIdentity';
import { getAuthorizedMonitoringExams } from '../../services/teacherMonitoring';
import { useAcademicPeriod } from '../../utils/academicCalendar';
import { formatSemester } from '../../utils/academicPeriod';
import { AccountStatusBadgeView } from '../common/Badge';

function ProfileField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0 rounded-xl border border-gray-100 bg-gray-50 p-3.5">
    <dt className="text-xs font-medium text-gray-600">{label}</dt>
    <dd className="mt-1 break-words text-sm font-semibold text-gray-900">{children}</dd>
  </div>;
}

export function TeacherProfile() {
  const {
    role, authenticatedTeacherAccountId, currentTeacher, teachers, mockAuthUsers, academicState, courses, examSessions, language,
  } = useApp();
  const period = useAcademicPeriod();
  const identity = role === 'teacher' ? resolveTeacherAccount(authenticatedTeacherAccountId, mockAuthUsers, teachers) : null;

  return <div className="mx-auto max-w-3xl space-y-6 text-left">
    <header className="border-b border-gray-200 pb-4">
      <h1 className="text-2xl font-bold text-gray-900">ข้อมูลอาจารย์ผู้สอน</h1>
    </header>
    {identity && identity.teacher.id === currentTeacher?.id
      ? <TeacherProfileDetails
        identity={identity}
        academicState={academicState}
        courses={courses}
        examSessions={examSessions}
        period={period}
        isThai={language === 'th'}
      />
      : <p role="status" className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-700 shadow-xs">
        ไม่พบข้อมูลอาจารย์สำหรับเซสชันนี้ กรุณาเข้าสู่ระบบด้วยบัญชีอาจารย์
      </p>}
  </div>;
}

type ProfileContext = ReturnType<typeof useApp>;
interface TeacherProfileDetailsProps {
  identity: NonNullable<ReturnType<typeof resolveTeacherAccount>>;
  academicState: ProfileContext['academicState'];
  courses: ProfileContext['courses'];
  examSessions: ProfileContext['examSessions'];
  period: ReturnType<typeof useAcademicPeriod>;
  isThai: boolean;
}

function TeacherProfileDetails({ identity, academicState, courses, examSessions, period, isThai }: TeacherProfileDetailsProps) {
  const { teacher, account } = identity;
  const { faculty, department } = teacherAcademicFields(academicState, teacher);
  const { registered, faceEnrolled } = getMockAccountStatus(account);
  const assignedCourses = new Set<string>();
  const assignedSections = new Set<string>();
  for (const course of courses) {
    for (const section of course.sections) {
      if (!isInCourseTerm(section, period)) continue;
      assignedCourses.add(course.id);
      assignedSections.add(sectionIdOf(course.id, section));
    }
  }
  const examsInPeriod = getAuthorizedMonitoringExams(examSessions, courses)
    .filter(({ section }) => isInCourseTerm(section, period));

  return <TeacherProfileView user={{
    fullName: teacher.fullName, code: teacher.teacherCode, email: teacher.email,
    faculty, department, status: teacher.accountStatus,
  }} registered={registered} face={faceEnrolled} period={period} isThai={isThai}
    totals={[assignedCourses.size, assignedSections.size, examsInPeriod.length]} />;
}

export function TeacherProfileView({ user, registered, face, period, totals, isThai = true }: {
  user: { fullName: string; code: string; email: string; faculty?: string | null; department?: string | null;
    status: ProfileContext['teachers'][number]['accountStatus'] };
  registered: boolean;
  face?: boolean;
  period: ReturnType<typeof useAcademicPeriod>;
  totals?: [number, number, number];
  isThai?: boolean;
}) {
  const unspecified = 'ไม่ระบุ';
  const teacherRole = 'อาจารย์ผู้สอน';
  return <div className="space-y-4">
    <section aria-labelledby="teacher-personal-heading" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex items-center gap-4 border-b border-gray-100 pb-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white">
          <UserRound className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="teacher-personal-heading" className="text-base font-bold text-gray-900">ข้อมูลส่วนตัว</h2>
          <p className="break-words text-sm text-gray-600">{user.fullName}</p>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ProfileField label="รหัสอาจารย์"><span className="font-mono">{user.code}</span></ProfileField>
        <ProfileField label="อีเมล"><span className="font-mono">{user.email}</span></ProfileField>
        <ProfileField label="คณะ">{user.faculty || unspecified}</ProfileField>
        <ProfileField label="ภาควิชา">{user.department || unspecified}</ProfileField>
      </dl>
    </section>

    <section aria-labelledby="teacher-account-heading" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-6">
      <h2 id="teacher-account-heading" className="flex items-center gap-2 text-base font-bold text-gray-900">
        <ShieldCheck className="h-5 w-5 text-blue-600" aria-hidden="true" />ข้อมูลบัญชี
      </h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ProfileField label="สถานะบัญชี"><AccountStatusBadgeView status={user.status} isThai={isThai} /></ProfileField>
        <ProfileField label="บทบาทในระบบ">{teacherRole}</ProfileField>
        <ProfileField label="การลงทะเบียน">{registered ? 'ลงทะเบียนแล้ว' : 'ยังไม่ได้ลงทะเบียน'}</ProfileField>
        <ProfileField label="การลงทะเบียนใบหน้า">{face === undefined ? 'ยังไม่เปิดใช้' : face ? 'ยืนยันแล้ว (จำลอง)' : 'ยังไม่ได้ยืนยัน (จำลอง)'}</ProfileField>
      </dl>
    </section>

    <section aria-labelledby="teacher-summary-heading" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-6">
      <div>
        <h2 id="teacher-summary-heading" className="flex items-center gap-2 text-base font-bold text-gray-900">
          <BookOpen className="h-5 w-5 text-blue-600" aria-hidden="true" />สรุปการสอนภาคปัจจุบัน
        </h2>
        <p className="mt-1 text-sm text-gray-600">{formatSemester(period.semester)} · ปีการศึกษา <span className="font-mono">{period.academicYear}</span></p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        {['รายวิชาที่ได้รับมอบหมาย', 'ตอนเรียนที่ได้รับมอบหมาย', 'การสอบที่มีสิทธิ์ดู'].map((label, i) =>
          <div key={label}><ProfileField label={label}>{totals ? <span className="font-mono">{totals[i]}</span> : 'ยังไม่เปิดใช้'}</ProfileField></div>)}
      </dl>
    </section>
  </div>;
}
