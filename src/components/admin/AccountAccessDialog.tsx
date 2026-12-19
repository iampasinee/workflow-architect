import { useEffect, useState } from 'react';
import { api } from '../../services/realApi';
import { directoryMessage } from '../../services/realDirectory';
import { Modal } from '../common/Modal';

export interface AccessTarget {
  id: string;
  fullName: string;
  role: 'student' | 'teacher' | 'admin';
  accountId?: string | null;
}

interface AccountView {
  id: string;
  status: 'provisioned' | 'active' | 'suspended' | 'archived';
}

const statusLabel: Record<AccountView['status'], string> = {
  provisioned: 'รอเปิดใช้งาน', active: 'ใช้งาน', suspended: 'ถูกระงับ', archived: 'เก็บประวัติ',
};
const primary = 'rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40';

export function AccountAccessDialog({ target, csrf, close, onChange }: {
  target: AccessTarget; csrf: string; close: () => void; onChange: () => void;
}) {
  const [account, setAccount] = useState<AccountView>();
  const [ticket, setTicket] = useState<{ credential: string; expiresAt: string }>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(Boolean(target.accountId));
  const [issuancePending, setIssuancePending] = useState(false);
  const [requestKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (!target.accountId) return;
    const controller = new AbortController();
    api<AccountView>('/accounts/' + target.accountId, undefined, controller.signal).then(setAccount)
      .catch(failure => { if (!controller.signal.aborted) setError(directoryMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [target, csrf]);

  async function act(type: 'provision' | 'issue' | 'revoke') {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    setTicket(undefined);
    try {
      if (type === 'provision') {
        setAccount(await api<AccountView>('/accounts', {
          csrf, idempotencyKey: requestKey, body: { role: target.role, profileId: target.id },
        }));
        onChange();
      } else if (account) {
        const path = '/accounts/' + account.id + '/activation';
        if (type === 'issue') {
          setTicket(await api(path, { csrf }));
          setIssuancePending(false);
        } else {
          await api(path, { csrf, method: 'DELETE' });
          setNotice('เพิกถอนข้อมูลเปิดใช้งานที่ยังไม่ได้ใช้แล้ว');
        }
      }
    } catch (failure) {
      setError(directoryMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <Modal isOpen busy={busy} onClose={close} title="จัดเตรียมบัญชีสอบ">
    <div className="space-y-4 text-sm">
      <p className="font-semibold">{target.fullName}</p>
      {account && <p>สถานะบัญชี {statusLabel[account.status]}</p>}
      {busy && <p role="status">กำลังดำเนินการ</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {notice && <p role="status" className="text-green-800">{notice}</p>}
      {!account && !target.accountId && <button type="button" className={primary}
        disabled={busy} onClick={() => { void act('provision'); }}>จัดเตรียมบัญชี</button>}
      {account?.status === 'provisioned' && <div className="space-y-3">
        {issuancePending && <p>ยืนยันตัวตนผู้รับก่อนส่งมอบ การออกใหม่จะยกเลิกข้อมูลเปิดใช้งานชุดก่อน</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={busy}
            onClick={() => { if (issuancePending) void act('issue'); else setIssuancePending(true); }}>
            {issuancePending ? 'ยืนยันออกข้อมูลเปิดใช้งาน' : 'ออกข้อมูลเปิดใช้งาน'}
          </button>
          <button type="button" className="rounded-xl border px-4 py-2 text-xs" disabled={busy}
            onClick={() => { void act('revoke'); }}>เพิกถอนข้อมูลเปิดใช้งาน</button>
        </div>
      </div>}
      {ticket && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
        <label className="block text-xs font-semibold">ข้อมูลเปิดใช้งานแบบใช้ครั้งเดียว
          <input readOnly aria-label="ข้อมูลเปิดใช้งานแบบใช้ครั้งเดียว" autoComplete="off" spellCheck={false}
            value={ticket.credential} className="mt-2 w-full rounded-lg border bg-white p-2 font-mono"
            onFocus={event => event.target.select()} />
        </label>
        <p className="mt-2 text-xs">หมดอายุ {new Intl.DateTimeFormat('th-TH', {
          dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Bangkok',
        }).format(new Date(ticket.expiresAt))}</p>
      </div>}
    </div>
  </Modal>;
}
