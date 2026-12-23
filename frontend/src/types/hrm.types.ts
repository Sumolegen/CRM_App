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
  branches?: Array<{ id: string; name: string; state: string }>;
  unassignedBranchCount?: number;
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
  jobGrade?: string | null;
  openingsCount: number;
  openings?: number;
  employmentType?: string;
  location?: string | null;
  description?: string | null;
  hiringManager?: string | null;
  status: 'OPEN' | 'CLOSED' | 'ON_HOLD';
  postedAt?: string;
  applicantsCount?: number;
  createdAt?: string;
}

export interface HrmCandidate {
  id: string;
  jobId?: string | null;
  jobTitle?: string | null;
  name: string;
  fullName?: string;
  email: string;
  phone?: string | null;
  resumeUrl?: string | null;
  currentCompany?: string | null;
  experienceYears?: number;
  expectedCtc?: number | null;
  noticePeriodDays?: number;
  currentStage: 'APPLIED' | 'SCREENING' | 'INTERVIEW' | 'SELECTED' | 'OFFER' | 'HIRED' | 'REJECTED';
  rating?: number;
  convertedEmployeeId?: string | null;
  interviews?: HrmInterview[];
  offers?: HrmOfferLetter[];
  appliedDate: string;
}

export interface HrmInterview {
  id: string;
  candidateId: string;
  candidateName?: string;
  jobTitle?: string | null;
  roundName: string;
  interviewerName?: string | null;
  interviewerId?: string | null;
  scheduledAt: string;
  meetingLink?: string | null;
  feedback?: string | null;
  score?: number | null;
  recommendation?: 'STRONG_HIRE' | 'HIRE' | 'HOLD' | 'NO_HIRE' | null;
  status: string;
}

export interface HrmOfferLetter {
  id: string;
  candidateId: string;
  jobId?: string | null;
  offeredCtc: number;
  designation: string;
  joiningDate?: string | null;
  letterType: 'OFFER_LETTER' | 'APPOINTMENT_LETTER';
  letterContent?: string | null;
  status: 'ISSUED' | 'ACCEPTED' | 'DECLINED';
  issuedAt?: string;
  respondedAt?: string | null;
  candidate?: { id: string; fullName: string; email: string; convertedEmployeeId?: string | null };
  jobPosting?: { jobTitle: string } | null;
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

export interface HrmEmployeeGoal {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string;
  cycleName: string;
  title: string;
  kpiMetric?: string | null;
  targetValue?: string | null;
  achievedValue?: string | null;
  weightagePercent: number;
  progressPercent: number;
  status: 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt?: string;
}

export interface HrmPerformanceReview {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string;
  reviewerId?: string | null;
  reviewerName?: string | null;
  cycleName: string;
  reviewPeriod?: string;
  selfRating?: number | null;
  selfAssessmentNotes?: string | null;
  managerRating?: number | null;
  rating?: number | null;
  reviewNotes?: string | null;
  incrementRecommendPct?: number | null;
  promotionRecommended?: boolean;
  recommendedDesignation?: string | null;
  isPipRecommended?: boolean;
  pipDetails?: any;
  status: 'DRAFT' | 'SELF_SUBMITTED' | 'MANAGER_REVIEWED' | 'SUBMITTED' | 'COMPLETED';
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
  description?: string | null;
  category?: 'TECHNICAL' | 'COMPLIANCE' | 'POSH' | 'SAFETY' | 'LEADERSHIP' | string;
  isMandatoryCompliance?: boolean;
  complianceType?: string | null;
  trainer?: string | null;
  instructor?: string | null;
  startDate: string;
  endDate?: string | null;
  enrolledCount?: number;
  completedCount?: number;
  completionRate?: number;
  totalSpend?: number;
  capacity?: number;
  costPerSeat?: number;
  status: 'UPCOMING' | 'SCHEDULED' | 'IN_PROGRESS' | 'ONGOING' | 'COMPLETED';
  createdAt?: string;
}

export interface HrmTrainingEnrollment {
  id: string;
  programId: string;
  programTitle?: string;
  category?: string;
  isMandatoryCompliance?: boolean;
  employeeId: string;
  employeeName?: string;
  employeeNumber?: string;
  attendanceStatus: 'ENROLLED' | 'ATTENDED' | 'COMPLETED' | 'ABSENT';
  completionDate?: string | null;
  certificateUrl?: string | null;
  trainingExpenseAmt?: number;
  feedbackRating?: number | null;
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

// ==================== PHASE 6: MATERNITY, POSH & EXIT F&F ====================

export interface HrmMaternityCase {
  id: string;
  employeeId: string;
  employee?: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    department?: { id: string; name: string } | null;
    designation?: { id: string; name: string } | null;
    branch?: { id: string; name: string; state: string } | null;
  };
  daysWorkedLast12M: number;
  isEligible: boolean;
  claimCategory: 'FIRST_TWO_CHILDREN' | 'THIRD_OR_SUBSEQUENT' | 'ADOPTING_MOTHER' | 'COMMISSIONING_MOTHER' | 'MISCARRIAGE';
  entitlementWeeks: number;
  expectedDeliveryDate?: string | null;
  actualDeliveryDate?: string | null;
  leaveStartDate: string;
  leaveEndDate: string;
  actualReturnDate?: string | null;
  medicalBonusAmount: number;
  benefitAmountEstimate: number;
  status: 'APPLIED' | 'APPROVED' | 'ON_LEAVE' | 'RETURNED' | 'REJECTED';
  notes?: string | null;
}

export interface HrmPoshCommitteeMember {
  id: string;
  branchId?: string | null;
  branch?: { id: string; name: string; state?: string } | null;
  userId?: string | null;
  employeeId?: string | null;
  name: string;
  email?: string | null;
  role: 'PRESIDING_OFFICER' | 'INTERNAL_MEMBER' | 'EXTERNAL_NGO_MEMBER';
  designation?: string | null;
  appointedAt: string;
  termEndDate?: string | null;
  isActive: boolean;
}

export interface HrmPoshComplaint {
  id: string;
  caseNumber: string;
  complainantAlias: string;
  branchId?: string | null;
  branch?: { id: string; name: string; state?: string } | null;
  incidentDate: string;
  reportedDate: string;
  inquiryDeadline?: string | null;
  daysRemaining?: number | null;
  conciliationRequested: boolean;
  interimReliefGranted?: string | null;
  status: 'REGISTERED' | 'CONCILIATION' | 'INQUIRY_IN_PROGRESS' | 'REPORT_SUBMITTED' | 'ACTION_TAKEN' | 'CLOSED';
  actionRecommended?: string | null;
  actionTaken?: string | null;
  closedAt?: string | null;
  isConfidential: boolean;
  respondentDetails?: string | null;
  description?: string | null;
  findingSummary?: string | null;
  logs?: Array<{ id: string; eventType: string; eventDate: string; notes?: string | null }>;
}

export interface HrmFnfSettlement {
  id: string;
  exitRecordId: string;
  employeeId: string;
  settlementNumber: string;
  settlementDate: string;
  workedDaysInFinalMonth: number;
  pendingSalary: number;
  leaveEncashmentDays: number;
  leaveEncashmentAmount: number;
  gratuityPayable: number;
  bonusPayable: number;
  reimbursementsPayable: number;
  otherEarnings: number;
  grossPayable: number;
  noticeShortfallRecovery: number;
  loanAdvanceRecovery: number;
  statutoryDeductions: number;
  otherDeductions: number;
  totalDeductions: number;
  netSettlementAmount: number;
  calculationSnapshot?: any;
  status: 'DRAFT' | 'APPROVED' | 'PAID';
  paymentDate?: string | null;
  paymentReference?: string | null;
}

export interface HrmExitRecord {
  id: string;
  employeeId: string;
  employee?: {
    id: string;
    employeeNumber: string;
    firstName: string;
    lastName: string;
    joiningDate?: string | null;
    noticePeriodDays: number;
    employmentCategory?: string;
    salary?: number | null;
    department?: { id: string; name: string } | null;
    designation?: { id: string; name: string } | null;
    branch?: { id: string; name: string; state: string } | null;
  };
  resignationDate: string;
  noticePeriodDays: number;
  requestedLastDay: string;
  approvedLastDay?: string | null;
  noticeWaiverDays: number;
  noticeShortfallDays: number;
  exitType: string;
  reason?: string | null;
  exitInterviewNotes?: string | null;
  assetClearanceStatus: 'PENDING' | 'CLEARED';
  itAccessRevoked: boolean;
  relievingLetterUrl?: string | null;
  experienceCertUrl?: string | null;
  status: 'SUBMITTED' | 'APPROVED' | 'CLEARANCE_IN_PROGRESS' | 'FNF_PENDING' | 'COMPLETED' | 'WITHDRAWN';
  statutoryDueDate?: string | null;
  settlement?: HrmFnfSettlement | null;
  fnfSettlement?: HrmFnfSettlement | null;
}
