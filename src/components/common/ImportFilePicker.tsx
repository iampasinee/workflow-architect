import { useId } from 'react';

export function ImportFilePicker({ label, accept, fileName, busy, onChoose }: {
  label: string;
  accept: string;
  fileName: string;
  busy: boolean;
  onChoose: (file: File) => void;
}) {
  const id = useId();
  return <div className="flex flex-wrap items-center gap-3 text-sm">
    <input id={id} type="file" accept={accept} disabled={busy} className="peer sr-only"
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) onChoose(file);
        event.target.value = '';
      }} />
    <label htmlFor={id} className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600 peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
      {label}
    </label>
    <span className="break-all text-slate-600">{fileName || 'ยังไม่ได้เลือกไฟล์'}</span>
  </div>;
}
