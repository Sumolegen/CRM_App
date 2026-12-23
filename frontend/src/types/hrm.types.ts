// Indian Enterprise HRMS TypeScript Definitions

export interface HrmBranch {
  id: string;
  name: string;
  code: string;
  state: string;
  city?: string | null;
  address?: string | null;
  pinCode?: string | null;
  establishmentType?: string;
  tanNumber?: string | null;
  gstin?: string | null;
  pfEstablishmentCode?: string | null;
  esiEmployerCode?: string | null;
  ptRegistrationNumber?: string | null;
  lwfRegistrationNumber?: string | null;
  shopsActRegNumber?: string | null;
  isHeadOffice?: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  employeeCount?: number;
  createdAt?: string;
}

export interface HrmCostCenter {
  id: string;
  code: string;
  name: string;
  branchId?: string | null;
  branchName?: string | null;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  employeeCount?: number;
  createdAt?: string;
}

export interface HrmJobRole {
  id: string;
  code?: string | null;
  title: string;
  departmentId?: string | null;
  departmentName?: string | null;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export interface HrmEmployeeNominee {
  id: string;
  employeeId: string;
  name: string;
  relationship: string;
  dateOfBirth?: string | null;
  phone?: string | null;
  address?: string | null;
  nominationFor: 'EPF' | 'EPS' | 'GRATUITY' | 'INSURANCE' | 'ALL';
  sharePercentage: number;
  isMinor?: boolean;
  guardianName?: string | null;
}

export interface HrmEmployee {
  id: string;
  employeeNumber: string;
  userId?: string | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  email: string;
  personalEmail?: string | null;
  officialEmail?: string | null;
  phone?: string | null;
  avatar?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  maritalStatus?: string | null;
  bloodGroup?: string | null;
  fatherOrSpouseName?: string | null;
  nationality?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactPhone?: string | null;
  currentAddress?: Record<string, any> | null;
  permanentAddress?: Record<string, any> | null;
  isPersonWithDisability?: boolean;
  disabilityType?: string | null;
  departmentId?: string | null;
  department?: string | null;
  designationId?: string | null;
  designation?: string | null;
  locationId?: string | null;
  location?: string | null;
  branchId?: string | null;
  branchName?: string | null;
  branchState?: string | null;
  costCenterId?: string | null;
  costCenterName?: string | null;
  jobRoleId?: string | null;
  jobRoleTitle?: string | null;
  jobGradeId?: string | null;
  jobGrade?: string | null;
  employmentTypeId?: string | null;
  employmentType?: string | null;
  reportingManagerId?: string | null;
  reportingManagerName?: string | null;
  employmentCategory?: string;
  skillCategory?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'TERMINATED' | 'ON_LEAVE' | 'RESIGNED';
  employmentStatusDetail?: string;
  joiningDate?: string | null;
  probationMonths?: number;
  probationEndDate?: string | null;
  confirmationDate?: string | null;
  contractStartDate?: string | null;
  contractEndDate?: string | null;
  noticePeriodDays?: number;
  resignationDate?: string | null;
  lastWorkingDate?: string | null;
  exitDate?: string | null;
  salary?: number | null;
  currency?: string;
  // Indian Statutory Applicability
  pfApplicable?: boolean;
  pfOnActualWages?: boolean;
  vpfPercent?: number;
  esiApplicable?: boolean;
  ptApplicable?: boolean;
  lwfApplicable?: boolean;
  gratuityEligible?: boolean;
  otEligible?: boolean;
  taxRegimePreference?: 'NEW' | 'OLD';
  // Write-only inputs for KYC update/create
  pan?: string;
  aadhaar?: string;
  bankAccountNumber?: string;
  // Masked outputs
  panMasked?: string | null;
  aadhaarMasked?: string | null;
  uanNumber?: string | null;
  pfMemberId?: string | null;
  pfJoiningDate?: string | null;
  previousPfAccountNo?: string | null;
  esiIpNumber?: string | null;
  esiDispensary?: string | null;
  bankName?: string | null;
  bankBranch?: string | null;
  accountHolderName?: string | null;
  bankAccountMasked?: string | null;
  ifscCode?: string | null;
  nominees?: HrmEmployeeNominee[];
  historyLogs?: HrmEmployeeHistoryItem[];
  documents?: HrmEmployeeDocument[];
  skills?: HrmEmployeeSkill[];
  education?: HrmEmployeeEducation[];
  experience?: HrmEmployeeExperience[];
  certifications?: HrmEmployeeCertification[];
  createdAt?: string;
  updatedAt?: string;
}

export interface HrmDepartment {
  id: string;
  name: string;
  code?: string | null;
  headOfDepartment?: string | null;
  parentDepartmentId?: string | null;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  employeeCount?: number;
  createdAt?: string;
}

export interface HrmDesignation {
  id: string;
  title: string;
  code?: string | null;
  departmentId?: string | null;
  department?: string | null;
  jobGrade?: string | null;
  rank?: number | null;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export interface HrmLocation {
  id: string;
  name: string;
  code?: string | null;
  branchId?: string | null;
  branchName?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pinCode?: string | null;
  country?: string | null;
  timezone?: string | null;
  isHeadquarters?: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export interface HrmJobGrade {
  id: string;
  gradeName: string;
  gradeLevel?: string | null;
  minSalary?: number | null;
  maxSalary?: number | null;
  currency?: string;
  description?: string | null;
  status?: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export interface HrmEmploymentType {
  id: string;
  name: string;
  code?: string | null;
  category?: string;
  description?: string | null;
  isPermanent?: boolean;
  defaultNoticePeriodDays?: number;
  defaultProbationMonths?: number;
  gratuityEligibleRule?: string;
  createdAt?: string;
}

export interface HrmEmployeeSkill {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  skillName: string;
  proficiencyLevel: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
  proficiency?: string;
  yearsOfExperience?: number | null;
  verified?: boolean;
  createdAt?: string;
}

export interface HrmEmployeeEducation {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  institutionName: string;
  institution?: string;
  degree: string;
  fieldOfStudy?: string | null;
  grade?: string | null;
  graduationYear?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  createdAt?: string;
}

export interface HrmEmployeeExperience {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  companyName: string;
  jobTitle: string;
  designation?: string;
  isCurrent?: boolean;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  createdAt?: string;
}

export interface HrmEmployeeCertification {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  certificationName: string;
  issuingOrganization: string;
  credentialId?: string | null;
  credentialUrl?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  createdAt?: string;
}

export interface HrmEmployeeDocument {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  title?: string | null;
  documentType: string;
  documentNumber?: string | null;
  fileUrl: string;
  verificationStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED';
  rejectionReason?: string | null;
  isConfidential?: boolean;
  issueDate?: string | null;
  expiryDate?: string | null;
  createdAt?: string;
}

export interface HrmEmployeeHistoryItem {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  eventType: string;
  description: string;
  previousValue?: string | null;
  newValue?: string | null;
  effectiveDate: string;
  createdAt?: string;
}

export interface HrmAttendance {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  shiftName?: string | null;
  date: string;
  clockIn?: string | null;
  clockOut?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  totalHours?: number;
  overtimeHours?: number;
  lateMinutes?: number;
  earlyDepartureMinutes?: number;
  isWeeklyOff?: boolean;
  isHoliday?: boolean;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' | 'WEEKLY_OFF' | 'HOLIDAY';
  method?: string;
  notes?: string | null;
  createdAt?: string;
}

export interface HrmAttendanceRegularization {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  attendanceDate: string;
  requestType: 'MISSED_PUNCH' | 'WFH' | 'ON_DUTY' | 'TIME_CORRECTION';
  requestedClockIn?: string | null;
  requestedClockOut?: string | null;
  reason: string;
  status: 'PENDING' | 'MANAGER_APPROVED' | 'HR_APPROVED' | 'REJECTED';
  managerApprovedBy?: string | null;
  hrApprovedBy?: string | null;
  rejectionReason?: string | null;
  createdAt?: string;
}

export interface HrmOvertimeRecord {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  date: string;
  regularHours: number;
  overtimeHours: number;
  overtimeType: 'WEEKDAY' | 'WEEKLY_OFF' | 'HOLIDAY';
  multiplier: number;
  hourlyRate: number;
  overtimeAmount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
  approvedBy?: string | null;
  notes?: string | null;
}

export interface HrmLeaveType {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  stateCode?: string | null;
  annualQuota: number;
  accrualFrequency: 'ANNUAL' | 'MONTHLY' | 'QUARTERLY' | 'NONE';
  carryForwardAllowed: boolean;
  maxCarryForwardDays: number;
  encashmentAllowed: boolean;
  maxEncashmentDays: number;
  isPaid: boolean;
  applicableGender: 'ALL' | 'FEMALE' | 'MALE';
  minServiceDaysRequired?: number;
  isStatutory?: boolean;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface HrmLeaveBalance {
  id: string;
  employeeId: string;
  employeeName?: string | null;
  employeeNumber?: string | null;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  year: number;
  allocated: number;
  accrued: number;
  carriedForward: number;
  used: number;
  encashed: number;
  lapsed: number;
  pending: number;
  balance: number;
  available?: number;
}

export interface HrmLeaveRequest {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string | null;
  departmentName?: string | null;
  leaveTypeId?: string | null;
  leaveTypeName?: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  daysCount?: number;
  isHalfDay?: boolean;
  halfDaySession?: string | null;
  isPaid?: boolean;
  reason?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  approvedBy?: string | null;
  rejectionReason?: string | null;
  createdAt?: string;
}

export interface HrmHoliday {
  id: string;
  name: string;
  date: string;
  year: number;
  state: string;
  branchId?: string | null;
  branch?: { id: string; name: string; state: string } | null;
  holidayType: 'NATIONAL' | 'STATE' | 'FESTIVAL' | 'RESTRICTED';
  isOptional: boolean;
  description?: string | null;
}

export interface HrmShift {
  id: string;
  name: string;
  code?: string | null;
  startTime: string;
  endTime: string;
  breakMinutes?: number;
  graceLateMinutes?: number;
  halfDayHours?: number;
  fullDayHours?: number;
  weeklyOffDays?: string[];
  isNightShift?: boolean;
  nightShiftAllowance?: number;
  overtimeEligible?: boolean;
  assignedCount?: number;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
}

export interface HrmSalaryComponent {
  id: string;
  code: string;
  name: string;
  componentType: 'EARNING' | 'DEDUCTION' | 'EMPLOYER_CONTRIBUTION' | 'REIMBURSEMENT';
  calculationType: string;
  defaultPercentage?: number | null;
  isTaxable: boolean;
  isPartOfPfWage: boolean;
  isPartOfEsiWage: boolean;
  isStatutory: boolean;
  status: string;
}

export interface HrmSalaryStructure {
  id: string;
  employeeId: string;
  employeeName?: string | null;
  employeeNumber?: string | null;
  branchState?: string | null;
  departmentName?: string | null;
  structureName: string;
  effectiveFrom: string;
  annualCtc: number;
  monthlyCtc: number;
  basicPay: number;
  daPay: number;
  hraPay: number;
  conveyancePay: number;
  medicalPay: number;
  specialAllowance: number;
  otherAllowances: number;
  grossSalary: number;
  statutoryWageBase: number;
  employerPf: number;
  employerEsi: number;
  employerGratuityProvision: number;
  netTakeHomeEstimate: number;
  minimumWageCompliant: boolean;
  minimumWageAlert?: string | null;
  isActive: boolean;
}

export interface HrmEmployeeLoanAdvance {
  id: string;
  employeeId: string;
  employeeName?: string | null;
  employeeNumber?: string | null;
  type: 'SALARY_ADVANCE' | 'LOAN';
  principalAmount: number;
  interestRate: number;
  tenureMonths: number;
  emiAmount: number;
  totalRepaid: number;
  remainingBalance: number;
  startMonth: string;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  reason?: string | null;
  createdAt?: string;
}

export interface HrmPayrollRun {
  id: string;
  month: string;
  year?: number | null;
  monthNumber?: number | null;
  periodCode?: string | null;
  financialYear?: string | null;
  branchId?: string | null;
  branch?: { id: string; name: string; state: string } | null;
  totalCtc?: number;
  totalGross: number;
  totalDeductions: number;
  totalEmployerContributions?: number;
  totalNet: number;
  totalEmployeePf?: number;
  totalEmployerPf?: number;
  totalEps?: number;
  totalEdli?: number;
  totalEmployeeEsi?: number;
  totalEmployerEsi?: number;
  totalPt?: number;
  totalLwf?: number;
  totalTds?: number;
  employeeCount: number;
  status: 'DRAFT' | 'GENERATED' | 'PENDING_APPROVAL' | 'APPROVED' | 'LOCKED' | 'PAID' | 'PROCESSING' | 'PROCESSED';
  executedDate?: string;
  paymentRef?: string | null;
  paidAt?: string | null;
  createdAt?: string;
}

export interface HrmPayslip {
  id: string;
  payrollRunId?: string | null;
  employeeId: string;
  employeeName?: string | null;
  employeeNumber?: string | null;
  departmentName?: string | null;
  designationName?: string | null;
  branchName?: string | null;
  branchState?: string | null;
  payPeriod: string;
  month?: string;
  totalCalendarDays?: number;
  paidDays?: number;
  lopDays?: number;
  overtimeHours?: number;
  baseSalary: number;
  daAmount?: number;
  hraAmount?: number;
  conveyanceAmount?: number;
  medicalAmount?: number;
  specialAllowanceAmount?: number;
  allowances?: number;
  overtimeAmount?: number;
  bonusAmount?: number;
  arrearsAmount?: number;
  reimbursementsAmount?: number;
  grossEarnings: number;
  pfWages?: number;
  esiWages?: number;
  statutoryWages?: number;
  employeePf?: number;
  vpfAmount?: number;
  employerPf?: number;
  employerEps?: number;
  employerEdli?: number;
  pfAdminCharges?: number;
  employeeEsi?: number;
  employerEsi?: number;
  professionalTax?: number;
  lwfEmployee?: number;
  lwfEmployer?: number;
  taxDeductions?: number;
  advanceRecovery?: number;
  loanRecovery?: number;
  lwpDeduction?: number;
  totalDeductions: number;
  totalEmployerContributions?: number;
  monthlyCtc?: number;
  annualCtc?: number;
  netSalary: number;
  netPay?: number;
  panMasked?: string | null;
  uanNumber?: string | null;
  esiIpNumber?: string | null;
  bankAccountMasked?: string | null;
  ifscCode?: string | null;
  bankName?: string | null;
  status: string;
  paymentStatus?: string;
  paymentDate?: string | null;
  paymentReference?: string | null;
  isLocked?: boolean;
  createdAt?: string;
}

export interface HrmJobPosting {
  id: string;
  jobTitle: string;
  title?: string;
  departmentId?: string | null;
  department?: string | null;
  openingsCount: number;
  openings?: number;
  employmentType?: string;
  description?: string | null;
  status: 'OPEN' | 'CLOSED' | 'ON_HOLD';
  postedAt?: string;
  applicantsCount?: number;
  createdAt?: string;
}

export interface HrmCandidate {
  id: string;
  jobId: string;
  jobTitle?: string;
  name: string;
  email: string;
  phone?: string;
  currentStage: 'APPLIED' | 'SCREENING' | 'INTERVIEW' | 'OFFER' | 'HIRED' | 'REJECTED';
  rating?: number;
  appliedDate: string;
}

export interface HrmOnboardingTask {
  id: string;
  employeeId?: string | null;
  employeeName?: string | null;
  employeeNumber?: string | null;
  taskName: string;
  title?: string;
  category?: string;
  dueDate?: string | null;
  completedDate?: string | null;
  isCompleted: boolean;
  completed?: boolean;
  status?: 'PENDING' | 'COMPLETED';
  assignedTo?: string | null;
  createdAt?: string;
}

export interface HrmPerformanceReview {
  id: string;
  employeeId: string;
  employeeName?: string;
  reviewerId?: string | null;
  reviewerName?: string | null;
  cycleName: string;
  rating?: number | null;
  reviewNotes?: string | null;
  status: 'DRAFT' | 'SUBMITTED' | 'COMPLETED';
  createdAt?: string;
}

export interface HrmExpense {
  id: string;
  claimNumber?: string;
  employeeId: string;
  employeeName?: string;
  title: string;
  category: string;
  amount: number;
  currency?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REIMBURSED';
  date?: string;
  expenseDate?: string;
  receiptUrl?: string | null;
  notes?: string | null;
  createdAt?: string;
}

export interface HrmAsset {
  id: string;
  assetName: string;
  name?: string;
  assetTag: string;
  category: string;
  serialNumber?: string | null;
  cost?: number | null;
  status: 'AVAILABLE' | 'ASSIGNED' | 'MAINTENANCE' | 'DISPOSED';
  assignedToId?: string | null;
  assignedToName?: string | null;
  createdAt?: string;
}

export interface HrmTrainingProgram {
  id: string;
  title: string;
  trainer?: string | null;
  startDate: string;
  endDate: string;
  enrolledCount?: number;
  capacity?: number;
  status: 'UPCOMING' | 'ONGOING' | 'COMPLETED';
  createdAt?: string;
}

export interface HrmHelpdeskTicket {
  id: string;
  ticketNumber: string;
  employeeId?: string | null;
  employeeName?: string | null;
  subject: string;
  description: string;
  category: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  assignedTo?: string | null;
  createdAt?: string;
}

export interface HrmDashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  totalDepartments: number;
  totalDesignations: number;
  todayPresentCount: number;
  pendingLeavesCount: number;
  openJobPostingsCount: number;
  pendingExpensesCount: number;
}
