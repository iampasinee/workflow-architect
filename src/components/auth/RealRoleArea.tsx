import { useState } from 'react';
import { getAdmissionCode } from '../../utils/academicYear';
import { HeaderView } from '../common/Header';
import { StudentAccessView } from '../student/StudentAccessCheck';
import { StudentExamProgressStepperView } from '../student/StudentExamProgressStepper';
import { TeacherProfileView } from '../teacher/TeacherProfile';
import { RealTeachingRosterPage } from '../teacher/RealTeachingRosterPage';
import { RealExamDraftPage } from '../teacher/RealExamDraftPage';
import { TeacherSidebarView } from '../teacher/TeacherSidebar';

export interface ExamUserProfile {
  role: 'student' | 'teacher';
  id: string;
  code: string;
  fullName: string;
  email: string;
  status: 'active';
  faculty?: string | null;
  department?: string | null;
  major?: string;
  admissionYear?: number;
  academicPeriod: { currentAcademicYear: number; term: '1' | '2' | 'summer' };
}

const teacherNames: Record<string, string> = {
  T1: 'แดชบอร์ด', T3: 'จัดการรายวิชา & กลุ่มเรียน', T2: 'จัดการสอบ',
  T5: 'ติดตามการสอบ', T7: 'คลังไฟล์คำตอบ', T9: 'ข้อมูลอาจารย์ผู้สอน',
};

export function RealRoleArea({ profile, csrf, rosters, drafts, logout, busy, changePassword }: {
  profile: ExamUserProfile; csrf: string; rosters?: boolean; drafts?: boolean; logout: () => void; busy: boolean; changePassword: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [compactMenu, setCompactMenu] = useState(false);
  const [route, setRoute] = useState('T9');
  const user = { name: profile.fullName, email: profile.email };
  if (profile.role === 'student') return <div className="min-h-screen bg-gray-50 text-gray-900">
    <HeaderView role="student" user={user} logout={logout} logoutBusy={busy} onPassword={changePassword} />
    <StudentExamProgressStepperView currentStep={1} statusMessage="เข้าสู่ระบบแล้ว" />
    <main className="mx-auto max-w-3xl px-4 py-5">
      <StudentAccessView connected name={profile.fullName} code={profile.code} />
      <dl className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-5 text-sm sm:grid-cols-2">
        {[
          ['อีเมลมหาวิทยาลัย', profile.email], ['คณะ', profile.faculty],
          ['ภาควิชา', profile.department], ['สาขาวิชา', profile.major],
          ['ปีที่เข้าศึกษา', profile.admissionYear ? getAdmissionCode(profile.admissionYear) : '—'],
          ['การตรวจสอบใบหน้า', 'ยังไม่เปิดใช้'],
        ].map(([label, value]) => <div key={label} className="min-w-0">
          <dt className="text-slate-600">{label}</dt><dd className="break-words font-semibold">{value || '—'}</dd>
        </div>)}
      </dl>
      <p role="status" className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
        การเข้าถึงรอบสอบยังไม่เปิดใช้
      </p>
    </main>
  </div>;

  const { currentAcademicYear: academicYear, term } = profile.academicPeriod;
  const semester = term === 'summer' ? term : term === '1' ? 1 : 2;
  return <div className="flex h-screen flex-col overflow-hidden bg-gray-50">
    <HeaderView role="teacher" user={user} logout={logout} logoutBusy={busy}
      onPassword={changePassword} onTeacherMenuToggle={() => setCompactMenu(true)} />
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <TeacherSidebarView collapsed={collapsed} onToggle={() => setCollapsed(value => !value)}
        mobileOpen={compactMenu} onMobileClose={() => setCompactMenu(false)}
        activeTeacherRoute={route} setActiveTeacherRoute={setRoute} />
      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
        {route === 'T2' && drafts ? <RealExamDraftPage csrf={csrf} teacherId={profile.id} period={{ academicYear, semester }} /> : route === 'T3' && rosters ? <div className="mx-auto max-w-7xl">
          <RealTeachingRosterPage csrf={csrf} period={{ academicYear, semester }} teacherId={profile.id} />
        </div> : <div className="mx-auto max-w-3xl space-y-6">
          <header className="border-b border-gray-200 pb-4">
            <h1 className="text-2xl font-bold text-gray-900">{teacherNames[route]}</h1>
          </header>
          {route === 'T9'
            ? <TeacherProfileView user={profile} registered period={{ academicYear, semester }} />
            : <p role="status" className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-700">
              ส่วนนี้ยังไม่ได้เชื่อมต่อกับบริการข้อมูลจริง
            </p>}
        </div>}
      </main>
    </div>
  </div>;
}
