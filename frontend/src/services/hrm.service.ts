import { api } from './api';
import type {
  HrmBranch,
  HrmCostCenter,
  HrmJobRole,
  HrmEmployee,
  HrmEmployeeNominee,
  HrmDepartment,
  HrmDesignation,
  HrmLocation,
  HrmJobGrade,
  HrmEmploymentType,
  HrmEmployeeSkill,
  HrmEmployeeEducation,
  HrmEmployeeExperience,
  HrmEmployeeCertification,
  HrmEmployeeDocument,
  HrmEmployeeHistoryItem,
  HrmAttendance,
  HrmAttendanceRegularization,
  HrmOvertimeRecord,
  HrmLeaveType,
  HrmLeaveBalance,
  HrmLeaveRequest,
  HrmHoliday,
  HrmShift,
  HrmSalaryComponent,
  HrmSalaryStructure,
  HrmEmployeeLoanAdvance,
  HrmPayrollRun,
  HrmPayslip,
  HrmJobPosting,
  HrmCandidate,
  HrmInterview,
  HrmOfferLetter,
  HrmOnboardingTask,
  HrmEmployeeGoal,
  HrmPerformanceReview,
  HrmExpense,
  HrmAsset,
  HrmTrainingProgram,
  HrmTrainingEnrollment,
  HrmHelpdeskTicket,
  HrmDashboardStats,
  HrmMaternityCase,
  HrmPoshCommitteeMember,
  HrmPoshComplaint,
  HrmExitRecord,
  HrmFnfSettlement,
} from '../types/hrm.types';

const toQuery = (params?: Record<string, any>) => {
  if (!params) return '';
  const clean: Record<string, string> = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') clean[k] = String(v);
  });
  const str = new URLSearchParams(clean).toString();
  return str ? `?${str}` : '';
};

export const hrmService = {
  // 1. Dashboard
  async getDashboardStats(): Promise<HrmDashboardStats> {
    return api.get<HrmDashboardStats>('/hrm/dashboard/stats');
  },
  async getDashboardOverview(): Promise<any> {
    return api.get<any>('/hrm/dashboard/overview');
  },
  async getDashboardRecentActivity(): Promise<any[]> {
    return api.get<any[]>('/hrm/dashboard/recent-activity');
  },

  // 1b. Branches, Cost Centres & Job Roles
  async getBranches(params?: any): Promise<{ data: HrmBranch[]; meta: { total: number } }> {
    return api.get(`/hrm/branches${toQuery(params)}`);
  },
  async createBranch(data: Partial<HrmBranch>): Promise<HrmBranch> {
    return api.post('/hrm/branches', data);
  },
  async updateBranch(id: string, data: Partial<HrmBranch>): Promise<HrmBranch> {
    return api.patch(`/hrm/branches/${id}`, data);
  },
  async deleteBranch(id: string): Promise<{ message: string }> {
    return api.delete(`/hrm/branches/${id}`);
  },
  async getCostCenters(): Promise<{ data: HrmCostCenter[]; meta: { total: number } }> {
    return api.get('/hrm/branches/cost-centers');
  },
  async createCostCenter(data: Partial<HrmCostCenter>): Promise<HrmCostCenter> {
    return api.post('/hrm/branches/cost-centers', data);
  },
  async deleteCostCenter(id: string): Promise<{ message: string }> {
    return api.delete(`/hrm/branches/cost-centers/${id}`);
  },
  async getJobRoles(): Promise<{ data: HrmJobRole[]; meta: { total: number } }> {
    return api.get('/hrm/branches/job-roles');
  },
  async createJobRole(data: Partial<HrmJobRole>): Promise<HrmJobRole> {
    return api.post('/hrm/branches/job-roles', data);
  },
  async deleteJobRole(id: string): Promise<{ message: string }> {
    return api.delete(`/hrm/branches/job-roles/${id}`);
  },

  // 2. Employees & Lifecycle & KYC
  async getEmployees(params?: any): Promise<{ data: HrmEmployee[]; meta: { total: number } }> {
    return api.get(`/hrm/employees${toQuery(params)}`);
  },
  async getEmployee(id: string): Promise<HrmEmployee> {
    return api.get(`/hrm/employees/${id}`);
  },
  async getUnmaskedStatutory(id: string): Promise<{
    pan?: string | null;
    aadhaar?: string | null;
    bankAccountNumber?: string | null;
    ifscCode?: string | null;
    uanNumber?: string | null;
    pfMemberId?: string | null;
    esiIpNumber?: string | null;
  }> {
    return api.get(`/hrm/employees/${id}/statutory-unmasked`);
  },
  async createEmployee(data: Partial<HrmEmployee>): Promise<HrmEmployee> {
    return api.post('/hrm/employees', data);
  },
  async updateEmployee(id: string, data: Partial<HrmEmployee>): Promise<HrmEmployee> {
    return api.patch(`/hrm/employees/${id}`, data);
  },
  async deleteEmployee(id: string): Promise<{ success?: boolean; message?: string }> {
    return api.delete(`/hrm/employees/${id}`);
  },
  async confirmProbation(id: string, data: { confirmationDate?: string; remarks?: string }): Promise<HrmEmployee> {
    return api.post(`/hrm/employees/${id}/confirm`, data);
  },
  async transferEmployee(
    id: string,
    data: {
      branchId?: string;
      departmentId?: string;
      locationId?: string;
      reportingManagerId?: string;
      effectiveDate?: string;
      reason?: string;
    },
  ): Promise<HrmEmployee> {
    return api.post(`/hrm/employees/${id}/transfer`, data);
  },
  async promoteEmployee(
    id: string,
    data: {
      designationId?: string;
      jobGradeId?: string;
      newSalary?: number;
      effectiveDate?: string;
      remarks?: string;
    },
  ): Promise<HrmEmployee> {
    return api.post(`/hrm/employees/${id}/promote`, data);
  },
  async getNominees(employeeId: string): Promise<{ data: HrmEmployeeNominee[] }> {
    return api.get(`/hrm/employees/${employeeId}/nominees`);
  },
  async addNominee(employeeId: string, data: Partial<HrmEmployeeNominee>): Promise<HrmEmployeeNominee> {
    return api.post(`/hrm/employees/${employeeId}/nominees`, data);
  },
  async deleteNominee(employeeId: string, nomineeId: string): Promise<{ message: string }> {
    return api.delete(`/hrm/employees/${employeeId}/nominees/${nomineeId}`);
  },

  // 3. Departments
  async getDepartments(params?: any): Promise<{ data: HrmDepartment[]; meta: { total: number } }> {
    return api.get(`/hrm/departments${toQuery(params)}`);
  },
  async createDepartment(data: Partial<HrmDepartment>): Promise<HrmDepartment> {
    return api.post('/hrm/departments', data);
  },
  async updateDepartment(id: string, data: Partial<HrmDepartment>): Promise<HrmDepartment> {
    return api.patch(`/hrm/departments/${id}`, data);
  },
  async deleteDepartment(id: string): Promise<{ success?: boolean }> {
    return api.delete(`/hrm/departments/${id}`);
  },

  // 4. Designations
  async getDesignations(params?: any): Promise<{ data: HrmDesignation[]; meta: { total: number } }> {
    return api.get(`/hrm/designations${toQuery(params)}`);
  },
  async createDesignation(data: Partial<HrmDesignation>): Promise<HrmDesignation> {
    return api.post('/hrm/designations', data);
  },
  async updateDesignation(id: string, data: Partial<HrmDesignation>): Promise<HrmDesignation> {
    return api.patch(`/hrm/designations/${id}`, data);
  },
  async deleteDesignation(id: string): Promise<{ success?: boolean }> {
    return api.delete(`/hrm/designations/${id}`);
  },

  // 5. Locations
  async getLocations(params?: any): Promise<{ data: HrmLocation[]; meta: { total: number } }> {
    return api.get(`/hrm/locations${toQuery(params)}`);
  },
  async createLocation(data: Partial<HrmLocation>): Promise<HrmLocation> {
    return api.post('/hrm/locations', data);
  },
  async updateLocation(id: string, data: Partial<HrmLocation>): Promise<HrmLocation> {
    return api.patch(`/hrm/locations/${id}`, data);
  },
  async deleteLocation(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/locations/${id}`);
  },

  // 6. Job Grades
  async getJobGrades(): Promise<{ data: HrmJobGrade[]; meta: { total: number } }> {
    return api.get('/hrm/job-grades');
  },
  async createJobGrade(data: Partial<HrmJobGrade>): Promise<HrmJobGrade> {
    return api.post('/hrm/job-grades', data);
  },
  async updateJobGrade(id: string, data: Partial<HrmJobGrade>): Promise<HrmJobGrade> {
    return api.patch(`/hrm/job-grades/${id}`, data);
  },
  async deleteJobGrade(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/job-grades/${id}`);
  },

  // 7. Employment Types
  async getEmploymentTypes(): Promise<{ data: HrmEmploymentType[]; meta: { total: number } }> {
    return api.get('/hrm/employment-types');
  },
  async createEmploymentType(data: Partial<HrmEmploymentType>): Promise<HrmEmploymentType> {
    return api.post('/hrm/employment-types', data);
  },
  async updateEmploymentType(id: string, data: Partial<HrmEmploymentType>): Promise<HrmEmploymentType> {
    return api.patch(`/hrm/employment-types/${id}`, data);
  },
  async deleteEmploymentType(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/employment-types/${id}`);
  },

  // 8. Employee Documents (with multipart upload, verification & binary download)
  async getDocuments(params?: any): Promise<{ data: HrmEmployeeDocument[]; meta: { total: number } }> {
    return api.get(`/hrm/employee-documents${toQuery(params)}`);
  },
  async createDocument(data: Partial<HrmEmployeeDocument>): Promise<HrmEmployeeDocument> {
    return api.post('/hrm/employee-documents', data);
  },
  async uploadDocument(formData: FormData): Promise<HrmEmployeeDocument> {
    return api.upload('/hrm/employee-documents/upload', formData);
  },
  async verifyDocument(id: string, status: 'VERIFIED' | 'REJECTED', rejectionReason?: string): Promise<HrmEmployeeDocument> {
    return api.patch(`/hrm/employee-documents/${id}/verify`, { status, rejectionReason });
  },
  async downloadDocument(id: string, filename?: string): Promise<void> {
    return api.downloadFile(`/hrm/employee-documents/${id}/download`, filename || `document-${id}`);
  },
  async deleteDocument(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/employee-documents/${id}`);
  },

  // 9. Employee Education
  async getEducation(params?: any): Promise<{ data: HrmEmployeeEducation[]; meta: { total: number } }> {
    return api.get(`/hrm/employee-education${toQuery(params)}`);
  },
  async createEducation(data: Partial<HrmEmployeeEducation>): Promise<HrmEmployeeEducation> {
    return api.post('/hrm/employee-education', data);
  },
  async deleteEducation(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/employee-education/${id}`);
  },

  // 10. Employee Experience
  async getExperience(params?: any): Promise<{ data: HrmEmployeeExperience[]; meta: { total: number } }> {
    return api.get(`/hrm/employee-experience${toQuery(params)}`);
  },
  async createExperience(data: Partial<HrmEmployeeExperience>): Promise<HrmEmployeeExperience> {
    return api.post('/hrm/employee-experience', data);
  },
  async deleteExperience(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/employee-experience/${id}`);
  },

  // 11. Employee Skills
  async getSkills(params?: any): Promise<{ data: HrmEmployeeSkill[]; meta: { total: number } }> {
    return api.get(`/hrm/employee-skills${toQuery(params)}`);
  },
  async createSkill(data: Partial<HrmEmployeeSkill>): Promise<HrmEmployeeSkill> {
    return api.post('/hrm/employee-skills', data);
  },
  async deleteSkill(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/employee-skills/${id}`);
  },

  // 12. Employee Certifications
  async getCertifications(params?: any): Promise<{ data: HrmEmployeeCertification[]; meta: { total: number } }> {
    return api.get(`/hrm/employee-certifications${toQuery(params)}`);
  },
  async createCertification(data: Partial<HrmEmployeeCertification>): Promise<HrmEmployeeCertification> {
    return api.post('/hrm/employee-certifications', data);
  },
  async deleteCertification(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/employee-certifications/${id}`);
  },

  // 13. Employee History
  async getHistory(params?: any): Promise<{ data: HrmEmployeeHistoryItem[]; meta: { total: number } }> {
    return api.get(`/hrm/employee-history${toQuery(params)}`);
  },
  async createHistoryEvent(data: Partial<HrmEmployeeHistoryItem>): Promise<HrmEmployeeHistoryItem> {
    return api.post('/hrm/employee-history', data);
  },

  // 14. Reporting & Hierarchy
  async getReportingHierarchy(): Promise<any> {
    return api.get('/hrm/reporting/org-chart');
  },
  async getEmployeeHierarchy(employeeId: string): Promise<any> {
    return api.get(`/hrm/reporting/hierarchy/${employeeId}`);
  },
  async getDirectReports(employeeId: string): Promise<any> {
    return api.get(`/hrm/reporting/direct-reports/${employeeId}`);
  },
  async assignManager(employeeId: string, managerId?: string | null): Promise<any> {
    return api.post('/hrm/reporting/assign-manager', { employeeId, managerId: managerId || null });
  },

  // 15. Attendance, Regularisation, Biometric & Overtime
  async getAttendance(params?: any): Promise<{ data: HrmAttendance[]; meta: { total: number } }> {
    return api.get(`/hrm/attendance${toQuery(params)}`);
  },
  async getAttendanceDailySummary(): Promise<any> {
    return api.get('/hrm/attendance/summary/daily');
  },
  async getMonthlyAttendance(month: number, year: number): Promise<any> {
    return api.get(`/hrm/attendance/monthly?month=${month}&year=${year}`);
  },
  async checkIn(data: { employeeId: string; method?: string; notes?: string }): Promise<HrmAttendance> {
    return api.post('/hrm/attendance/check-in', data);
  },
  async checkOut(id: string): Promise<HrmAttendance> {
    return api.post(`/hrm/attendance/${id}/check-out`, {});
  },
  async getRegularizations(params?: any): Promise<{ data: HrmAttendanceRegularization[]; meta: { total: number } }> {
    return api.get(`/hrm/attendance/regularizations${toQuery(params)}`);
  },
  async submitRegularization(data: Partial<HrmAttendanceRegularization>): Promise<HrmAttendanceRegularization> {
    return api.post('/hrm/attendance/regularizations', data);
  },
  async managerApproveRegularization(id: string): Promise<HrmAttendanceRegularization> {
    return api.post(`/hrm/attendance/regularizations/${id}/manager-approve`, {});
  },
  async hrApproveRegularization(id: string): Promise<HrmAttendanceRegularization> {
    return api.post(`/hrm/attendance/regularizations/${id}/hr-approve`, {});
  },
  async rejectRegularization(id: string, reason?: string): Promise<HrmAttendanceRegularization> {
    return api.post(`/hrm/attendance/regularizations/${id}/reject`, { reason });
  },
  async biometricSync(
    punches: Array<{ employeeNumber: string; punchTime: string; direction?: 'IN' | 'OUT'; biometricDeviceId?: string }>,
  ): Promise<any> {
    return api.post('/hrm/attendance/biometric-sync', { punches });
  },
  async getOvertime(params?: any): Promise<{ data: HrmOvertimeRecord[]; meta: { total: number } }> {
    return api.get(`/hrm/overtime${toQuery(params)}`);
  },
  async createOvertime(data: Partial<HrmOvertimeRecord>): Promise<HrmOvertimeRecord> {
    return api.post('/hrm/overtime', data);
  },
  async approveOvertime(id: string): Promise<HrmOvertimeRecord> {
    return api.post(`/hrm/overtime/${id}/approve`, {});
  },
  async rejectOvertime(id: string, remarks?: string): Promise<HrmOvertimeRecord> {
    return api.post(`/hrm/overtime/${id}/reject`, { remarks });
  },

  // 16. Leave Types, Balances, Requests & Holidays
  async getLeaveTypes(): Promise<{ data: HrmLeaveType[]; meta: { total: number } }> {
    return api.get('/hrm/leave-management/types');
  },
  async createLeaveType(data: Partial<HrmLeaveType>): Promise<HrmLeaveType> {
    return api.post('/hrm/leave-management/types', data);
  },
  async updateLeaveType(id: string, data: Partial<HrmLeaveType>): Promise<HrmLeaveType> {
    return api.patch(`/hrm/leave-management/types/${id}`, data);
  },
  async getLeaveBalances(params?: any): Promise<{ data: HrmLeaveBalance[]; meta: { total: number; year: number } }> {
    return api.get(`/hrm/leave-management/balances${toQuery(params)}`);
  },
  async allocateLeaveBalances(data: { year: number; employeeId?: string; leaveTypeId?: string }): Promise<any> {
    return api.post('/hrm/leave-management/balances/allocate', data);
  },
  async runLeaveAccrual(data: { year: number; month?: number; employeeId?: string }): Promise<any> {
    return api.post('/hrm/leave-management/balances/accrue', data);
  },
  async runLeaveCarryForward(data: { fromYear: number; toYear: number; employeeId?: string }): Promise<any> {
    return api.post('/hrm/leave-management/balances/carry-forward', data);
  },
  async encashLeave(data: { employeeId: string; leaveTypeId: string; year: number; days: number }): Promise<any> {
    return api.post('/hrm/leave-management/balances/encash', data);
  },
  async getLeaveRequests(params?: any): Promise<{ data: HrmLeaveRequest[]; meta: { total: number } }> {
    return api.get(`/hrm/leave-management${toQuery(params)}`);
  },
  async submitLeaveRequest(data: Partial<HrmLeaveRequest>): Promise<HrmLeaveRequest> {
    return api.post('/hrm/leave-management', data);
  },
  async approveLeave(id: string): Promise<HrmLeaveRequest> {
    return api.post(`/hrm/leave-management/${id}/approve`, {});
  },
  async rejectLeave(id: string, reason?: string): Promise<HrmLeaveRequest> {
    return api.post(`/hrm/leave-management/${id}/reject`, { reason });
  },
  async cancelLeave(id: string): Promise<HrmLeaveRequest> {
    return api.post(`/hrm/leave-management/${id}/cancel`, {});
  },
  async getHolidays(params?: any): Promise<{ data: HrmHoliday[]; meta: { total: number } }> {
    return api.get(`/hrm/leave-management/holidays${toQuery(params)}`);
  },
  async createHoliday(data: Partial<HrmHoliday>): Promise<HrmHoliday> {
    return api.post('/hrm/leave-management/holidays', data);
  },
  async seedIndianHolidays(data: { year: number; state?: string }): Promise<any> {
    return api.post('/hrm/leave-management/holidays/seed', data);
  },
  async deleteHoliday(id: string): Promise<{ message: string }> {
    return api.delete(`/hrm/leave-management/holidays/${id}`);
  },

  // 17. Shifts
  async getShifts(): Promise<{ data: HrmShift[]; meta: { total: number } }> {
    return api.get('/hrm/shifts');
  },
  async createShift(data: Partial<HrmShift>): Promise<HrmShift> {
    return api.post('/hrm/shifts', data);
  },
  async updateShift(id: string, data: Partial<HrmShift>): Promise<HrmShift> {
    return api.patch(`/hrm/shifts/${id}`, data);
  },
  async deleteShift(id: string): Promise<{ message?: string }> {
    return api.delete(`/hrm/shifts/${id}`);
  },
  async assignShift(data: { shiftId: string; employeeId: string; startDate: string; endDate?: string }): Promise<any> {
    return api.post('/hrm/shifts/assign', data);
  },

  // 18. Payroll, Indian Salary Structures & Loans
  async getSalaryComponents(): Promise<{ data: HrmSalaryComponent[]; meta: { total: number } }> {
    return api.get('/hrm/payroll/components');
  },
  async createSalaryComponent(data: Partial<HrmSalaryComponent>): Promise<HrmSalaryComponent> {
    return api.post('/hrm/payroll/components', data);
  },
  async getSalaryStructures(params?: any): Promise<{ data: HrmSalaryStructure[]; meta: { total: number } }> {
    return api.get(`/hrm/payroll/structures${toQuery(params)}`);
  },
  async previewSalaryStructure(data: Record<string, any>): Promise<any> {
    return api.post('/hrm/payroll/structures/preview', data);
  },
  async createSalaryStructure(data: Record<string, any>): Promise<HrmSalaryStructure> {
    return api.post('/hrm/payroll/structures', data);
  },
  async getLoansAdvances(params?: any): Promise<{ data: HrmEmployeeLoanAdvance[]; meta: { total: number } }> {
    return api.get(`/hrm/payroll/loans${toQuery(params)}`);
  },
  async createLoanAdvance(data: Record<string, any>): Promise<HrmEmployeeLoanAdvance> {
    return api.post('/hrm/payroll/loans', data);
  },
  async cancelLoanAdvance(id: string): Promise<HrmEmployeeLoanAdvance> {
    return api.post(`/hrm/payroll/loans/${id}/cancel`, {});
  },
  async getPayrollRuns(params?: any): Promise<{ data: HrmPayrollRun[]; meta: { total: number } }> {
    return api.get(`/hrm/payroll/runs${toQuery(params)}`);
  },
  async getPayrollRunDetails(id: string): Promise<any> {
    return api.get(`/hrm/payroll/runs/${id}`);
  },
  async getBankAdvice(runId: string): Promise<any> {
    return api.get(`/hrm/payroll/runs/${runId}/bank-advice`);
  },
  async processPayrollRun(payload: string | { month: string; branchId?: string }): Promise<HrmPayrollRun> {
    const body = typeof payload === 'string' ? { month: payload } : payload;
    return api.post('/hrm/payroll/runs/process', body);
  },
  async submitPayrollRun(id: string, remarks?: string): Promise<HrmPayrollRun> {
    return api.post(`/hrm/payroll/runs/${id}/submit`, { remarks });
  },
  async approvePayrollRun(id: string, remarks?: string): Promise<HrmPayrollRun> {
    return api.post(`/hrm/payroll/runs/${id}/approve`, { remarks });
  },
  async lockPayrollRun(id: string): Promise<HrmPayrollRun> {
    return api.post(`/hrm/payroll/runs/${id}/lock`, {});
  },
  async markPayrollPaid(id: string, paymentReference?: string): Promise<HrmPayrollRun> {
    return api.post(`/hrm/payroll/runs/${id}/mark-paid`, { paymentReference });
  },
  async getPayslips(params?: any): Promise<{ data: HrmPayslip[]; meta: { total: number } }> {
    return api.get(`/hrm/payroll/payslips${toQuery(params)}`);
  },
  async getPayslipDetails(id: string): Promise<HrmPayslip> {
    return api.get(`/hrm/payroll/slips/${id}`);
  },

  // 18b. Indian Statutory Compliance & Central Rule Engine
  async getStatutoryRules(params?: any): Promise<{ data: any[]; meta: { total: number } }> {
    return api.get(`/hrm/statutory-rules${toQuery(params)}`);
  },
  async reviseStatutoryRule(id: string, data: Record<string, any>): Promise<any> {
    return api.post(`/hrm/statutory-rules/${id}/revise`, data);
  },
  async getPfLedger(params?: any): Promise<{ data: any[]; summary: any }> {
    return api.get(`/hrm/indian-compliance/epf/ledger${toQuery(params)}`);
  },
  async previewEpfoEcr(month: number, year: number, branchId?: string): Promise<any> {
    return api.get(`/hrm/indian-compliance/epf/ecr${toQuery({ month, year, branchId })}`);
  },
  async downloadEpfoEcr(month: number, year: number, branchId?: string): Promise<void> {
    return api.downloadFile(
      `/hrm/indian-compliance/epf/ecr/download${toQuery({ month, year, branchId })}`,
      `EPFO_ECR_${year}_${String(month).padStart(2, '0')}.txt`,
    );
  },
  async getEsiLedger(params?: any): Promise<{ data: any[]; summary: any }> {
    return api.get(`/hrm/indian-compliance/esi/ledger${toQuery(params)}`);
  },
  async getPtLedger(params?: any): Promise<{ data: any[]; stateBreakdown: any[]; configuredStateSlabs: any[]; totalPtPayable: number }> {
    return api.get(`/hrm/indian-compliance/pt/ledger${toQuery(params)}`);
  },
  async getLwfLedger(params?: any): Promise<{ data: any[]; configuredStateRules: any[]; summary: any }> {
    return api.get(`/hrm/indian-compliance/lwf/ledger${toQuery(params)}`);
  },
  async getStatutoryChallans(params?: any): Promise<{ data: any[] }> {
    return api.get(`/hrm/indian-compliance/challans${toQuery(params)}`);
  },
  async generateStatutoryChallan(data: Record<string, any>): Promise<any> {
    return api.post('/hrm/indian-compliance/challans/generate', data);
  },
  async recordChallanPayment(id: string, data: Record<string, any>): Promise<any> {
    return api.patch(`/hrm/indian-compliance/challans/${id}/payment`, data);
  },
  async getTaxDeclarations(params?: any): Promise<{ data: any[] }> {
    return api.get(`/hrm/indian-compliance/tax/declarations${toQuery(params)}`);
  },
  async upsertTaxDeclaration(data: Record<string, any>): Promise<any> {
    return api.post('/hrm/indian-compliance/tax/declarations', data);
  },
  async verifyTaxDeclaration(id: string, status: 'VERIFIED' | 'REJECTED', remarks?: string): Promise<any> {
    return api.patch(`/hrm/indian-compliance/tax/declarations/${id}/verify`, { status, remarks });
  },
  async compareTaxRegimes(employeeId: string, financialYear = '2026-27'): Promise<any> {
    return api.get(`/hrm/indian-compliance/tax/compare${toQuery({ employeeId, financialYear })}`);
  },
  async getTaxCalculations(params?: any): Promise<{ data: any[] }> {
    return api.get(`/hrm/indian-compliance/tax/calculations${toQuery(params)}`);
  },
  async getForm16Statement(employeeId: string, financialYear = '2026-27'): Promise<any> {
    return api.get(`/hrm/indian-compliance/tax/form16${toQuery({ employeeId, financialYear })}`);
  },
  async getForm24QSummary(financialYear = '2026-27', quarter = 'ALL'): Promise<any> {
    return api.get(`/hrm/indian-compliance/tax/form24q${toQuery({ financialYear, quarter })}`);
  },
  async getGratuityRecords(params?: any): Promise<{ data: any[]; summary: any }> {
    return api.get(`/hrm/indian-compliance/gratuity${toQuery(params)}`);
  },
  async calculateGratuity(data: Record<string, any>): Promise<any> {
    return api.post('/hrm/indian-compliance/gratuity/calculate', data);
  },
  async valuateAllGratuity(): Promise<any> {
    return api.post('/hrm/indian-compliance/gratuity/valuate-all', {});
  },
  async payGratuity(id: string, paymentRef: string): Promise<any> {
    return api.post(`/hrm/indian-compliance/gratuity/${id}/pay`, { paymentRef });
  },
  async getBonusRecords(params?: any): Promise<{ data: any[] }> {
    return api.get(`/hrm/indian-compliance/bonus${toQuery(params)}`);
  },
  async computeBonusBatch(data: Record<string, any>): Promise<any> {
    return api.post('/hrm/indian-compliance/bonus/compute', data);
  },
  async approveBonus(id: string): Promise<any> {
    return api.post(`/hrm/indian-compliance/bonus/${id}/approve`, {});
  },
  async payBonus(id: string): Promise<any> {
    return api.post(`/hrm/indian-compliance/bonus/${id}/pay`, {});
  },
  async getMinimumWageChecks(params?: any): Promise<{ data: any[]; summary: any }> {
    return api.get(`/hrm/indian-compliance/minimum-wages${toQuery(params)}`);
  },
  async runMinimumWageAudit(data?: { month?: number; year?: number; branchId?: string }): Promise<any> {
    return api.post('/hrm/indian-compliance/minimum-wages/audit', data || {});
  },
  async updateMinWageAlert(id: string, alertStatus: 'ACKNOWLEDGED' | 'RESOLVED'): Promise<any> {
    return api.patch(`/hrm/indian-compliance/minimum-wages/${id}/alert`, { alertStatus });
  },

  // 19. Recruitment & ATS
  async getJobPostings(params?: any): Promise<{ data: HrmJobPosting[]; meta: { total: number } }> {
    return api.get(`/hrm/recruitment/jobs${toQuery(params)}`);
  },
  async createJobPosting(data: Partial<HrmJobPosting>): Promise<HrmJobPosting> {
    return api.post('/hrm/recruitment/jobs', data);
  },
  async updateJobPosting(id: string, data: Partial<HrmJobPosting>): Promise<HrmJobPosting> {
    return api.patch(`/hrm/recruitment/jobs/${id}`, data);
  },
  async getCandidates(params?: any): Promise<{ data: HrmCandidate[]; meta: { total: number } }> {
    return api.get(`/hrm/recruitment/candidates${toQuery(params)}`);
  },
  async createCandidate(data: any): Promise<HrmCandidate> {
    return api.post('/hrm/recruitment/candidates', data);
  },
  async uploadCandidateResume(candidateId: string, file: File): Promise<HrmCandidate> {
    const fd = new FormData();
    fd.append('file', file);
    return api.upload(`/hrm/recruitment/candidates/${candidateId}/resume`, fd);
  },
  async updateCandidateStage(id: string, stage: string): Promise<HrmCandidate> {
    return api.patch(`/hrm/recruitment/candidates/${id}/stage`, { stage });
  },
  async convertCandidateToEmployee(candidateId: string, data?: any): Promise<any> {
    return api.post(`/hrm/recruitment/candidates/${candidateId}/convert`, data || {});
  },
  async getInterviews(candidateId?: string): Promise<{ data: HrmInterview[]; meta: { total: number } }> {
    return api.get(`/hrm/recruitment/interviews${toQuery({ candidateId })}`);
  },
  async scheduleInterview(data: any): Promise<HrmInterview> {
    return api.post('/hrm/recruitment/interviews', data);
  },
  async submitInterviewFeedback(id: string, data: any): Promise<HrmInterview> {
    return api.post(`/hrm/recruitment/interviews/${id}/feedback`, data);
  },
  async getOffers(candidateId?: string): Promise<{ data: HrmOfferLetter[]; meta: { total: number } }> {
    return api.get(`/hrm/recruitment/offers${toQuery({ candidateId })}`);
  },
  async createOffer(data: any): Promise<HrmOfferLetter> {
    return api.post('/hrm/recruitment/offers', data);
  },
  async acceptOffer(id: string): Promise<HrmOfferLetter> {
    return api.post(`/hrm/recruitment/offers/${id}/accept`, {});
  },
  async declineOffer(id: string): Promise<HrmOfferLetter> {
    return api.post(`/hrm/recruitment/offers/${id}/decline`, {});
  },

  // 20. Onboarding
  async getOnboardingTasks(params?: any): Promise<{ data: HrmOnboardingTask[]; meta: { total: number } }> {
    return api.get(`/hrm/onboarding/tasks${toQuery(params)}`);
  },
  async getOnboardingProgress(employeeId: string): Promise<any> {
    return api.get(`/hrm/onboarding/progress/${employeeId}`);
  },
  async createOnboardingTask(data: Partial<HrmOnboardingTask>): Promise<HrmOnboardingTask> {
    return api.post('/hrm/onboarding/tasks', data);
  },
  async generateIndianOnboardingChecklist(employeeId: string): Promise<any> {
    return api.post(`/hrm/onboarding/generate/${employeeId}`, {});
  },
  async updateOnboardingTaskStatus(id: string, status: 'PENDING' | 'COMPLETED'): Promise<HrmOnboardingTask> {
    return api.patch(`/hrm/onboarding/tasks/${id}/status`, { status });
  },
  async completeOnboardingTask(id: string): Promise<HrmOnboardingTask> {
    return api.post(`/hrm/onboarding/tasks/${id}/complete`, {});
  },
  async deleteOnboardingTask(id: string): Promise<{ message: string }> {
    return api.delete(`/hrm/onboarding/tasks/${id}`);
  },

  // 21. Performance, Goals & Appraisals
  async getGoals(params?: any): Promise<{ data: HrmEmployeeGoal[]; meta: { total: number } }> {
    return api.get(`/hrm/performance/goals${toQuery(params)}`);
  },
  async createGoal(data: any): Promise<HrmEmployeeGoal> {
    return api.post('/hrm/performance/goals', data);
  },
  async updateGoalProgress(id: string, data: { achievedValue?: string; progressPercent?: number; status?: string }): Promise<HrmEmployeeGoal> {
    return api.patch(`/hrm/performance/goals/${id}`, data);
  },
  async getPerformanceReviews(params?: any): Promise<{ data: HrmPerformanceReview[]; meta: { total: number } }> {
    return api.get(`/hrm/performance/reviews${toQuery(params)}`);
  },
  async createPerformanceReview(data: any): Promise<HrmPerformanceReview> {
    return api.post('/hrm/performance/reviews', data);
  },
  async submitSelfAssessment(id: string, data: { selfRating: number; selfAssessmentNotes: string }): Promise<HrmPerformanceReview> {
    return api.post(`/hrm/performance/reviews/${id}/self-assessment`, data);
  },
  async completeManagerAppraisal(id: string, data: any): Promise<HrmPerformanceReview> {
    return api.patch(`/hrm/performance/reviews/${id}/complete`, data);
  },

  // 22. Expenses
  async getExpenses(params?: any): Promise<{ data: HrmExpense[]; meta: { total: number } }> {
    return api.get(`/hrm/expenses${toQuery(params)}`);
  },
  async createExpense(data: Partial<HrmExpense>): Promise<HrmExpense> {
    return api.post('/hrm/expenses', data);
  },
  async approveExpense(id: string): Promise<HrmExpense> {
    return api.post(`/hrm/expenses/${id}/approve`, {});
  },

  // 23. Assets
  async getAssets(params?: any): Promise<{ data: HrmAsset[]; meta: { total: number } }> {
    return api.get(`/hrm/assets${toQuery(params)}`);
  },
  async createAsset(data: Partial<HrmAsset>): Promise<HrmAsset> {
    return api.post('/hrm/assets', data);
  },
  async assignAsset(id: string, data: { employeeId: string }): Promise<HrmAsset> {
    return api.post(`/hrm/assets/${id}/assign`, data);
  },

  // 24. Training & Mandatory Compliance Workshops
  async getTrainingPrograms(params?: any): Promise<{ data: HrmTrainingProgram[]; meta: { total: number } }> {
    return api.get(`/hrm/training/programs${toQuery(params)}`);
  },
  async createTrainingProgram(data: any): Promise<HrmTrainingProgram> {
    return api.post('/hrm/training/programs', data);
  },
  async getTrainingEnrollments(params?: any): Promise<{ data: HrmTrainingEnrollment[]; meta: { total: number } }> {
    return api.get(`/hrm/training/enrollments${toQuery(params)}`);
  },
  async enrollTraining(data: { programId: string; employeeId: string; trainingExpenseAmt?: number }): Promise<HrmTrainingEnrollment> {
    return api.post('/hrm/training/enroll', data);
  },
  async updateTrainingEnrollment(id: string, data: { attendanceStatus: string; certificateUrl?: string; trainingExpenseAmt?: number; feedbackRating?: number }): Promise<HrmTrainingEnrollment> {
    return api.patch(`/hrm/training/enrollments/${id}`, data);
  },

  // 25. Helpdesk
  async getHelpdeskTickets(params?: any): Promise<{ data: HrmHelpdeskTicket[]; meta: { total: number } }> {
    return api.get(`/hrm/helpdesk/tickets${toQuery(params)}`);
  },
  async createHelpdeskTicket(data: Partial<HrmHelpdeskTicket>): Promise<HrmHelpdeskTicket> {
    return api.post('/hrm/helpdesk/tickets', data);
  },
  async resolveHelpdeskTicket(id: string): Promise<HrmHelpdeskTicket> {
    return api.post(`/hrm/helpdesk/tickets/${id}/resolve`, {});
  },

  // 26. Reports
  async getHeadcountReport(): Promise<any> {
    return api.get('/hrm/reports/headcount');
  },
  async getAttendanceReport(): Promise<any> {
    return api.get('/hrm/reports/attendance-summary');
  },
  async getPayrollReport(): Promise<any> {
    return api.get('/hrm/reports/payroll-summary');
  },
  async generateReport(params: Record<string, any>): Promise<any> {
    return api.get(`/hrm/reports/generate${toQuery(params)}`);
  },
  async downloadReportExport(params: Record<string, any>, format: 'csv' | 'excel' | 'html'): Promise<void> {
    const ext = format === 'excel' ? 'xls' : format;
    return api.downloadFile(
      `/hrm/reports/export${toQuery({ ...params, format })}`,
      `${params.type || 'hrm_report'}.${ext}`,
    );
  },

  // 26b. Unified Statutory Compliance Register (Module 22)
  async getComplianceRegister(params?: Record<string, any>): Promise<{ data: any[]; summary: any }> {
    return api.get(`/hrm/indian-compliance/register${toQuery(params)}`);
  },
  async syncComplianceRegister(data: { month: number; year: number; branchId?: string }): Promise<any> {
    return api.post('/hrm/indian-compliance/register/sync', data);
  },
  async createComplianceRegisterItem(data: any): Promise<any> {
    return api.post('/hrm/indian-compliance/register', data);
  },
  async updateComplianceRegisterItem(id: string, data: any): Promise<any> {
    return api.patch(`/hrm/indian-compliance/register/${id}`, data);
  },

  // 26c. HR & Statutory Alerts / Notifications (Module 26)
  async getHrmNotificationFeed(): Promise<{ liveAlerts: any[]; inAppNotifications: any[]; unreadCount: number }> {
    return api.get('/hrm/notifications/feed');
  },
  async scanHrmAlerts(sendEmails = false): Promise<any> {
    return api.post('/hrm/notifications/scan', { sendEmails });
  },

  // 27. Maternity Benefits (Restricted)
  async getMaternityCases(params?: any): Promise<{ data: HrmMaternityCase[]; restrictedScope: string; summary: any }> {
    return api.get(`/hrm/maternity${toQuery(params)}`);
  },
  async applyMaternityCase(data: any): Promise<HrmMaternityCase> {
    return api.post('/hrm/maternity', data);
  },
  async updateMaternityStatus(id: string, data: any): Promise<HrmMaternityCase> {
    return api.patch(`/hrm/maternity/${id}/status`, data);
  },

  // 28. POSH Compliance & Internal Committee (Encrypted)
  async getPoshCommittee(): Promise<{ data: HrmPoshCommitteeMember[]; icStatutoryCompliance: any }> {
    return api.get('/hrm/posh/committee');
  },
  async addPoshCommitteeMember(data: any): Promise<HrmPoshCommitteeMember> {
    return api.post('/hrm/posh/committee', data);
  },
  async removePoshCommitteeMember(id: string): Promise<any> {
    return api.delete(`/hrm/posh/committee/${id}`);
  },
  async getPoshComplaints(): Promise<{ accessLevel: string; data: HrmPoshComplaint[] }> {
    return api.get('/hrm/posh/complaints');
  },
  async registerPoshComplaint(data: any): Promise<HrmPoshComplaint> {
    return api.post('/hrm/posh/complaints', data);
  },
  async updatePoshComplaint(id: string, data: any): Promise<any> {
    return api.patch(`/hrm/posh/complaints/${id}`, data);
  },
  async addPoshInvestigationLog(id: string, data: { eventType: string; eventDate?: string; notes: string }): Promise<any> {
    return api.post(`/hrm/posh/complaints/${id}/logs`, data);
  },
  async getPoshAnnualReport(year?: number): Promise<any> {
    return api.get(`/hrm/posh/annual-report${toQuery({ year })}`);
  },

  // 29. Resignation, Clearance & Full and Final (F&F) Settlement
  async getExitRecords(params?: any): Promise<{ data: HrmExitRecord[] }> {
    return api.get(`/hrm/exits${toQuery(params)}`);
  },
  async submitResignation(data: any): Promise<HrmExitRecord> {
    return api.post('/hrm/exits', data);
  },
  async approveExit(id: string, data: any): Promise<HrmExitRecord> {
    return api.patch(`/hrm/exits/${id}/approve`, data);
  },
  async updateExitClearance(id: string, data: any): Promise<HrmExitRecord> {
    return api.patch(`/hrm/exits/${id}/clearance`, data);
  },
  async computeFnfSettlement(exitId: string, data?: any): Promise<HrmFnfSettlement> {
    return api.post(`/hrm/exits/${exitId}/compute-fnf`, data || {});
  },
  async finalizeFnfSettlement(settlementId: string, data: { status: 'APPROVED' | 'PAID'; paymentDate?: string; paymentReference?: string }): Promise<HrmFnfSettlement> {
    return api.patch(`/hrm/fnf/${settlementId}/finalize`, data);
  },
};
