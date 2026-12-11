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
import { AccountStatusBadge } from '../common/Badge';

function ProfileField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0 rounded-xl border border-gray-100 bg-gray-50 p-3.5">
    <dt className="text-xs font-medium text-gray-600">{label}</dt>
    <dd className="mt-1 break-words text-sm font-semibold text-gray-900">{children}</dd>
  </div>;
}

export function TeacherProfile() {
  const {
    role, authenticatedTeacherAccountId, currentTeacher, teachers, mockAuthUsers, academicState, courses, examSessions,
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
}

function TeacherProfileDetails({ identity, academicState, courses, examSessions, period }: TeacherProfileDetailsProps) {
  const { teacher, account } = identity;
  const { faculty, department } = teacherAcademicFields(academicState, teacher);
  const { registered, faceEnrolled } = getMockAccountStatus(account);
  const unspecified = 'ไม่ระบุ';
  const teacherRole = 'อาจารย์ผู้สอน';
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

  return <div className="space-y-4">
    <section aria-labelledby="teacher-personal-heading" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex items-center gap-4 border-b border-gray-100 pb-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white">
          <UserRound className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="teacher-personal-heading" className="text-base font-bold text-gray-900">ข้อมูลส่วนตัว</h2>
          <p className="break-words text-sm text-gray-600">{teacher.fullName}</p>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ProfileField label="รหัสอาจารย์"><span className="font-mono">{teacher.teacherCode}</span></ProfileField>
        <ProfileField label="อีเมล"><span className="font-mono">{teacher.email}</span></ProfileField>
        <ProfileField label="คณะ">{faculty || unspecified}</ProfileField>
        <ProfileField label="ภาควิชา">{department || unspecified}</ProfileField>
      </dl>
    </section>

    <section aria-labelledby="teacher-account-heading" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-6">
      <h2 id="teacher-account-heading" className="flex items-center gap-2 text-base font-bold text-gray-900">
        <ShieldCheck className="h-5 w-5 text-blue-600" aria-hidden="true" />ข้อมูลบัญชี
      </h2>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ProfileField label="สถานะบัญชี"><AccountStatusBadge status={teacher.accountStatus} /></ProfileField>
        <ProfileField label="บทบาทในระบบ">{teacherRole}</ProfileField>
        <ProfileField label="การลงทะเบียน">{registered ? 'ลงทะเบียนแล้ว' : 'ยังไม่ได้ลงทะเบียน'}</ProfileField>
        <ProfileField label="การลงทะเบียนใบหน้า">{faceEnrolled ? 'ยืนยันแล้ว (จำลอง)' : 'ยังไม่ได้ยืนยัน (จำลอง)'}</ProfileField>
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
        <ProfileField label="รายวิชาที่ได้รับมอบหมาย"><span className="font-mono">{assignedCourses.size}</span></ProfileField>
        <ProfileField label="ตอนเรียนที่ได้รับมอบหมาย"><span className="font-mono">{assignedSections.size}</span></ProfileField>
        <ProfileField label="การสอบที่มีสิทธิ์ดู"><span className="font-mono">{examsInPeriod.length}</span></ProfileField>
      </dl>
    </section>
  </div>;
}
