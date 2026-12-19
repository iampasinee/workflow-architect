import { useState } from 'react';
import type { ExamSession } from '../../types';
import { fileCountLabels, getExamQuestionCount, questionExtensionModeLabels, resolveQuestionPolicy } from '../../services/questionSubmission';

const pageSize = 10;

export function QuestionRequirementsTable({ exam }: { exam: Pick<ExamSession, 'questionCount' | 'fileRequirements'> }) {
  const [requestedPage, setPage] = useState(0);
  const count = getExamQuestionCount(exam.questionCount);
  const page = Math.min(requestedPage, Math.floor((count - 1) / pageSize));
  const start = page * pageSize + 1;
  const last = Math.min(count, start + pageSize - 1);
  return <section className="space-y-2" aria-label="เงื่อนไขการส่งไฟล์รายข้อ">
    <div className="overflow-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[420px] text-left text-xs">
        <thead className="bg-slate-100"><tr>{['ข้อสอบ', 'จำนวนไฟล์', 'นามสกุลไฟล์', 'เงื่อนไขเพิ่มเติม'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
        <tbody>{Array.from({ length: last - start + 1 }, (_, index) => {
          const number = start + index;
          const policy = resolveQuestionPolicy(exam, number);
          return <tr key={number} className="border-t border-slate-200 [&>td]:p-2">
            <td className="font-mono">{number}</td>
            <td>{policy.count ? `${fileCountLabels[policy.count.mode]} ${policy.count.count} ไฟล์` : 'ใช้ข้อกำหนดทั่วไป'}</td>
            <td>
              <div className={policy.allowAll ? undefined : 'font-mono'}>{policy.allowAll ? 'อนุญาตทุกนามสกุลไฟล์' : policy.extensions.join(', ') || '—'}</div>
              {exam.fileRequirements.extensionMode && <div className="text-slate-600">{questionExtensionModeLabels[policy.extensionMode]}</div>}
            </td>
            <td>{policy.quantities.map(({ extension, count: quantity }) => `${extension} อย่างน้อย ${quantity} ไฟล์`).join(' · ') || '—'}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {count > pageSize && <div className="flex items-center gap-3 text-xs">
      <button type="button" disabled={!page} onClick={() => setPage(page - 1)} className="text-blue-700 disabled:opacity-40">ข้อก่อนหน้า</button>
      <span>ข้อ {start}–{last} จาก {count}</span>
      <button type="button" disabled={last >= count} onClick={() => setPage(page + 1)} className="text-blue-700 disabled:opacity-40">ข้อถัดไป</button>
    </div>}
  </section>;
}
