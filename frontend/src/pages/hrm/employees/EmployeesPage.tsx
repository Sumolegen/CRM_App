import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { HrmLayout } from '../HrmLayout';
import { hrmService } from '../../../services/hrm.service';
import type {
  HrmEmployee,
  HrmDepartment,
  HrmDesignation,
  HrmBranch,
  HrmLocation,
  HrmJobGrade,
  HrmEmploymentType,
  HrmCostCenter,
  HrmJobRole,
  HrmEmployeeNominee,
} from '../../../types/hrm.types';
import { formatInr, formatIndianDate } from '../../../types/indian-hrms.constants';
import {
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  TrashIcon,
  EditIcon,
  XIcon,
  EyeIcon,
  ShieldIcon,
  ZapIcon,
  CheckIcon,
  MoreVerticalIcon,
} from '../../../components/common/Icons';

const getInitials = (firstName?: string, lastName?: string) => {
  const f = (firstName || '').trim().charAt(0);
  const l = (lastName || '').trim().charAt(0);
  return `${f}${l}`.toUpperCase() || 'EM';
};

type ModalTab = 'personal' | 'employment' | 'statutory';
type ViewTab = 'profile' | 'nominees' | 'history';
type LifecycleMode = 'confirm' | 'transfer' | 'promote';

const createEmptyForm = () => ({
  firstName: '',
  middleName: '',
  lastName: '',
  email: '',
  personalEmail: '',
  phone: '',
  gender: 'MALE',
  dateOfBirth: '',
  maritalStatus: 'SINGLE',
  bloodGroup: '',
  fatherOrSpouseName: '',
  emergencyContactName: '',
  emergencyContactRelation: '',
  emergencyContactPhone: '',
  isPersonWithDisability: false,
  disabilityType: '',
  branchId: '',
  departmentId: '',
  department: '',
  designationId: '',
  designation: '',
  locationId: '',
  costCenterId: '',
  jobRoleId: '',
  jobGradeId: '',
  employmentTypeId: '',
  reportingManagerId: '',
  employmentCategory: 'PERMANENT',
  skillCategory: 'SKILLED',
  status: 'ACTIVE' as HrmEmployee['status'],
  joiningDate: new Date().toISOString().split('T')[0],
  probationMonths: '6',
  contractStartDate: '',
  contractEndDate: '',
  noticePeriodDays: '60',
  salary: '',
  taxRegimePreference: 'NEW' as 'NEW' | 'OLD',
  pfApplicable: true,
  pfOnActualWages: false,
  vpfPercent: '0',
  esiApplicable: false,
  ptApplicable: true,
  lwfApplicable: true,
  gratuityEligible: true,
  otEligible: false,
  pan: '',
  aadhaar: '',
  uanNumber: '',
  pfMemberId: '',
  esiIpNumber: '',
  esiDispensary: '',
  bankName: '',
  bankBranch: '',
  accountHolderName: '',
  bankAccountNumber: '',
  ifscCode: '',
});

export const EmployeesPage: React.FC = () => {
  const [employees, setEmployees] = useState<HrmEmployee[]>([]);
  const [departments, setDepartments] = useState<HrmDepartment[]>([]);
  const [designations, setDesignations] = useState<HrmDesignation[]>([]);
  const [branches, setBranches] = useState<HrmBranch[]>([]);
  const [locations, setLocations] = useState<HrmLocation[]>([]);
  const [jobGrades, setJobGrades] = useState<HrmJobGrade[]>([]);
  const [employmentTypes, setEmploymentTypes] = useState<HrmEmploymentType[]>([]);
  const [costCenters, setCostCenters] = useState<HrmCostCenter[]>([]);
  const [jobRoles, setJobRoles] = useState<HrmJobRole[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');

  // Create / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab>('personal');
  const [editingEmployee, setEditingEmployee] = useState<HrmEmployee | null>(null);
  const [form, setForm] = useState(createEmptyForm());

  // 360 View Modal
  const [viewingEmployee, setViewingEmployee] = useState<HrmEmployee | null>(null);
  const [viewTab, setViewTab] = useState<ViewTab>('profile');
  const [unmaskedKyc, setUnmaskedKyc] = useState<any | null>(null);
  const [nominees, setNominees] = useState<HrmEmployeeNominee[]>([]);
  const [nomineeForm, setNomineeForm] = useState({
    name: '',
    relationship: 'SPOUSE',
    nominationFor: 'EPF' as HrmEmployeeNominee['nominationFor'],
    sharePercentage: '100',
    phone: '',
  });

  // Row Action Menu (Three Dots)
  const [openMenu, setOpenMenu] = useState<{
    emp: HrmEmployee;
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const closeMenu = () => setOpenMenu(null);
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.hrm-action-menu, .hrm-action-trigger')) return;
      closeMenu();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    window.addEventListener('click', handleOutsideClick);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openMenu]);

  const toggleRowMenu = (e: React.MouseEvent<HTMLButtonElement>, emp: HrmEmployee) => {
    e.stopPropagation();
    if (openMenu?.emp.id === emp.id) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 220;
    const estimatedHeight = 190;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    setOpenMenu({
      emp,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
      openUp,
    });
  };

  // Lifecycle Action Modal (Confirm / Transfer / Promote)
  const [lifecycleEmp, setLifecycleEmp] = useState<HrmEmployee | null>(null);
  const [lifecycleMode, setLifecycleMode] = useState<LifecycleMode>('confirm');
  const [lifecycleForm, setLifecycleForm] = useState({
    effectiveDate: new Date().toISOString().split('T')[0],
    remarks: '',
    branchId: '',
    departmentId: '',
    locationId: '',
    reportingManagerId: '',
    designationId: '',
    jobGradeId: '',
    newSalary: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [empRes, deptRes, desRes, brRes, locRes, grRes, etRes, ccRes, jrRes] = await Promise.all([
        hrmService.getEmployees(),
        hrmService.getDepartments().catch(() => ({ data: [] })),
        hrmService.getDesignations().catch(() => ({ data: [] })),
        hrmService.getBranches().catch(() => ({ data: [] })),
        hrmService.getLocations().catch(() => ({ data: [] })),
        hrmService.getJobGrades().catch(() => ({ data: [] })),
        hrmService.getEmploymentTypes().catch(() => ({ data: [] })),
        hrmService.getCostCenters().catch(() => ({ data: [] })),
        hrmService.getJobRoles().catch(() => ({ data: [] })),
      ]);
      setEmployees((empRes as any)?.data || []);
      setDepartments((deptRes as any)?.data || []);
      setDesignations((desRes as any)?.data || []);
      setBranches((brRes as any)?.data || []);
      setLocations((locRes as any)?.data || []);
      setJobGrades((grRes as any)?.data || []);
      setEmploymentTypes((etRes as any)?.data || []);
      setCostCenters((ccRes as any)?.data || []);
      setJobRoles((jrRes as any)?.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load employee directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const name = `${e.firstName || ''} ${e.lastName || ''}`.toLowerCase();
      const matchSearch =
        !q ||
        name.includes(q) ||
        (e.email || '').toLowerCase().includes(q) ||
        (e.employeeNumber || '').toLowerCase().includes(q) ||
        (e.department || '').toLowerCase().includes(q) ||
        (e.designation || '').toLowerCase().includes(q) ||
        (e.branchName || '').toLowerCase().includes(q) ||
        (e.uanNumber || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || e.status === statusFilter;
      const matchBranch = branchFilter === 'ALL' || e.branchId === branchFilter;
      return matchSearch && matchStatus && matchBranch;
    });
  }, [employees, search, statusFilter, branchFilter]);

  const openCreateModal = () => {
    setEditingEmployee(null);
    const blank = createEmptyForm();
    if (branches.length > 0) blank.branchId = branches[0].id;
    setForm(blank);
    setModalTab('personal');
    setShowModal(true);
  };

  const openEditModal = (emp: HrmEmployee) => {
    setEditingEmployee(emp);
    setForm({
      ...createEmptyForm(),
      firstName: emp.firstName || '',
      middleName: emp.middleName || '',
      lastName: emp.lastName || '',
      email: emp.email || '',
      personalEmail: emp.personalEmail || '',
      phone: emp.phone || '',
      gender: emp.gender || 'MALE',
      dateOfBirth: emp.dateOfBirth ? emp.dateOfBirth.slice(0, 10) : '',
      maritalStatus: emp.maritalStatus || 'SINGLE',
      bloodGroup: emp.bloodGroup || '',
      fatherOrSpouseName: emp.fatherOrSpouseName || '',
      emergencyContactName: emp.emergencyContactName || '',
      emergencyContactRelation: emp.emergencyContactRelation || '',
      emergencyContactPhone: emp.emergencyContactPhone || '',
      isPersonWithDisability: Boolean(emp.isPersonWithDisability),
      disabilityType: emp.disabilityType || '',
      branchId: emp.branchId || '',
      departmentId: emp.departmentId || '',
      department: emp.department || '',
      designationId: emp.designationId || '',
      designation: emp.designation || '',
      locationId: emp.locationId || '',
      costCenterId: emp.costCenterId || '',
      jobRoleId: emp.jobRoleId || '',
      jobGradeId: emp.jobGradeId || '',
      employmentTypeId: emp.employmentTypeId || '',
      reportingManagerId: emp.reportingManagerId || '',
      employmentCategory: emp.employmentCategory || 'PERMANENT',
      skillCategory: emp.skillCategory || 'SKILLED',
      status: emp.status || 'ACTIVE',
      joiningDate: emp.joiningDate ? emp.joiningDate.slice(0, 10) : '',
      probationMonths: String(emp.probationMonths ?? 6),
      contractStartDate: emp.contractStartDate ? emp.contractStartDate.slice(0, 10) : '',
      contractEndDate: emp.contractEndDate ? emp.contractEndDate.slice(0, 10) : '',
      noticePeriodDays: String(emp.noticePeriodDays ?? 60),
      salary: emp.salary !== undefined && emp.salary !== null ? String(emp.salary) : '',
      taxRegimePreference: (emp.taxRegimePreference as 'NEW' | 'OLD') || 'NEW',
      pfApplicable: emp.pfApplicable !== false,
      pfOnActualWages: Boolean(emp.pfOnActualWages),
      vpfPercent: String(emp.vpfPercent ?? 0),
      esiApplicable: Boolean(emp.esiApplicable),
      ptApplicable: emp.ptApplicable !== false,
      lwfApplicable: emp.lwfApplicable !== false,
      gratuityEligible: emp.gratuityEligible !== false,
      otEligible: Boolean(emp.otEligible),
      uanNumber: emp.uanNumber || '',
      pfMemberId: emp.pfMemberId || '',
      esiIpNumber: emp.esiIpNumber || '',
      esiDispensary: emp.esiDispensary || '',
      bankName: emp.bankName || '',
      bankBranch: emp.bankBranch || '',
      accountHolderName: emp.accountHolderName || '',
      ifscCode: emp.ifscCode || '',
      // Leave pan/aadhaar/bankAccountNumber blank on edit unless changing!
      pan: '',
      aadhaar: '',
      bankAccountNumber: '',
    });
    setModalTab('personal');
    setShowModal(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.email.trim()) return;

    const payload: any = {
      firstName: form.firstName.trim(),
      middleName: form.middleName.trim() || undefined,
      lastName: form.lastName.trim() || '-',
      email: form.email.trim(),
      personalEmail: form.personalEmail.trim() || undefined,
      phone: form.phone.trim() || undefined,
      gender: form.gender || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      maritalStatus: form.maritalStatus || undefined,
      bloodGroup: form.bloodGroup || undefined,
      fatherOrSpouseName: form.fatherOrSpouseName.trim() || undefined,
      emergencyContactName: form.emergencyContactName.trim() || undefined,
      emergencyContactRelation: form.emergencyContactRelation.trim() || undefined,
      emergencyContactPhone: form.emergencyContactPhone.trim() || undefined,
      isPersonWithDisability: form.isPersonWithDisability,
      disabilityType: form.disabilityType.trim() || undefined,
      branchId: form.branchId || undefined,
      departmentId: form.departmentId || undefined,
      department: !form.departmentId && form.department.trim() ? form.department.trim() : undefined,
      designationId: form.designationId || undefined,
      designation: !form.designationId && form.designation.trim() ? form.designation.trim() : undefined,
      locationId: form.locationId || undefined,
      costCenterId: form.costCenterId || undefined,
      jobRoleId: form.jobRoleId || undefined,
      jobGradeId: form.jobGradeId || undefined,
      employmentTypeId: form.employmentTypeId || undefined,
      reportingManagerId: form.reportingManagerId || undefined,
      employmentCategory: form.employmentCategory,
      skillCategory: form.skillCategory,
      status: form.status,
      joiningDate: form.joiningDate || undefined,
      probationMonths: Number(form.probationMonths || 0),
      contractStartDate: form.contractStartDate || undefined,
      contractEndDate: form.contractEndDate || undefined,
      noticePeriodDays: Number(form.noticePeriodDays || 30),
      salary: form.salary.trim() === '' ? undefined : Number(form.salary),
      currency: 'INR',
      taxRegimePreference: form.taxRegimePreference,
      pfApplicable: form.pfApplicable,
      pfOnActualWages: form.pfOnActualWages,
      vpfPercent: Number(form.vpfPercent || 0),
      esiApplicable: form.esiApplicable,
      ptApplicable: form.ptApplicable,
      lwfApplicable: form.lwfApplicable,
      gratuityEligible: form.gratuityEligible,
      otEligible: form.otEligible,
      uanNumber: form.uanNumber.trim() || undefined,
      pfMemberId: form.pfMemberId.trim() || undefined,
      esiIpNumber: form.esiIpNumber.trim() || undefined,
      esiDispensary: form.esiDispensary.trim() || undefined,
      bankName: form.bankName.trim() || undefined,
      bankBranch: form.bankBranch.trim() || undefined,
      accountHolderName: form.accountHolderName.trim() || undefined,
      ifscCode: form.ifscCode.trim().toUpperCase() || undefined,
    };

    if (form.pan.trim()) payload.pan = form.pan.trim().toUpperCase();
    if (form.aadhaar.trim()) payload.aadhaar = form.aadhaar.trim();
    if (form.bankAccountNumber.trim()) payload.bankAccountNumber = form.bankAccountNumber.trim();

    try {
      setSaving(true);
      setError(null);
      if (editingEmployee) {
        await hrmService.updateEmployee(editingEmployee.id, payload);
        setSuccess(`Employee ${payload.firstName} ${payload.lastName} updated`);
      } else {
        await hrmService.createEmployee(payload);
        setSuccess(`Employee ${payload.firstName} ${payload.lastName} onboarded with encrypted Indian KYC`);
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save employee');
    } finally {
      setSaving(false);
    }
  };

  const openView360 = async (emp: HrmEmployee) => {
    try {
      setError(null);
      setUnmaskedKyc(null);
      setViewTab('profile');
      const full = await hrmService.getEmployee(emp.id);
      setViewingEmployee(full);
      setNominees(full.nominees || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load full employee profile');
    }
  };

  const handleRevealKyc = async () => {
    if (!viewingEmployee) return;
    if (!window.confirm('Revealing unmasked PAN, Aadhaar & Bank Account is logged in the Audit Trail under DPDP Act 2023. Proceed?')) return;
    try {
      const kyc = await hrmService.getUnmaskedStatutory(viewingEmployee.id);
      setUnmaskedKyc(kyc);
      setSuccess('Statutory KYC unlocked for session and audit-logged');
    } catch (err: any) {
      setError(err?.message || 'Not authorized to unmask statutory PII');
    }
  };

  const handleAddNominee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingEmployee) return;
    try {
      await hrmService.addNominee(viewingEmployee.id, {
        ...nomineeForm,
        sharePercentage: Number(nomineeForm.sharePercentage || 100),
      });
      const res = await hrmService.getNominees(viewingEmployee.id);
      setNominees(res?.data || []);
      setNomineeForm({ name: '', relationship: 'SPOUSE', nominationFor: 'EPF', sharePercentage: '100', phone: '' });
      setSuccess('Statutory nominee added');
    } catch (err: any) {
      setError(err?.message || 'Failed to add nominee');
    }
  };

  const openLifecycle = (emp: HrmEmployee, mode: LifecycleMode) => {
    setLifecycleEmp(emp);
    setLifecycleMode(mode);
    setLifecycleForm({
      effectiveDate: new Date().toISOString().split('T')[0],
      remarks: '',
      branchId: emp.branchId || '',
      departmentId: emp.departmentId || '',
      locationId: emp.locationId || '',
      reportingManagerId: emp.reportingManagerId || '',
      designationId: emp.designationId || '',
      jobGradeId: emp.jobGradeId || '',
      newSalary: emp.salary ? String(emp.salary) : '',
    });
  };

  const submitLifecycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lifecycleEmp) return;
    try {
      setSaving(true);
      if (lifecycleMode === 'confirm') {
        await hrmService.confirmProbation(lifecycleEmp.id, {
          confirmationDate: lifecycleForm.effectiveDate,
          remarks: lifecycleForm.remarks || 'Probation completed satisfactorily',
        });
        setSuccess(`${lifecycleEmp.firstName} confirmed`);
      } else if (lifecycleMode === 'transfer') {
        await hrmService.transferEmployee(lifecycleEmp.id, {
          branchId: lifecycleForm.branchId || undefined,
          departmentId: lifecycleForm.departmentId || undefined,
          locationId: lifecycleForm.locationId || undefined,
          reportingManagerId: lifecycleForm.reportingManagerId || undefined,
          effectiveDate: lifecycleForm.effectiveDate,
          reason: lifecycleForm.remarks || 'Organizational transfer',
        });
        setSuccess(`${lifecycleEmp.firstName} transferred`);
      } else {
        await hrmService.promoteEmployee(lifecycleEmp.id, {
          designationId: lifecycleForm.designationId || undefined,
          jobGradeId: lifecycleForm.jobGradeId || undefined,
          newSalary: lifecycleForm.newSalary ? Number(lifecycleForm.newSalary) : undefined,
          effectiveDate: lifecycleForm.effectiveDate,
          remarks: lifecycleForm.remarks || 'Annual appraisal promotion',
        });
        setSuccess(`${lifecycleEmp.firstName} promoted`);
      }
      setLifecycleEmp(null);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Lifecycle action failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Soft-delete this employee record? Audit & statutory history remain preserved.')) return;
    try {
      await hrmService.deleteEmployee(id);
      setSuccess('Employee archived successfully');
      loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete employee');
    }
  };

  const getStatusClass = (status?: string) => {
    if (status === 'ACTIVE') return 'is-active';
    if (status === 'ON_LEAVE') return 'is-leave';
    if (status === 'TERMINATED' || status === 'RESIGNED') return 'is-terminated';
    return 'is-inactive';
  };

  return (
    <HrmLayout
      title="Indian Employee Directory & Lifecycle"
      subtitle="Manage workforce onboarding, Indian KYC (PAN, Aadhaar, UAN, ESIC, Bank IFSC), probation confirmations, transfers & promotions"
      activeTab="employees"
      error={error}
      success={success}
      onDismissError={() => setError(null)}
      onDismissSuccess={() => setSuccess(null)}
      actions={
        <>
          <button type="button" onClick={openCreateModal} className="erp-btn erp-btn-primary">
            <PlusIcon size={15} />
            <span>Onboard Employee</span>
          </button>
          <button type="button" onClick={loadData} className="erp-btn erp-btn-secondary" disabled={loading}>
            <RefreshCwIcon size={15} />
            <span>Refresh</span>
          </button>
        </>
      }
    >
      {/* Search & Filters */}
      <div className="hrm-toolbar-card">
        <div className="hrm-search-field">
          <SearchIcon size={16} className="hrm-search-field-icon" aria-hidden="true" />
          <input
            type="text"
            className="hrm-search-field-input"
            placeholder="Search by name, EMP ID, UAN, department, branch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="hrm-search-clear-btn" onClick={() => setSearch('')}>
              <XIcon size={14} />
            </button>
          )}
        </div>

        <div className="hrm-toolbar-controls">
          <select className="hrm-filter-select" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
            <option value="ALL">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name} ({b.state})</option>
            ))}
          </select>

          <select className="hrm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="INACTIVE">Inactive</option>
            <option value="RESIGNED">Resigned</option>
            <option value="TERMINATED">Terminated</option>
          </select>

          <span className="hrm-count-pill">
            {filtered.length} {filtered.length === 1 ? 'employee' : 'employees'}
          </span>
        </div>
      </div>

      {/* Directory Table */}
      <div className="hrm-table-card">
        <div className="hrm-table-scroll">
          <table className="hrm-data-table">
            <thead>
              <tr>
                <th>EMP ID</th>
                <th>Employee</th>
                <th>Branch &amp; State</th>
                <th>Dept &amp; Designation</th>
                <th>Category</th>
                <th className="is-right">Annual CTC (₹)</th>
                <th>Masked KYC</th>
                <th>Status</th>
                <th className="is-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="hrm-table-empty">Loading employees...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="hrm-table-empty">No employees found matching criteria.</td></tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id}>
                    <td><span className="hrm-id-badge">{emp.employeeNumber}</span></td>
                    <td>
                      <div className="hrm-emp-cell">
                        <span className="hrm-emp-avatar">{getInitials(emp.firstName, emp.lastName)}</span>
                        <div className="hrm-contact-cell">
                          <span className="hrm-emp-name">{emp.firstName} {emp.lastName}</span>
                          <span className="hrm-contact-phone">{emp.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{emp.branchName || emp.location || '—'}</span>
                        <span className="hrm-contact-phone">{emp.branchState || ''}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{emp.department || '—'}</span>
                        <span className="hrm-contact-phone">{emp.designation || '—'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className="hrm-cell-text">{emp.employmentCategory || 'PERMANENT'}</span>
                        <span className="hrm-contact-phone">{emp.taxRegimePreference || 'NEW'} Regime</span>
                      </div>
                    </td>
                    <td className="is-right">
                      <span className="hrm-salary-val">{formatInr(emp.salary)}</span>
                    </td>
                    <td>
                      <div className="hrm-contact-cell" style={{ fontSize: 11.5 }}>
                        <span>PAN: <strong>{emp.panMasked || '—'}</strong></span>
                        <span className="hrm-cell-muted">UAN: {emp.uanNumber || '—'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hrm-contact-cell">
                        <span className={`hrm-status-pill ${getStatusClass(emp.status)}`}>{emp.status}</span>
                        {emp.employmentStatusDetail === 'PROBATION' && (
                          <span style={{ fontSize: 10.5, color: '#b45309', fontWeight: 700, marginTop: 2 }}>On Probation</span>
                        )}
                      </div>
                    </td>
                    <td className="is-right">
                      <button
                        type="button"
                        onClick={(e) => toggleRowMenu(e, emp)}
                        className={`erp-btn-icon hrm-action-trigger ${openMenu?.emp.id === emp.id ? 'is-open' : ''}`}
                        title="More actions"
                        aria-label={`Actions for ${emp.firstName} ${emp.lastName}`}
                        aria-haspopup="menu"
                        aria-expanded={openMenu?.emp.id === emp.id}
                      >
                        <MoreVerticalIcon size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Three-Dots Row Action Menu */}
      {openMenu && (
        <div
          className="hrm-action-menu"
          role="menu"
          style={{
            top: openMenu.top,
            left: openMenu.left,
            transform: openMenu.openUp ? 'translateY(-100%)' : undefined,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            className="hrm-action-menu-item"
            onClick={() => {
              const target = openMenu.emp;
              setOpenMenu(null);
              openView360(target);
            }}
          >
            <EyeIcon size={15} />
            <span>View 360 Profile &amp; KYC</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="hrm-action-menu-item"
            onClick={() => {
              const target = openMenu.emp;
              setOpenMenu(null);
              openEditModal(target);
            }}
          >
            <EditIcon size={15} />
            <span>Edit Employee</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="hrm-action-menu-item"
            onClick={() => {
              const target = openMenu.emp;
              setOpenMenu(null);
              openLifecycle(
                target,
                target.employmentStatusDetail === 'PROBATION' ? 'confirm' : 'transfer',
              );
            }}
          >
            <ZapIcon size={15} />
            <span>
              {openMenu.emp.employmentStatusDetail === 'PROBATION'
                ? 'Confirm Probation'
                : 'Transfer / Promote'}
            </span>
          </button>

          <div className="hrm-action-menu-divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="hrm-action-menu-item is-danger"
            onClick={() => {
              const targetId = openMenu.emp.id;
              setOpenMenu(null);
              handleDelete(targetId);
            }}
          >
            <TrashIcon size={15} />
            <span>Archive Employee</span>
          </button>
        </div>
      )}

      {/* ONBOARD / EDIT TABBED MODAL */}
      {showModal && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div
            className="erp-modal hrm-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="emp-edit-modal-title"
          >
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  {editingEmployee
                    ? getInitials(form.firstName || editingEmployee.firstName, form.lastName || editingEmployee.lastName)
                    : '+'}
                </span>
                <div className="hrm-profile-heading-group">
                  <div className="hrm-profile-title-row">
                    <h2 id="emp-edit-modal-title" className="hrm-profile-name">
                      {editingEmployee ? 'Edit Employee' : 'Onboard New Employee'}
                    </h2>
                    {editingEmployee?.employeeNumber && (
                      <span className="hrm-id-badge">{editingEmployee.employeeNumber}</span>
                    )}
                  </div>
                  <div className="hrm-profile-meta">
                    <span>
                      {editingEmployee
                        ? 'Update personal info, branch assignment, and statutory details'
                        : 'Add employee details, Indian KYC, and payroll configuration'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="hrm-view-tabs" role="tablist" aria-label="Employee form sections">
              {([
                ['personal', '1. Personal & Contact'],
                ['employment', '2. Employment & Branch'],
                ['statutory', '3. Indian Statutory & Bank'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={modalTab === key}
                  className={`hrm-view-tab ${modalTab === key ? 'is-active' : ''}`}
                  onClick={() => setModalTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveEmployee} className="hrm-edit-form">
              <div className="hrm-edit-body">
                {modalTab === 'personal' && (
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">First Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.firstName}
                          onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Middle Name</label>
                        <input
                          className="hrm-form-control"
                          value={form.middleName}
                          onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Last Name *</label>
                        <input
                          className="hrm-form-control"
                          required
                          value={form.lastName}
                          onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Official Email *</label>
                        <input
                          type="email"
                          className="hrm-form-control"
                          required
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Personal Email</label>
                        <input
                          type="email"
                          className="hrm-form-control"
                          placeholder="personal@email.com"
                          value={form.personalEmail}
                          onChange={(e) => setForm({ ...form, personalEmail: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Mobile Number</label>
                        <input
                          className="hrm-form-control"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder="+91 98765 43210"
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Gender</label>
                        <select
                          className="hrm-form-control"
                          value={form.gender}
                          onChange={(e) => setForm({ ...form, gender: e.target.value })}
                        >
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Date of Birth</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={form.dateOfBirth}
                          onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Marital Status</label>
                        <select
                          className="hrm-form-control"
                          value={form.maritalStatus}
                          onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
                        >
                          <option value="SINGLE">Single</option>
                          <option value="MARRIED">Married</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Blood Group</label>
                        <input
                          className="hrm-form-control"
                          value={form.bloodGroup}
                          onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                          placeholder="O+, A+, B+"
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Father / Spouse Name (EPF Form)</label>
                        <input
                          className="hrm-form-control"
                          value={form.fatherOrSpouseName}
                          onChange={(e) => setForm({ ...form, fatherOrSpouseName: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Emergency Contact Name</label>
                        <input
                          className="hrm-form-control"
                          value={form.emergencyContactName}
                          onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Emergency Phone</label>
                        <input
                          className="hrm-form-control"
                          value={form.emergencyContactPhone}
                          onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                        />
                      </div>
                    </div>

                    <label className="hrm-check-card">
                      <input
                        type="checkbox"
                        checked={form.isPersonWithDisability}
                        onChange={(e) =>
                          setForm({ ...form, isPersonWithDisability: e.target.checked })
                        }
                      />
                      <span>
                        Person with Benchmark Disability (Divyangjan — qualifies for higher ₹25,000 ESIC wage ceiling)
                      </span>
                    </label>
                  </div>
                )}

                {modalTab === 'employment' && (
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Indian Branch (State PT/LWF)</label>
                        <select
                          className="hrm-form-control"
                          value={form.branchId}
                          onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                        >
                          <option value="">Select Branch</option>
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.state})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Department</label>
                        <select
                          className="hrm-form-control"
                          value={form.departmentId}
                          onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                        >
                          <option value="">Select Department</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Designation</label>
                        <select
                          className="hrm-form-control"
                          value={form.designationId}
                          onChange={(e) => setForm({ ...form, designationId: e.target.value })}
                        >
                          <option value="">Select Designation</option>
                          {designations.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Work Location</label>
                        <select
                          className="hrm-form-control"
                          value={form.locationId}
                          onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                        >
                          <option value="">Select Location</option>
                          {locations.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Cost Centre</label>
                        <select
                          className="hrm-form-control"
                          value={form.costCenterId}
                          onChange={(e) => setForm({ ...form, costCenterId: e.target.value })}
                        >
                          <option value="">None</option>
                          {costCenters.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.code} - {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Reporting Manager</label>
                        <select
                          className="hrm-form-control"
                          value={form.reportingManagerId}
                          onChange={(e) =>
                            setForm({ ...form, reportingManagerId: e.target.value })
                          }
                        >
                          <option value="">Top-level / None</option>
                          {employees
                            .filter((m) => m.id !== editingEmployee?.id)
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.firstName} {m.lastName} ({m.employeeNumber})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-4">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Category (Gratuity Rule)</label>
                        <select
                          className="hrm-form-control"
                          value={form.employmentCategory}
                          onChange={(e) =>
                            setForm({ ...form, employmentCategory: e.target.value })
                          }
                        >
                          <option value="PERMANENT">Permanent (5y Gratuity)</option>
                          <option value="FIXED_TERM">Fixed-Term (1y Gratuity)</option>
                          <option value="CONTRACT">Contract</option>
                          <option value="CONSULTANT">Consultant</option>
                          <option value="INTERN">Intern / Apprentice</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Skill Level (Min Wage)</label>
                        <select
                          className="hrm-form-control"
                          value={form.skillCategory}
                          onChange={(e) => setForm({ ...form, skillCategory: e.target.value })}
                        >
                          <option value="UNSKILLED">Unskilled</option>
                          <option value="SEMI_SKILLED">Semi-Skilled</option>
                          <option value="SKILLED">Skilled</option>
                          <option value="HIGHLY_SKILLED">Highly Skilled</option>
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Annual CTC (₹ INR)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={form.salary}
                          onChange={(e) => setForm({ ...form, salary: e.target.value })}
                          placeholder="900000"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Joining Date</label>
                        <input
                          type="date"
                          className="hrm-form-control"
                          value={form.joiningDate}
                          onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Employment Type</label>
                        <select
                          className="hrm-form-control"
                          value={form.employmentTypeId}
                          onChange={(e) =>
                            setForm({ ...form, employmentTypeId: e.target.value })
                          }
                        >
                          <option value="">Select</option>
                          {employmentTypes.map((et) => (
                            <option key={et.id} value={et.id}>
                              {et.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Job Grade</label>
                        <select
                          className="hrm-form-control"
                          value={form.jobGradeId}
                          onChange={(e) => setForm({ ...form, jobGradeId: e.target.value })}
                        >
                          <option value="">Select Grade</option>
                          {jobGrades.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.gradeName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Job Role</label>
                        <select
                          className="hrm-form-control"
                          value={form.jobRoleId}
                          onChange={(e) => setForm({ ...form, jobRoleId: e.target.value })}
                        >
                          <option value="">Select Role</option>
                          {jobRoles.map((jr) => (
                            <option key={jr.id} value={jr.id}>
                              {jr.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Probation (Months)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={form.probationMonths}
                          onChange={(e) => setForm({ ...form, probationMonths: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Notice Period (Days)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          value={form.noticePeriodDays}
                          onChange={(e) => setForm({ ...form, noticePeriodDays: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {modalTab === 'statutory' && (
                  <div className="hrm-form-stack">
                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">
                          PAN {editingEmployee?.panMasked ? `(Saved: ${editingEmployee.panMasked})` : ''}
                        </label>
                        <input
                          className="hrm-form-control"
                          value={form.pan}
                          onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                          placeholder="ABCDE1234F"
                          maxLength={10}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">
                          Aadhaar {editingEmployee?.aadhaarMasked ? `(${editingEmployee.aadhaarMasked})` : ''}
                        </label>
                        <input
                          className="hrm-form-control"
                          value={form.aadhaar}
                          onChange={(e) => setForm({ ...form, aadhaar: e.target.value })}
                          placeholder="12-digit Aadhaar (AES encrypted)"
                          maxLength={14}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">EPF UAN (12-digit)</label>
                        <input
                          className="hrm-form-control"
                          value={form.uanNumber}
                          onChange={(e) => setForm({ ...form, uanNumber: e.target.value })}
                          placeholder="100900123456"
                        />
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">PF Member ID</label>
                        <input
                          className="hrm-form-control"
                          value={form.pfMemberId}
                          onChange={(e) => setForm({ ...form, pfMemberId: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">ESI IP Number</label>
                        <input
                          className="hrm-form-control"
                          value={form.esiIpNumber}
                          onChange={(e) => setForm({ ...form, esiIpNumber: e.target.value })}
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Tax Regime (IT Act 2025)</label>
                        <select
                          className="hrm-form-control"
                          value={form.taxRegimePreference}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              taxRegimePreference: e.target.value as 'NEW' | 'OLD',
                            })
                          }
                        >
                          <option value="NEW">New Regime (Sec 202 Default)</option>
                          <option value="OLD">Old Regime (80C / HRA Exemptions)</option>
                        </select>
                      </div>
                    </div>

                    <div className="hrm-form-grid-3">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Bank Name</label>
                        <input
                          className="hrm-form-control"
                          value={form.bankName}
                          onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                          placeholder="HDFC / SBI / ICICI"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">
                          Bank Account {editingEmployee?.bankAccountMasked ? `(${editingEmployee.bankAccountMasked})` : ''}
                        </label>
                        <input
                          className="hrm-form-control"
                          value={form.bankAccountNumber}
                          onChange={(e) =>
                            setForm({ ...form, bankAccountNumber: e.target.value })
                          }
                          placeholder="Encrypted Account No"
                        />
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">IFSC Code</label>
                        <input
                          className="hrm-form-control"
                          value={form.ifscCode}
                          onChange={(e) =>
                            setForm({ ...form, ifscCode: e.target.value.toUpperCase() })
                          }
                          placeholder="HDFC0001234"
                          maxLength={11}
                        />
                      </div>
                    </div>

                    <div className="hrm-check-grid">
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.pfApplicable}
                          onChange={(e) => setForm({ ...form, pfApplicable: e.target.checked })}
                        />
                        <span>EPF Applicable</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.pfOnActualWages}
                          onChange={(e) =>
                            setForm({ ...form, pfOnActualWages: e.target.checked })
                          }
                        />
                        <span>PF Above ₹25k Cap</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.esiApplicable}
                          onChange={(e) => setForm({ ...form, esiApplicable: e.target.checked })}
                        />
                        <span>ESIC Covered</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.ptApplicable}
                          onChange={(e) => setForm({ ...form, ptApplicable: e.target.checked })}
                        />
                        <span>Professional Tax</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.lwfApplicable}
                          onChange={(e) => setForm({ ...form, lwfApplicable: e.target.checked })}
                        />
                        <span>Labour Welfare Fund</span>
                      </label>
                      <label className="hrm-check-card">
                        <input
                          type="checkbox"
                          checked={form.gratuityEligible}
                          onChange={(e) =>
                            setForm({ ...form, gratuityEligible: e.target.checked })
                          }
                        />
                        <span>Gratuity Eligible</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              <div className="hrm-edit-footer">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="erp-btn erp-btn-secondary"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editingEmployee ? 'Save Updates' : 'Complete Onboarding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW 360 PROFILE MODAL */}
      {viewingEmployee && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingEmployee(null);
          }}
        >
          <div className="erp-modal hrm-profile-modal" role="dialog" aria-modal="true" aria-labelledby="emp-view360-title">
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  {getInitials(viewingEmployee.firstName, viewingEmployee.lastName)}
                </span>
                <div className="hrm-profile-heading-group">
                  <div className="hrm-profile-title-row">
                    <h2 id="emp-view360-title" className="hrm-profile-name">
                      {viewingEmployee.firstName} {viewingEmployee.lastName}
                    </h2>
                    <span className="hrm-id-badge">{viewingEmployee.employeeNumber}</span>
                    <span className={`hrm-status-pill ${getStatusClass(viewingEmployee.status)}`}>
                      {(viewingEmployee.status || 'ACTIVE').replace('_', ' ')}
                    </span>
                  </div>
                  <div className="hrm-profile-meta">
                    <span>{viewingEmployee.designation || 'Member'}</span>
                    <span aria-hidden="true">•</span>
                    <span>{viewingEmployee.department || 'General'}</span>
                    <span aria-hidden="true">•</span>
                    <span>
                      {viewingEmployee.branchName || 'HQ'} ({viewingEmployee.branchState || 'India'})
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setViewingEmployee(null)}
                aria-label="Close profile"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="hrm-view-tabs" role="tablist" aria-label="Employee profile sections">
              {([
                ['profile', 'Statutory KYC & Profile'],
                ['nominees', `Nominees (${nominees.length})`],
                ['history', `Lifecycle History (${viewingEmployee.historyLogs?.length || 0})`],
              ] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={viewTab === k}
                  className={`hrm-view-tab ${viewTab === k ? 'is-active' : ''}`}
                  onClick={() => setViewTab(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="hrm-profile-body">
              {viewTab === 'profile' && (
                <div className="hrm-profile-section-stack">
                  <div className="hrm-info-grid">
                    <div className="hrm-info-item">
                      <span className="hrm-info-label">Joining Date</span>
                      <span className="hrm-info-value">
                        {formatIndianDate(viewingEmployee.joiningDate)}
                      </span>
                    </div>
                    <div className="hrm-info-item">
                      <span className="hrm-info-label">Annual CTC</span>
                      <span className="hrm-info-value is-highlight">
                        {formatInr(viewingEmployee.salary)}
                      </span>
                    </div>
                    <div className="hrm-info-item">
                      <span className="hrm-info-label">Reporting Manager</span>
                      <span className="hrm-info-value">
                        {viewingEmployee.reportingManagerName || 'Top Level'}
                      </span>
                    </div>
                    <div className="hrm-info-item">
                      <span className="hrm-info-label">Category &amp; Skill</span>
                      <span className="hrm-info-value">
                        {viewingEmployee.employmentCategory || 'PERMANENT'} /{' '}
                        {viewingEmployee.skillCategory || 'SKILLED'}
                      </span>
                    </div>
                    <div className="hrm-info-item">
                      <span className="hrm-info-label">Employment Stage</span>
                      <span className="hrm-info-value">
                        {viewingEmployee.employmentStatusDetail || 'CONFIRMED'}
                      </span>
                    </div>
                    <div className="hrm-info-item">
                      <span className="hrm-info-label">Tax Regime</span>
                      <span className="hrm-info-value">
                        {viewingEmployee.taxRegimePreference || 'NEW'} Regime
                      </span>
                    </div>
                  </div>

                  <section className="hrm-kyc-panel" aria-label="DPDP Protected Indian Statutory Identifiers">
                    <div className="hrm-kyc-header">
                      <div className="hrm-kyc-title-group">
                        <span className="hrm-kyc-shield" aria-hidden="true">
                          <ShieldIcon size={16} />
                        </span>
                        <div>
                          <div className="hrm-kyc-title">
                            DPDP Protected Indian Statutory Identifiers
                          </div>
                          <div className="hrm-kyc-subtitle">
                            Encrypted at rest • Access logged under DPDP Act 2023
                          </div>
                        </div>
                      </div>
                      {!unmaskedKyc ? (
                        <button
                          type="button"
                          className="erp-btn erp-btn-sm erp-btn-secondary"
                          onClick={handleRevealKyc}
                        >
                          <EyeIcon size={13} />
                          <span>Reveal Unmasked KYC (Audited)</span>
                        </button>
                      ) : (
                        <span className="hrm-status-pill is-active">Unmasked</span>
                      )}
                    </div>

                    <div className="hrm-kyc-grid">
                      <div className="hrm-kyc-item">
                        <span className="hrm-kyc-label">PAN</span>
                        <span className="hrm-kyc-value">
                          {unmaskedKyc?.pan ?? viewingEmployee.panMasked ?? '—'}
                        </span>
                      </div>
                      <div className="hrm-kyc-item">
                        <span className="hrm-kyc-label">Aadhaar</span>
                        <span className="hrm-kyc-value">
                          {unmaskedKyc?.aadhaar ?? viewingEmployee.aadhaarMasked ?? '—'}
                        </span>
                      </div>
                      <div className="hrm-kyc-item">
                        <span className="hrm-kyc-label">Bank A/c</span>
                        <span className="hrm-kyc-value">
                          {unmaskedKyc?.bankAccountNumber ?? viewingEmployee.bankAccountMasked ?? '—'}
                        </span>
                      </div>
                      <div className="hrm-kyc-item">
                        <span className="hrm-kyc-label">IFSC</span>
                        <span className="hrm-kyc-value">{viewingEmployee.ifscCode || '—'}</span>
                      </div>
                      <div className="hrm-kyc-item">
                        <span className="hrm-kyc-label">UAN</span>
                        <span className="hrm-kyc-value">{viewingEmployee.uanNumber || '—'}</span>
                      </div>
                      <div className="hrm-kyc-item">
                        <span className="hrm-kyc-label">ESIC IP</span>
                        <span className="hrm-kyc-value">{viewingEmployee.esiIpNumber || '—'}</span>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {viewTab === 'nominees' && (
                <div className="hrm-profile-section-stack">
                  <form onSubmit={handleAddNominee} className="hrm-nominee-form">
                    <input
                      className="erp-form-input"
                      required
                      placeholder="Nominee Full Name"
                      value={nomineeForm.name}
                      onChange={(e) => setNomineeForm({ ...nomineeForm, name: e.target.value })}
                    />
                    <select
                      className="erp-form-select"
                      value={nomineeForm.relationship}
                      onChange={(e) => setNomineeForm({ ...nomineeForm, relationship: e.target.value })}
                    >
                      <option value="SPOUSE">Spouse</option>
                      <option value="CHILD">Child</option>
                      <option value="PARENT">Parent</option>
                      <option value="OTHER">Other</option>
                    </select>
                    <select
                      className="erp-form-select"
                      value={nomineeForm.nominationFor}
                      onChange={(e) => setNomineeForm({ ...nomineeForm, nominationFor: e.target.value as any })}
                    >
                      <option value="EPF">EPF Form 2</option>
                      <option value="EPS">EPS Pension</option>
                      <option value="GRATUITY">Gratuity Form F</option>
                      <option value="ALL">All Schemes</option>
                    </select>
                    <input
                      type="number"
                      className="erp-form-input"
                      placeholder="Share %"
                      value={nomineeForm.sharePercentage}
                      onChange={(e) => setNomineeForm({ ...nomineeForm, sharePercentage: e.target.value })}
                    />
                    <button type="submit" className="erp-btn erp-btn-primary">Add</button>
                  </form>
                  <div className="hrm-table-card">
                    <div className="hrm-table-scroll">
                      <table className="hrm-data-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Relationship</th>
                            <th>Scheme</th>
                            <th className="is-right">Share %</th>
                            <th className="is-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {nominees.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="hrm-table-empty">
                                No EPF / Gratuity nominees registered.
                              </td>
                            </tr>
                          ) : (
                            nominees.map((n) => (
                              <tr key={n.id}>
                                <td className="hrm-emp-name">{n.name}</td>
                                <td>{n.relationship}</td>
                                <td><span className="hrm-id-badge">{n.nominationFor}</span></td>
                                <td className="is-right">{n.sharePercentage}%</td>
                                <td className="is-right">
                                  <button
                                    type="button"
                                    className="erp-btn-icon erp-btn-icon-danger"
                                    onClick={async () => {
                                      await hrmService.deleteNominee(viewingEmployee.id, n.id);
                                      setNominees(nominees.filter((x) => x.id !== n.id));
                                    }}
                                  >
                                    <TrashIcon size={14} />
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {viewTab === 'history' && (
                <div className="hrm-table-card">
                  <div className="hrm-table-scroll">
                    <table className="hrm-data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Event</th>
                          <th>Details</th>
                          <th>Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(viewingEmployee.historyLogs || []).length === 0 ? (
                          <tr>
                            <td colSpan={4} className="hrm-table-empty">
                              No lifecycle events recorded yet.
                            </td>
                          </tr>
                        ) : (
                          (viewingEmployee.historyLogs || []).map((h) => (
                            <tr key={h.id}>
                              <td>{formatIndianDate(h.effectiveDate)}</td>
                              <td><span className="hrm-id-badge">{h.eventType}</span></td>
                              <td>{h.description}</td>
                              <td>{h.previousValue ? `${h.previousValue} → ` : ''}{h.newValue || '—'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LIFECYCLE MODAL (Confirm / Transfer / Promote) */}
      {lifecycleEmp && (
        <div
          className="erp-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLifecycleEmp(null);
          }}
        >
          <div
            className="erp-modal hrm-lifecycle-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="emp-lifecycle-modal-title"
          >
            <div className="hrm-profile-header">
              <div className="hrm-profile-identity">
                <span className="hrm-profile-avatar" aria-hidden="true">
                  {getInitials(lifecycleEmp.firstName, lifecycleEmp.lastName)}
                </span>
                <div className="hrm-profile-heading-group">
                  <div className="hrm-profile-title-row">
                    <h2 id="emp-lifecycle-modal-title" className="hrm-profile-name">
                      Lifecycle Action
                    </h2>
                    {lifecycleEmp.employeeNumber && (
                      <span className="hrm-id-badge">{lifecycleEmp.employeeNumber}</span>
                    )}
                  </div>
                  <div className="hrm-profile-meta">
                    <span>
                      {lifecycleEmp.firstName} {lifecycleEmp.lastName}
                    </span>
                    {lifecycleEmp.designation && (
                      <>
                        <span aria-hidden="true">•</span>
                        <span>{lifecycleEmp.designation}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="erp-modal-close"
                onClick={() => setLifecycleEmp(null)}
                aria-label="Close lifecycle modal"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="hrm-view-tabs" role="tablist" aria-label="Lifecycle action type">
              {([
                ['confirm', 'Confirm Probation'],
                ['transfer', 'Transfer Branch / Dept'],
                ['promote', 'Promote & Revise CTC'],
              ] as const).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={lifecycleMode === m}
                  className={`hrm-view-tab ${lifecycleMode === m ? 'is-active' : ''}`}
                  onClick={() => setLifecycleMode(m)}
                >
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={submitLifecycle} className="hrm-edit-form">
              <div className="hrm-edit-body">
                <div className="hrm-form-stack">
                  <div className="hrm-lifecycle-note">
                    {lifecycleMode === 'confirm' &&
                      'Marks probation as completed and records a confirmation event in Employee History.'}
                    {lifecycleMode === 'transfer' &&
                      'Updates the employee branch or department assignment and logs the transfer order.'}
                    {lifecycleMode === 'promote' &&
                      'Updates the employee designation and/or annual CTC and logs the appraisal revision.'}
                  </div>

                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Effective Date *</label>
                    <input
                      type="date"
                      className="hrm-form-control"
                      required
                      value={lifecycleForm.effectiveDate}
                      onChange={(e) =>
                        setLifecycleForm({ ...lifecycleForm, effectiveDate: e.target.value })
                      }
                    />
                  </div>

                  {lifecycleMode === 'transfer' && (
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">New Branch</label>
                        <select
                          className="hrm-form-control"
                          value={lifecycleForm.branchId}
                          onChange={(e) =>
                            setLifecycleForm({ ...lifecycleForm, branchId: e.target.value })
                          }
                        >
                          <option value="">Keep Existing</option>
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.state})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">New Department</label>
                        <select
                          className="hrm-form-control"
                          value={lifecycleForm.departmentId}
                          onChange={(e) =>
                            setLifecycleForm({ ...lifecycleForm, departmentId: e.target.value })
                          }
                        >
                          <option value="">Keep Existing</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {lifecycleMode === 'promote' && (
                    <div className="hrm-form-grid-2">
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">New Designation</label>
                        <select
                          className="hrm-form-control"
                          value={lifecycleForm.designationId}
                          onChange={(e) =>
                            setLifecycleForm({ ...lifecycleForm, designationId: e.target.value })
                          }
                        >
                          <option value="">Keep Existing</option>
                          {designations.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="hrm-form-field">
                        <label className="hrm-form-label">Revised Annual CTC (₹ INR)</label>
                        <input
                          type="number"
                          className="hrm-form-control"
                          placeholder="e.g. 1200000"
                          value={lifecycleForm.newSalary}
                          onChange={(e) =>
                            setLifecycleForm({ ...lifecycleForm, newSalary: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="hrm-form-field">
                    <label className="hrm-form-label">Remarks / Order Reference</label>
                    <textarea
                      className="hrm-form-textarea"
                      value={lifecycleForm.remarks}
                      onChange={(e) =>
                        setLifecycleForm({ ...lifecycleForm, remarks: e.target.value })
                      }
                      placeholder="Appraisal / management note recorded to Employee History..."
                    />
                  </div>
                </div>
              </div>

              <div className="hrm-edit-footer">
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => setLifecycleEmp(null)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="erp-btn erp-btn-primary" disabled={saving}>
                  <CheckIcon size={14} />
                  <span>
                    {saving
                      ? 'Saving...'
                      : lifecycleMode === 'confirm'
                        ? 'Confirm Probation'
                        : lifecycleMode === 'transfer'
                          ? 'Confirm Transfer'
                          : 'Confirm Promotion'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </HrmLayout>
  );
};
