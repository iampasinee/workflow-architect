import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from '../common/Modal';
import { normalizeFileExtension } from '../../services/questionSubmission';

const categories = [
  ['เอกสารและงานนำเสนอ', 'pdf doc docx txt odt rtf md ppt pptx odp'],
  ['ตารางและข้อมูล', 'xls xlsx csv tsv json xml yaml yml sql db sqlite'],
  ['Source Code', 'py java c cpp h hpp cs js jsx ts tsx html css php vue rs go rb swift kt dart r m ipynb ino sh ps1'],
  ['ไฟล์บีบอัด', 'zip rar 7z tar gz'],
  ['รูปภาพและงานออกแบบ', 'jpg jpeg png svg webp gif bmp psd ai drawio'],
] as const;
const catalog = categories.map(([label, values]) => ({
  label, extensions: values.split(' ').map(normalizeFileExtension),
}));
const known = new Set(catalog.flatMap(group => group.extensions));
const button = 'rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-50';

export function FileExtensionSelectorDialog({ question, value, allowed, onSave, onClose }: {
  question?: number;
  value: string[];
  allowed?: string[];
  onSave: (value: string[]) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(value);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const groups = [...catalog, { label: 'ประเภทอื่น ๆ',
    extensions: [...new Set([...(allowed ?? []), ...selected])].filter(ext => !known.has(ext)) }];
  const permitted = (ext: string) => !allowed || allowed.includes(ext);
  const invalid = selected.filter(ext => !permitted(ext));
  const query = search.trim().toLowerCase().replace(/^\./, '');

  function add() {
    const extension = /^[.]?[a-z0-9]{1,20}$/i.test(custom.trim()) ? normalizeFileExtension(custom) : '';
    if (!extension || !permitted(extension) || selected.includes(extension)) {
      setError(!extension ? 'กรุณาระบุนามสกุลไฟล์ที่ถูกต้อง' : selected.includes(extension)
        ? 'เลือกนามสกุลนี้แล้ว' : 'นามสกุลนี้อยู่นอกประเภทไฟล์โดยรวม');
      return;
    }
    setSelected([...selected, extension]);
    setCustom('');
    setError('');
  }

  return createPortal(<Modal isOpen compactHeight maxWidth="4xl" onClose={onClose}
    title={question ? `กำหนดประเภทไฟล์ — ข้อที่ ${question}` : 'กำหนดประเภทไฟล์โดยรวม'}
    headerContent={<div className="space-y-2 px-6 py-3">
      <p className="text-xs text-slate-600">เลือกนามสกุลไฟล์ที่อนุญาตให้นักศึกษาส่ง</p>
      <input data-initial-focus aria-label="ค้นหานามสกุลไฟล์" placeholder="ค้นหานามสกุลไฟล์ เช่น .py"
        className="w-full rounded-xl border px-3 py-2 text-sm" value={search} onChange={event => setSearch(event.target.value)} />
      <div className="flex flex-wrap gap-1">{['', ...groups.map(group => group.label)].map(label =>
        <button key={label} type="button" aria-pressed={category === label}
          className={button + (category === label ? ' bg-blue-50 text-blue-800' : '')}
          onClick={() => setCategory(label)}>{label || 'ทั้งหมด'}</button>)}</div>
    </div>}
    footer={<>
      <span className="mr-auto max-w-full text-xs">เลือก {selected.length} ประเภท <span className="line-clamp-1 break-all font-mono">{selected.join(', ')}</span></span>
      <button type="button" className={button} onClick={() => { setSelected([]); setError(''); }}>ล้างการเลือก</button>
      <button type="button" className={button} onClick={onClose}>ยกเลิก</button>
      <button type="button" className={button + ' bg-blue-600 text-white'} disabled={invalid.length > 0} onClick={() => onSave(selected)}>บันทึกการเลือก</button>
    </>}>
    <div className="space-y-3">
      {invalid.length > 0 && <p role="alert" className="text-xs text-red-700">นำรายการที่อยู่นอกประเภทไฟล์โดยรวมออกก่อนบันทึก</p>}
      {groups.filter(group => !category || group.label === category).map(group => {
        const extensions = group.extensions.filter(ext => permitted(ext) || selected.includes(ext));
        const visible = extensions.filter(ext => ext.slice(1).includes(query));
        const available = extensions.filter(permitted);
        const complete = available.every(ext => selected.includes(ext));
        if (!visible.length) return null;
        return <section key={group.label} className="space-y-2 rounded-xl border p-3">
          <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">{group.label}</h4>
            <button type="button" className={button} disabled={!available.length} onClick={() => setSelected(complete
              ? selected.filter(ext => !available.includes(ext)) : [...new Set([...selected, ...available])])}>
              {complete ? 'ยกเลิกทั้งกลุ่ม' : 'เลือกทั้งกลุ่ม'}</button></div>
          <div className="flex flex-wrap gap-2">{visible.map(ext => <button type="button" key={ext} aria-pressed={selected.includes(ext)}
            className={button + ' font-mono aria-pressed:bg-blue-50 aria-pressed:text-blue-800'}
            onClick={() => setSelected(selected.includes(ext) ? selected.filter(item => item !== ext) : [...selected, ext])}>{ext}</button>)}</div>
        </section>;
      })}
      <div className="flex flex-wrap gap-2">
        <input className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm" aria-label="ระบุนามสกุลอื่น"
          placeholder="ระบุนามสกุลอื่น เช่น .vue" value={custom} onChange={event => setCustom(event.target.value)} />
        <button type="button" className={button} onClick={add}>เพิ่ม</button>
      </div>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  </Modal>, document.body);
}
