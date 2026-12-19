import {Component, StrictMode, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './modeEntry';
import './index.css';

class AppBoundary extends Component<{ children: ReactNode }, { message: string }> {
  declare readonly props: { children: ReactNode };
  state = { message: '' };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message || 'เปิดข้อมูลไม่สำเร็จ' };
  }
  render() {
    if (!this.state.message) return this.props.children;
    return <main role="alert" className="mx-auto max-w-xl p-8">
      <h1 className="font-semibold">ระบบหยุดการทำงานเพื่อรักษาข้อมูล</h1>
      <p>{this.state.message}</p>
      <p>กรุณาตรวจสอบพื้นที่จัดเก็บและปิดแท็บอื่นก่อนโหลดหน้าใหม่</p>
      <button onClick={() => location.reload()}>โหลดหน้าใหม่</button>
    </main>;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppBoundary><App /></AppBoundary>
  </StrictMode>,
);
