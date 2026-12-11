import { expect, test } from '@playwright/test';
import { initialTeachers } from '../src/data/initialData';
import { createInitialAcademicState } from '../src/services/academicState';
import { fixtureCourses } from './fixtures';
import { adminCatalog, advanceOpening, openingDialog } from './teachingAssignmentSupport';

test('faculty filters narrow candidates without discarding draft selections', async ({ page }) => {
  const academic = createInitialAcademicState();
  const faculty = { ...academic.faculties[0], id: 'faculty-test', code: 'TEST', name: 'คณะทดสอบ' };
  const department = { ...academic.departments[0], id: 'department-test', facultyId: faculty.id };
  academic.faculties.push(faculty);
  academic.departments.push(department);
  const teachers = initialTeachers.map((teacher, index) => index === 1
    ? { ...teacher, facultyId: faculty.id, departmentId: department.id } : teacher);
  const courses = fixtureCourses().map((course) => course.courseCode === 'QA999'
    ? { ...course, facultyId: faculty.id, departmentId: undefined } : course);
  await page.addInitScript(({ academic, courses, teachers }) => {
    localStorage.setItem('securelab_academic_state', JSON.stringify(academic));
    localStorage.setItem('securelab_academic_schema_version', '7');
    localStorage.setItem('securelab_courses', JSON.stringify(courses));
    localStorage.setItem('securelab_teachers', JSON.stringify(teachers));
  }, { academic, courses, teachers });
  await adminCatalog(page);
  await page.getByRole('button', { name: 'เปิดตอนเรียนใหม่', exact: true }).click();
  const dialog = openingDialog(page);
  const teacherFilter = dialog.getByLabel('คณะของอาจารย์');
  await expect(teacherFilter).toHaveValue('');
  await teacherFilter.selectOption(faculty.id);
  await expect(dialog.getByRole('radio')).toHaveCount(1);
  await dialog.getByLabel('ค้นหาอาจารย์ผู้สอนหลัก').fill('Anucha');
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  await dialog.getByLabel('ค้นหาอาจารย์ผู้สอนหลัก').fill('kanchana.p@');
  await dialog.getByRole('radio', { name: /Kanchana/ }).check();
  await teacherFilter.selectOption(academic.faculties[0].id);
  await expect(dialog.getByText(/อาจารย์ที่เลือกไว้ · .*Kanchana/)).toBeVisible();
  await advanceOpening(dialog);
  await expect(dialog.getByText(/อาจารย์ผู้สอนหลัก · .*Kanchana/)).toBeVisible();

  const courseFilter = dialog.getByLabel('คณะของรายวิชา');
  const courseSearch = dialog.getByLabel('ค้นหารายวิชาที่จะเปิด');
  await expect(courseFilter).toHaveValue('');
  await courseFilter.selectOption(faculty.id);
  await courseSearch.fill('CS301');
  await expect(dialog.getByRole('button', { name: 'เพิ่มรายวิชา CS301' })).toHaveCount(0);
  await courseSearch.fill('รายวิชาทดสอบปลายทาง');
  const add = dialog.getByRole('button', { name: 'เพิ่มรายวิชา QA999' });
  await add.click();
  await expect(add).toBeDisabled();
  await courseFilter.selectOption(academic.faculties[0].id);
  const remove = dialog.getByRole('button', { name: 'นำรายวิชา QA999 ออก' });
  await expect(remove.locator('svg')).toBeVisible();
  await expect(remove).toHaveText('');
  await remove.focus();
  await remove.press('Enter');
  await expect(remove).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /^ถัดไป/ })).toBeDisabled();
});
