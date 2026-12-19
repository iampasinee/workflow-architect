import React from 'react';
import { useApp } from '../../context/AppContext';
import { academicPath, formatMajorLabel, isAcademicPathActive, matchesAcademicHierarchy } from '../../services/academicState';
import type { AcademicState } from '../../types/academic';

export interface AcademicSelection {
  facultyId: string;
  departmentId: string;
  majorId: string;
}

export const emptyAcademicSelection: AcademicSelection = {
  facultyId: '',
  departmentId: '',
  majorId: '',
};

export const defaultAcademicSelection = (state: AcademicState): AcademicSelection => {
  const faculty = state.faculties.find((item) => isAcademicPathActive(state, 'faculties', item.id));
  const department = state.departments.find((item) => item.facultyId === faculty?.id && isAcademicPathActive(state, 'departments', item.id));
  const major = state.majors.find((item) => item.departmentId === department?.id && isAcademicPathActive(state, 'majors', item.id));
  return { facultyId: faculty?.id || '', departmentId: department?.id || '', majorId: major?.id || '' };
};

interface AcademicCascadeProps {
  value: AcademicSelection;
  onChange: (value: AcademicSelection) => void;
  depth?: 1 | 2 | 3;
  activeOnly?: boolean;
  retained?: AcademicSelection;
  disabled?: boolean;
  required?: boolean;
  filter?: boolean;
  allowUnscoped?: boolean;
}

const selectClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 focus:outline-blue-600';

export const AcademicCascade: React.FC<AcademicCascadeProps> = (props) => {
  const { academicState } = useApp();
  return <AcademicCascadeView {...props} academicState={academicState} />;
};

export const AcademicCascadeView: React.FC<AcademicCascadeProps & { academicState: AcademicState }> = ({
  academicState,
  value,
  onChange,
  depth = 3,
  activeOnly = true,
  retained,
  disabled = false,
  required = false,
  filter = false,
  allowUnscoped = false,
}) => {
  const available = (tier: 'faculties' | 'departments' | 'majors', id: string) =>
    !activeOnly || isAcademicPathActive(academicState, tier, id) || retained?.[tier === 'faculties' ? 'facultyId' : tier === 'departments' ? 'departmentId' : 'majorId'] === id;
  const faculties = academicState.faculties.filter((item) => available('faculties', item.id));
  const departments = academicState.departments.filter((item) =>
    (item.facultyId === value.facultyId || (allowUnscoped && !value.facultyId)) && available('departments', item.id));
  const majors = academicState.majors.filter((item) => (allowUnscoped
    ? matchesAcademicHierarchy(academicPath(academicState, 'majors', item.id), { ...value, majorId: '' })
    : item.departmentId === value.departmentId) && available('majors', item.id));

  function changeParent(facultyId: string, departmentId: string) {
    if (!allowUnscoped) {
      onChange({ facultyId, departmentId, majorId: '' });
      return;
    }
    const department = academicState.departments.find(({ id }) => id === departmentId);
    if (facultyId && department?.facultyId !== facultyId) departmentId = '';
    const keepMajor = matchesAcademicHierarchy(academicPath(academicState, 'majors', value.majorId), { facultyId, departmentId, majorId: '' });
    onChange({ facultyId, departmentId, majorId: keepMajor ? value.majorId : '' });
  }
  const gridClass = depth === 1
    ? 'grid gap-3'
    : depth === 2
      ? 'grid gap-3 md:grid-cols-2'
      : 'grid gap-3 md:grid-cols-3';

  return (
    <div className={gridClass}>
      <label className="space-y-1 text-xs font-semibold text-slate-700">
        <span>คณะ{required && <span className="ml-1 text-red-500">*</span>}</span>
        <select
          aria-label={allowUnscoped ? 'คณะ' : undefined}
          required={required}
          value={value.facultyId}
          disabled={disabled}
          onChange={(event) => changeParent(event.target.value, allowUnscoped ? value.departmentId : '')}
          className={selectClass}
        >
          <option value="">{filter ? 'ทุกคณะ' : 'เลือกคณะ'}</option>
          {faculties.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      {depth >= 2 && <label className="space-y-1 text-xs font-semibold text-slate-700">
        <span>ภาควิชา{required && <span className="ml-1 text-red-500">*</span>}</span>
        <select
          aria-label={allowUnscoped ? 'ภาควิชา' : undefined}
          required={required}
          value={value.departmentId}
          disabled={disabled || (!allowUnscoped && !value.facultyId)}
          onChange={(event) => changeParent(value.facultyId, event.target.value)}
          className={selectClass}
        >
          <option value="">{filter ? 'ทุกภาควิชา' : 'เลือกภาควิชา'}</option>
          {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      {depth >= 3 && <label className="space-y-1 text-xs font-semibold text-slate-700">
        <span>สาขาวิชา{required && <span className="ml-1 text-red-500">*</span>}</span>
        <select
          aria-label={allowUnscoped ? 'สาขาวิชา' : undefined}
          required={required}
          value={value.majorId}
          disabled={disabled || (!allowUnscoped && !value.departmentId)}
          onChange={(event) => onChange({ ...value, majorId: event.target.value })}
          className={selectClass}
        >
          <option value="">{filter ? 'ทุกสาขาวิชา' : 'เลือกสาขาวิชา'}</option>
          {majors.map((item) => <option key={item.id} value={item.id}>{formatMajorLabel(item)}</option>)}
        </select>
      </label>}
    </div>
  );
};
