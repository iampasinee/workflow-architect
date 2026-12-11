import { useState } from 'react';
import type { ExamWizardState } from '../../services/examWizard';
import { fileCountLabels, getExamQuestionCount, normalizedExtensions, questionPolicyError } from '../../services/questionSubmission';
import type { QuestionFileCountMode, QuestionSubmissionRequirement } from '../../types/questionSubmission';

const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm sm:w-auto';
const pageSize = 10;

export function QuestionSubmissionFields({ state, onChange }: {
  state: ExamWizardState;
  onChange: (value: ExamWizardState['questionRequirements']) => void;
}) {
  const [requestedPage, setPage] = useState(0);
  const entries = state.questionRequirements;
  const questions = getExamQuestionCount(state.questionCount);
  const page = Math.min(requestedPage, Math.floor((questions - 1) / pageSize));
  const start = page * pageSize + 1;
  const end = Math.min(questions, start + pageSize - 1);
  const availableExtensions = normalizedExtensions(state.acceptedExtensions).filter((ext) => /^\.[a-z0-9]+$/.test(ext));
  const problem = questionPolicyError({ questionCount: state.questionCount, fileRequirements: state });
  const change = (number: number, row: QuestionSubmissionRequirement) => onChange([
    ...(entries || []).filter((item) => item.questionNumber !== number),
    ...(row.fileCount || row.allowedExtensions !== undefined || row.requiredExtensionCounts?.length ? [row] : []),
  ]);

  return <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-3">
    <label className="flex items-center gap-2 text-sm font-semibold">
      <input type="checkbox" checked={entries !== undefined} onChange={(event) => onChange(event.target.checked ? [] : undefined)} />
      กำหนดเงื่อนไขการส่งไฟล์แยกรายข้อ
    </label>
    {entries && <>
      <p className="text-xs text-slate-600">แต่ละข้อใช้ข้อกำหนดทั่วไปจนกว่าจะเปิดเงื่อนไขเพิ่มเติม</p>
      {problem && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-800">{problem}</p>}
      {Array.from({ length: end - start + 1 }, (_, i) => {
        const number = start + i;
        const row = entries.find((item) => item.questionNumber === number) || { questionNumber: number };
        return <details key={number} className="rounded-lg border border-slate-200 p-2">
          <summary className="cursor-pointer text-sm font-semibold">ข้อ {number}</summary>
          <div className="mt-2 space-y-2 text-xs">
            <label className="flex gap-2"><input type="checkbox" checked={!!row.fileCount} onChange={(event) => change(number, { ...row, fileCount: event.target.checked ? { mode: 'exact', count: 1 } : undefined })} />กำหนดจำนวนไฟล์</label>
            {row.fileCount && <div className="flex flex-wrap gap-2">
              <label>เงื่อนไขจำนวนไฟล์<select className={inputClass} value={row.fileCount.mode}
                onChange={(event) => change(number, { ...row, fileCount: { count: row.fileCount!.count, mode: event.target.value as QuestionFileCountMode } })}>
                {Object.entries(fileCountLabels).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
              </select></label>
              <label>จำนวนไฟล์<input type="number" className={inputClass} min="1" step="1" value={row.fileCount.count || ''}
                onChange={(event) => change(number, { ...row, fileCount: { mode: row.fileCount!.mode, count: Number(event.target.value) } })} /></label>
            </div>}
            <label className="flex gap-2"><input type="checkbox" checked={row.allowedExtensions !== undefined}
              onChange={(event) => change(number, { ...row, allowedExtensions: event.target.checked ? [] : undefined })} />กำหนดนามสกุลไฟล์ที่อนุญาต</label>
            {row.allowedExtensions && <fieldset className="flex flex-wrap gap-2" aria-label="นามสกุลที่อนุญาต">
              {[...new Set([...availableExtensions, ...row.allowedExtensions])].map((ext) => <label key={ext} className="flex gap-1 rounded-lg border p-1.5 font-mono">
                <input type="checkbox" checked={row.allowedExtensions!.includes(ext)} onChange={(event) => change(number, {
                  ...row, allowedExtensions: event.target.checked ? [...row.allowedExtensions!, ext] : row.allowedExtensions!.filter((item) => item !== ext),
                })} />{ext}
              </label>)}
            </fieldset>}
            <details className="rounded-lg bg-slate-50 p-2">
              <summary className="cursor-pointer font-semibold">กำหนดประเภทและจำนวนไฟล์ที่ต้องส่ง</summary>
              <p className="mt-2">เลือกประเภทที่ต้องส่ง และจำนวนขั้นต่ำของแต่ละประเภท</p>
              <div className="mt-1 flex flex-wrap gap-3">{[...new Set([...(row.allowedExtensions || availableExtensions), ...(row.requiredExtensionCounts || []).map(({ extension }) => extension)])].map((ext) => {
                const quantities = row.requiredExtensionCounts || [];
                const entry = quantities.find((item) => item.extension === ext);
                const setType = (count?: number) => change(number, { ...row, requiredExtensionCounts: [
                  ...quantities.filter((item) => item.extension !== ext), ...(count === undefined ? [] : [{ extension: ext, count }]),
                ] });
                return <div key={ext} className="flex items-center gap-2">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={!!entry} onChange={(event) => setType(event.target.checked ? 1 : undefined)} />ต้องส่ง {ext}</label>
                  {entry && <input aria-label={`จำนวนขั้นต่ำ ${ext}`} type="number" min="1" step="1" value={entry.count || ''} className="w-16 rounded-md border p-1 font-mono" onChange={(event) => setType(Number(event.target.value))} />}
                </div>;
              })}</div>
            </details>
          </div>
        </details>;
      })}
      {questions > pageSize && <div className="flex items-center gap-3 text-xs">
        <button type="button" disabled={!page} onClick={() => setPage(page - 1)} className="text-blue-700 disabled:opacity-40">ข้อก่อนหน้า</button>
        <span>ข้อ {start}–{end} จาก {questions}</span>
        <button type="button" disabled={end >= questions} onClick={() => setPage(page + 1)} className="text-blue-700 disabled:opacity-40">ข้อถัดไป</button>
      </div>}
    </>}
  </div>;
}
