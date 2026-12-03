export const maxImportFileBytes = 10 * 1024 * 1024;

export async function readCsvFile(file: File): Promise<string[][]> {
  if (file.size > maxImportFileBytes) throw new Error('กรุณาเลือกไฟล์ไม่เกิน 10 MB');
  const { parse } = await import('papaparse');
  const result = parse<string[]>(await file.text(), { delimiter: ',', skipEmptyLines: 'greedy' });
  if (result.errors.length) throw new Error('อ่าน CSV ไม่สำเร็จ กรุณาตรวจสอบเครื่องหมายคำพูดและคอลัมน์');
  return result.data;
}
