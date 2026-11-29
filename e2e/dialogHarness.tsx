import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Modal } from '../src/components/common/Modal';

function Harness() {
  const [parent, openParent] = useState(false);
  const [child, openChild] = useState(false);
  const [busy, setBusy] = useState(false);
  return <>
    <button onClick={() => openParent(true)}>เปิดฟอร์ม</button>
    <Modal isOpen={parent} onClose={() => openParent(false)} title="ฟอร์มหลัก">
      <button onClick={() => openChild(true)}>เปิดรายละเอียด</button>
    </Modal>
    <Modal isOpen={child} busy={busy} onClose={() => openChild(false)} title="รายละเอียด">
      <button onClick={() => setBusy(!busy)}>{busy ? 'อ่านเสร็จ' : 'เริ่มอ่าน'}</button>
    </Modal>
  </>;
}

export function mount(container: HTMLElement) {
  createRoot(container).render(<Harness />);
}
