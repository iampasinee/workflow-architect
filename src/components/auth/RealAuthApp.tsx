import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { AdminSidebarView } from '../admin/AdminSidebarView';
import { AdminProfileView } from '../admin/AdminProfile';
import { SecureLabBrandHeader } from '../common/SecureLabBrandHeader';
import { getAdminHashForRoute, getAdminRouteFromHash, getUserManagementView, isUserManagementRoute } from '../../utils/adminRoutes';
import { api, AuthError } from '../../services/realApi';
import { RealAcademicPage } from '../admin/RealAcademicPage';
import { RealCourseCatalogPage } from '../admin/RealCourseCatalogPage';
import { RealRoomInventoryPage } from '../admin/RealRoomInventoryPage';
import { RealStudentPage } from '../admin/RealStudentPage';
import { RealUserDirectoryPage } from '../admin/RealUserDirectoryPage';
import { HeaderView } from '../common/Header';
import { Modal } from '../common/Modal';
import { RealRoleArea, type ExamUserProfile } from './RealRoleArea';

type Session = { role: 'admin' | 'teacher' | 'student'; passwordChangeRequired: boolean; csrfToken: string;
  accountManagementAvailable?: boolean; courseCatalogAvailable?: boolean; sectionAssignmentsAvailable?: boolean;
  examDraftsAvailable?: boolean; rostersAvailable?: boolean; inventoryAvailable?: boolean };
type AdminProfile = {
  email: string; adminCode: string; fullName: string; role: 'admin';
  status: 'active'; canProvision: boolean;
};
type Profile = AdminProfile | ExamUserProfile;

const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';
const primary = 'w-full rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50';
const unavailable = 'ไม่สามารถเชื่อมต่อบริการยืนยันตัวตนได้ กรุณาลองอีกครั้ง';

function statusMessage(error: unknown) {
  if (!(error instanceof AuthError)) return unavailable;
  if (error.code === 'INVALID_CREDENTIALS') return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (error.code === 'SESSION_ALREADY_ACTIVE') return 'บัญชีนี้มีเซสชันที่ใช้งานอยู่ กรุณาออกจากระบบในอุปกรณ์เดิม';
  if (error.code === 'AUTH_RATE_LIMITED') return 'ลองหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่';
  if (error.code === 'INVALID_PASSWORD' || error.code === 'PASSWORD_REUSE') {
    return 'ใช้รหัสผ่านใหม่ 8–256 อักขระ มีตัวอักษรภาษาอังกฤษและตัวเลข และไม่มีช่องว่างหน้าหรือท้าย';
  }
  return unavailable;
}

function PasswordField({ name, label, autoComplete }: { name: string; label: string; autoComplete: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <span className="relative mt-1 block">
        <input name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete}
          required maxLength={256} className={field + ' pr-12'} />
        <button type="button" onClick={() => setVisible(value => !value)}
          aria-label={visible ? 'ซ่อน' + label : 'แสดง' + label}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-500">
          <Icon aria-hidden="true" className="h-4 w-4" />
        </button>
      </span>
    </label>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <main className="mx-auto w-full max-w-lg p-4 pt-12 sm:p-8 sm:pt-20">
    <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </section>
  </main>;
}

function AdminArea({ profile, logout, busy, csrf, accountsEnabled, catalogEnabled, sectionAssignments, rosters, inventory, changePassword }: {
  profile: AdminProfile; logout: () => void; busy: boolean; csrf: string;
  accountsEnabled?: boolean; catalogEnabled?: boolean; sectionAssignments?: boolean; rosters?: boolean;
  inventory?: boolean; changePassword: () => void;
}) {
  const [route, setRoute] = useState(getAdminRouteFromHash);
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const sync = () => setRoute(getAdminRouteFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const view = getUserManagementView(route);
  return <div className="flex h-screen flex-col overflow-hidden">
    <HeaderView role="admin" user={{ name: profile.fullName, email: profile.email }}
      onAdminMenuToggle={() => setMobile(true)} logout={logout} logoutBusy={busy} onPassword={changePassword} />
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      <AdminSidebarView collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobile} onMobileClose={() => setMobile(false)} language="th" showDemoStatus={false}
        activeAdminRoute={route} setActiveAdminRoute={next => { window.location.hash = getAdminHashForRoute(next); }} />
      <main className="min-w-0 flex-1 overflow-y-auto p-6 md:p-8">
        {route === 'ACADEMIC' ? <div className="mx-auto max-w-7xl"><RealAcademicPage csrf={csrf} accountManagementAvailable={accountsEnabled} /></div>
        : catalogEnabled && route === 'COURSES' ? <div className="mx-auto max-w-7xl"><RealCourseCatalogPage csrf={csrf} sectionAssignments={sectionAssignments} rosters={rosters} /></div>
        : inventory && (route === 'A4' || route === 'A5') ? <div className="mx-auto max-w-7xl"><RealRoomInventoryPage csrf={csrf} route={route} /></div>
        : accountsEnabled && isUserManagementRoute(route) ? <div className="mx-auto max-w-7xl">
          {view === 'students' ? <RealStudentPage csrf={csrf} canProvision={profile.canProvision} />
            : <div key={view}><RealUserDirectoryPage view={view} csrf={csrf} currentAdminCode={profile.adminCode}
              canProvision={profile.canProvision} /></div>}
        </div> : route === 'A12' ? <AdminProfileView {...profile} /> : <>
        <h1 className="mb-5 text-2xl font-bold">{route === 'A1' ? 'แดชบอร์ด' : 'ส่วนจัดการระบบ'}</h1>
        <section className="max-w-3xl rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
          <p>ส่วนนี้ยังไม่ได้เชื่อมต่อกับบริการข้อมูลจริง</p>
        </section>
        </>}
      </main>
    </div>
  </div>;
}

export default function RealAuthApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [activation, setActivation] = useState(false);
  const [passwordEditor, setPasswordEditor] = useState(false);

  async function refresh(signal?: AbortSignal) {
    try {
      const current = await api<Session>('/auth/session', undefined, signal);
      const details = current.passwordChangeRequired ? null : await api<Profile>('/me/profile', undefined, signal);
      if (details && details.role !== current.role) throw new AuthError(403);
      if (signal?.aborted) return;
      setProfile(details);
      setSession(current);
      setMessage('');
    } catch (error) {
      if (signal?.aborted) return;
      setProfile(null);
      setSession(null);
      setMessage(error instanceof AuthError && error.status === 401 ? '' : unavailable);
    } finally {
      if (!signal?.aborted) setChecking(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setMessage('');
    try {
      if (session?.passwordChangeRequired || passwordEditor || activation) {
        const newPassword = String(fields.get('newPassword') ?? '');
        if (newPassword !== fields.get('confirmation')) {
          setMessage('รหัสผ่านใหม่และการยืนยันไม่ตรงกัน');
          return;
        }
        if (activation) {
          await api('/auth/activate', { body: { token: String(fields.get('token') ?? '').trim(), newPassword } });
          setActivation(false);
          form.reset();
          setMessage('เปิดใช้งานบัญชีแล้ว กรุณาเข้าสู่ระบบ');
          return;
        }
        await api('/auth/password/change', {
          csrf: session?.csrfToken, body: { currentPassword: fields.get('currentPassword'), newPassword },
        });
        setPasswordEditor(false);
      } else {
        await api('/auth/login', { body: { email: fields.get('email'), password: fields.get('password') } });
      }
      form.reset();
      await refresh();
    } catch (error) {
      form.reset();
      setMessage(activation && error instanceof AuthError && error.code === 'INVALID_CREDENTIALS'
        ? 'ข้อมูลเปิดใช้งานไม่ถูกต้องหรือหมดอายุ' : statusMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!session) return;
    setBusy(true);
    setMessage('');
    try {
      await api('/auth/logout', { csrf: session.csrfToken });
      setSession(null);
      setProfile(null);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (error) {
      if (error instanceof AuthError && error.status === 401) await refresh();
      else setMessage(statusMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const requestPassword = () => { setMessage(''); setPasswordEditor(true); };
  if (profile && session) return <div className="bg-gray-50">
    {message && !passwordEditor && <p role="alert" className="border-b bg-red-50 p-3 text-red-800">{message}</p>}
    {profile.role === 'admin'
      ? <AdminArea profile={profile} logout={() => { void logout(); }} busy={busy} csrf={session.csrfToken}
        accountsEnabled={session.accountManagementAvailable} catalogEnabled={session.courseCatalogAvailable}
        sectionAssignments={session.sectionAssignmentsAvailable} rosters={session.rostersAvailable}
        inventory={session.inventoryAvailable} changePassword={requestPassword} />
      : <RealRoleArea profile={profile} csrf={session.csrfToken} rosters={session.rostersAvailable} drafts={session.examDraftsAvailable}
        logout={() => { void logout(); }} busy={busy} changePassword={requestPassword} />}
    <Modal isOpen={passwordEditor} busy={busy} onClose={() => setPasswordEditor(false)} title="เปลี่ยนรหัสผ่าน">
      {message && <p role="alert" className="mb-4 text-sm text-red-700">{message}</p>}
      <form className="space-y-4" onSubmit={submit}>
        <PasswordField name="currentPassword" label="รหัสผ่านปัจจุบัน" autoComplete="current-password" />
        <PasswordField name="newPassword" label="รหัสผ่านใหม่" autoComplete="new-password" />
        <PasswordField name="confirmation" label="ยืนยันรหัสผ่านใหม่" autoComplete="new-password" />
        <button type="submit" disabled={busy} className={primary}>บันทึกรหัสผ่าน</button>
      </form>
    </Modal>
  </div>;

  return <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
    <SecureLabBrandHeader />
    {checking ? <Card title="SecureLab"><p role="status">กำลังตรวจสอบเซสชัน…</p></Card> :
      <Card title={session ? 'เปลี่ยนรหัสผ่านก่อนใช้งาน' : activation ? 'เปิดใช้งานบัญชี SecureLab' : 'เข้าสู่ระบบ SecureLab'}>
        {message && <p role={message.startsWith('เปิดใช้งานบัญชีแล้ว') ? 'status' : 'alert'} className="rounded-xl border p-3 text-sm">{message}</p>}
        <form className="space-y-4" onSubmit={submit}>
          {session || activation ? <>
            {activation ? <label className="block text-sm font-semibold">ข้อมูลเปิดใช้งาน
              <input name="token" type="password" autoComplete="off" required maxLength={128} className={field + ' mt-1'} />
            </label> : <PasswordField name="currentPassword" label="รหัสผ่านปัจจุบัน" autoComplete="current-password" />}
            <PasswordField name="newPassword" label="รหัสผ่านใหม่" autoComplete="new-password" />
            <PasswordField name="confirmation" label="ยืนยันรหัสผ่านใหม่" autoComplete="new-password" />
          </> : <>
            <label className="block text-sm font-semibold">อีเมลมหาวิทยาลัย
              <input name="email" type="email" required maxLength={254} autoComplete="username" className={field + ' mt-1'} />
            </label>
            <PasswordField name="password" label="รหัสผ่าน SecureLab" autoComplete="current-password" />
          </>}
          <button type="submit" disabled={busy} className={primary}>
            {busy ? 'กำลังดำเนินการ…' : session ? 'เปลี่ยนรหัสผ่าน' : activation ? 'ยืนยันเปิดใช้งานบัญชี' : 'เข้าสู่ระบบ'}
          </button>
          {session && <button type="button" disabled={busy} className="text-sm text-blue-700" onClick={() => { void logout(); }}>ออกจากระบบ</button>}
          {!session && <button type="button" disabled={busy} className="text-sm text-blue-700"
            onClick={() => { setMessage(''); setActivation(value => !value); }}>
            {activation ? 'กลับไปเข้าสู่ระบบ' : 'มีข้อมูลเปิดใช้งานบัญชี'}
          </button>}
        </form>
      </Card>}
  </div>;
}
