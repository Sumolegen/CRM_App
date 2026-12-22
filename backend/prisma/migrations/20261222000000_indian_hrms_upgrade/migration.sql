-- DropForeignKey
ALTER TABLE "HrmPayslip" DROP CONSTRAINT "HrmPayslip_employeeId_fkey";

-- DropForeignKey
ALTER TABLE "HrmPayslip" DROP CONSTRAINT "HrmPayslip_payrollRunId_fkey";

-- AlterTable
ALTER TABLE "HrmAsset" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "HrmAssetAssignment" ADD COLUMN     "condition" TEXT DEFAULT 'GOOD';

-- AlterTable
ALTER TABLE "HrmAttendance" ADD COLUMN     "biometricDeviceId" TEXT,
ADD COLUMN     "breakMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "earlyDepartureMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isHoliday" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isWeeklyOff" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lateMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "locationCoords" JSONB DEFAULT '{}',
ADD COLUMN     "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "rawPunchLogs" JSONB DEFAULT '[]',
ADD COLUMN     "regularizationStatus" TEXT,
ADD COLUMN     "shiftId" TEXT;

-- AlterTable
ALTER TABLE "HrmDepartment" ADD COLUMN     "annualBudget" DOUBLE PRECISION DEFAULT 0,
ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "costCenterCode" TEXT,
ADD COLUMN     "costCenterName" TEXT,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "HrmDesignation" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "jobRoleId" TEXT,
ADD COLUMN     "rank" INTEGER DEFAULT 1;

-- AlterTable
ALTER TABLE "HrmEmployee" ADD COLUMN     "aadhaarEncrypted" TEXT,
ADD COLUMN     "aadhaarHash" TEXT,
ADD COLUMN     "aadhaarMasked" TEXT,
ADD COLUMN     "accountHolderName" TEXT,
ADD COLUMN     "bankAccountEncrypted" TEXT,
ADD COLUMN     "bankAccountMasked" TEXT,
ADD COLUMN     "bankBranch" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "bloodGroup" TEXT,
ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "contractEndDate" TIMESTAMP(3),
ADD COLUMN     "contractStartDate" TIMESTAMP(3),
ADD COLUMN     "costCenterId" TEXT,
ADD COLUMN     "currentAddress" JSONB DEFAULT '{}',
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "disabilityType" TEXT,
ADD COLUMN     "emergencyContactName" TEXT,
ADD COLUMN     "emergencyContactPhone" TEXT,
ADD COLUMN     "emergencyContactRelation" TEXT,
ADD COLUMN     "employmentCategory" TEXT NOT NULL DEFAULT 'PERMANENT',
ADD COLUMN     "employmentStatusDetail" TEXT NOT NULL DEFAULT 'CONFIRMED',
ADD COLUMN     "esiApplicable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "esiDispensary" TEXT,
ADD COLUMN     "esiIpNumber" TEXT,
ADD COLUMN     "exitReason" TEXT,
ADD COLUMN     "fatherOrSpouseName" TEXT,
ADD COLUMN     "gratuityEligible" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "ifscCode" TEXT,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPersonWithDisability" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "jobRoleId" TEXT,
ADD COLUMN     "lastWorkingDate" TIMESTAMP(3),
ADD COLUMN     "lwfApplicable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maritalStatus" TEXT,
ADD COLUMN     "middleName" TEXT,
ADD COLUMN     "nationality" TEXT DEFAULT 'Indian',
ADD COLUMN     "noticePeriodDays" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "officialEmail" TEXT,
ADD COLUMN     "otEligible" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "panEncrypted" TEXT,
ADD COLUMN     "panHash" TEXT,
ADD COLUMN     "panMasked" TEXT,
ADD COLUMN     "permanentAddress" JSONB DEFAULT '{}',
ADD COLUMN     "personalEmail" TEXT,
ADD COLUMN     "pfApplicable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pfJoiningDate" TIMESTAMP(3),
ADD COLUMN     "pfMemberId" TEXT,
ADD COLUMN     "pfOnActualWages" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "previousPfAccountNo" TEXT,
ADD COLUMN     "probationEndDate" TIMESTAMP(3),
ADD COLUMN     "probationMonths" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN     "ptApplicable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "reportingManagerId" TEXT,
ADD COLUMN     "resignationDate" TIMESTAMP(3),
ADD COLUMN     "skillCategory" TEXT NOT NULL DEFAULT 'SKILLED',
ADD COLUMN     "taxRegimePreference" TEXT NOT NULL DEFAULT 'NEW',
ADD COLUMN     "uanNumber" TEXT,
ADD COLUMN     "userId" TEXT,
ADD COLUMN     "vpfPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
ALTER COLUMN "currency" SET DEFAULT 'INR';

-- AlterTable
ALTER TABLE "HrmEmployeeCertification" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "HrmEmployeeDocument" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "fileRecordId" TEXT,
ADD COLUMN     "isConfidential" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "title" TEXT,
ADD COLUMN     "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "verifiedByUserId" TEXT;

-- AlterTable
ALTER TABLE "HrmEmployeeEducation" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "HrmEmployeeExperience" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "HrmEmployeeSkill" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verified" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "HrmEmploymentType" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'PERMANENT',
ADD COLUMN     "defaultNoticePeriodDays" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "defaultProbationMonths" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "gratuityEligibleRule" TEXT NOT NULL DEFAULT '5_YEARS',
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "HrmExpense" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedBy" TEXT,
ADD COLUMN     "payrollRunId" TEXT,
ALTER COLUMN "currency" SET DEFAULT 'INR';

-- AlterTable
ALTER TABLE "HrmJobGrade" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'ACTIVE',
ALTER COLUMN "currency" SET DEFAULT 'INR';

-- AlterTable
ALTER TABLE "HrmJobPosting" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "location" TEXT,
ALTER COLUMN "employmentType" SET DEFAULT 'Permanent';

-- AlterTable
ALTER TABLE "HrmLeaveRequest" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cancelledBy" TEXT,
ADD COLUMN     "halfDaySession" TEXT,
ADD COLUMN     "hrApprovedBy" TEXT,
ADD COLUMN     "isHalfDay" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "leaveTypeId" TEXT;

-- AlterTable
ALTER TABLE "HrmLocation" ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pinCode" TEXT,
ADD COLUMN     "timezone" TEXT DEFAULT 'Asia/Kolkata',
ALTER COLUMN "country" SET DEFAULT 'India';

-- AlterTable
ALTER TABLE "HrmPayrollRun" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedBy" TEXT,
ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "financialYear" TEXT,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lockedAt" TIMESTAMP(3),
ADD COLUMN     "lockedBy" TEXT,
ADD COLUMN     "monthNumber" INTEGER,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "payPeriodEnd" TIMESTAMP(3),
ADD COLUMN     "payPeriodStart" TIMESTAMP(3),
ADD COLUMN     "paymentRef" TEXT,
ADD COLUMN     "periodCode" TEXT,
ADD COLUMN     "ruleSnapshotJson" JSONB DEFAULT '{}',
ADD COLUMN     "submittedBy" TEXT,
ADD COLUMN     "totalCtc" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEdli" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEmployeeEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEmployeePf" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEmployerContributions" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEmployerEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEmployerPf" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEps" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalLwf" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalPt" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalTds" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "HrmPayslip" ADD COLUMN     "advanceRecovery" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "annualCtc" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "appliedRuleSnapshot" JSONB DEFAULT '{}',
ADD COLUMN     "arrearsAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "bankAccountMasked" TEXT,
ADD COLUMN     "bonusAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "conveyanceAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "daAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "deductionsBreakdown" JSONB DEFAULT '{}',
ADD COLUMN     "earningsBreakdown" JSONB DEFAULT '{}',
ADD COLUMN     "employeeEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "employeePf" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "employerBreakdown" JSONB DEFAULT '{}',
ADD COLUMN     "employerEdli" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "employerEps" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "employerEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "employerPf" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "esiIpNumber" TEXT,
ADD COLUMN     "esiWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "grossEarnings" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "hraAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "ifscCode" TEXT,
ADD COLUMN     "isLocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "loanRecovery" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "lopDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "lwfEmployee" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "lwfEmployer" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "lwpDeduction" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "medicalAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "monthNumber" INTEGER,
ADD COLUMN     "monthlyCtc" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "otherDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "overtimeAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "paidDays" DOUBLE PRECISION NOT NULL DEFAULT 30,
ADD COLUMN     "panMasked" TEXT,
ADD COLUMN     "paymentReference" TEXT,
ADD COLUMN     "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "pfAdminCharges" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "pfWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "professionalTax" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "reimbursementsAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "specialAllowanceAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "statutoryWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalCalendarDays" DOUBLE PRECISION NOT NULL DEFAULT 30,
ADD COLUMN     "totalDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "totalEmployerContributions" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "uanNumber" TEXT,
ADD COLUMN     "vpfAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "year" INTEGER;

-- AlterTable
ALTER TABLE "HrmPerformanceReview" ADD COLUMN     "incrementRecommendPct" DOUBLE PRECISION DEFAULT 0,
ADD COLUMN     "isPipRecommended" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "managerRating" DOUBLE PRECISION,
ADD COLUMN     "pipDetails" JSONB DEFAULT '{}',
ADD COLUMN     "promotionRecommended" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recommendedDesignation" TEXT,
ADD COLUMN     "selfAssessmentNotes" TEXT,
ADD COLUMN     "selfRating" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "HrmShift" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "fullDayHours" DOUBLE PRECISION NOT NULL DEFAULT 8.0,
ADD COLUMN     "graceLateMinutes" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "halfDayHours" DOUBLE PRECISION NOT NULL DEFAULT 4.0,
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isNightShift" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nightShiftAllowance" DOUBLE PRECISION DEFAULT 0,
ADD COLUMN     "overtimeEligible" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "weeklyOffDays" JSONB DEFAULT '["SUNDAY"]';

-- AlterTable
ALTER TABLE "HrmTrainingProgram" ADD COLUMN     "capacity" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'TECHNICAL',
ADD COLUMN     "complianceType" TEXT,
ADD COLUMN     "costPerSeat" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "isMandatoryCompliance" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "HrmBranch" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "city" TEXT,
    "address" TEXT,
    "pinCode" TEXT,
    "establishmentType" TEXT NOT NULL DEFAULT 'SHOPS_AND_ESTABLISHMENT',
    "industry" TEXT NOT NULL DEFAULT 'Information Technology',
    "tanNumber" TEXT,
    "panNumber" TEXT,
    "gstin" TEXT,
    "epfEstablishmentCode" TEXT,
    "esicEmployerCode" TEXT,
    "ptRegistrationNumber" TEXT,
    "lwfRegistrationNumber" TEXT,
    "linNumber" TEXT,
    "weeklyOffPattern" JSONB DEFAULT '{"sunday": true, "alternateSaturday": false}',
    "standardWorkHours" DOUBLE PRECISION NOT NULL DEFAULT 8.0,
    "workingDaysPerWeek" INTEGER NOT NULL DEFAULT 6,
    "isHeadquarters" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmBranch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmCostCenter" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "branchId" TEXT,
    "departmentId" TEXT,
    "budgetAmount" DOUBLE PRECISION DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmCostCenter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmJobRole" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "title" TEXT NOT NULL,
    "departmentId" TEXT,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmJobRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmEmployeeNominee" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3),
    "phone" TEXT,
    "address" TEXT,
    "nominationFor" TEXT NOT NULL DEFAULT 'ALL',
    "sharePercentage" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "isMinor" BOOLEAN NOT NULL DEFAULT false,
    "guardianName" TEXT,
    "isDependent" BOOLEAN NOT NULL DEFAULT false,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmEmployeeNominee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmEmployeeHistory" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "previousValue" TEXT,
    "newValue" TEXT,
    "effectiveDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB DEFAULT '{}',
    "changedByUserId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrmEmployeeHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmAttendanceRegularization" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "attendanceId" TEXT,
    "attendanceDate" TIMESTAMP(3) NOT NULL,
    "requestType" TEXT NOT NULL,
    "requestedClockIn" TIMESTAMP(3),
    "requestedClockOut" TIMESTAMP(3),
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "managerApprovedBy" TEXT,
    "managerApprovedAt" TIMESTAMP(3),
    "hrApprovedBy" TEXT,
    "hrApprovedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmAttendanceRegularization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmOvertimeRecord" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "attendanceId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "regularHours" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overtimeType" TEXT NOT NULL DEFAULT 'WEEKDAY',
    "multiplier" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
    "hourlyRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overtimeAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "payrollRunId" TEXT,
    "notes" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmOvertimeRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmLeaveType" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "stateCode" TEXT DEFAULT 'ALL',
    "annualQuota" DOUBLE PRECISION NOT NULL DEFAULT 12,
    "accrualFrequency" TEXT NOT NULL DEFAULT 'ANNUAL',
    "carryForwardAllowed" BOOLEAN NOT NULL DEFAULT false,
    "maxCarryForwardDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "encashmentAllowed" BOOLEAN NOT NULL DEFAULT false,
    "maxEncashmentDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "applicableGender" TEXT NOT NULL DEFAULT 'ALL',
    "minServiceDaysRequired" INTEGER NOT NULL DEFAULT 0,
    "isStatutory" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmLeaveType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmLeaveBalance" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "allocated" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "accrued" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "carriedForward" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "used" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "encashed" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lapsed" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pending" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmLeaveBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmHoliday" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "year" INTEGER NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'ALL',
    "branchId" TEXT,
    "holidayType" TEXT NOT NULL DEFAULT 'FESTIVAL',
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmHoliday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmStatutoryRule" (
    "id" TEXT NOT NULL,
    "ruleCode" TEXT NOT NULL,
    "ruleName" TEXT NOT NULL,
    "statutoryCategory" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'ALL',
    "establishmentType" TEXT NOT NULL DEFAULT 'ALL',
    "employeeCategory" TEXT NOT NULL DEFAULT 'ALL',
    "industry" TEXT,
    "skillCategory" TEXT,
    "financialYear" TEXT,
    "contributionRateEmployee" DOUBLE PRECISION,
    "contributionRateEmployer" DOUBLE PRECISION,
    "epsRate" DOUBLE PRECISION,
    "edliRate" DOUBLE PRECISION,
    "adminChargeRate" DOUBLE PRECISION,
    "wageCeiling" DOUBLE PRECISION,
    "minimumLimit" DOUBLE PRECISION,
    "maximumLimit" DOUBLE PRECISION,
    "slabs" JSONB DEFAULT '[]',
    "eligibilityConditions" JSONB DEFAULT '{}',
    "formulaConfig" JSONB DEFAULT '{}',
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveUntil" TIMESTAMP(3),
    "governmentNotificationRef" TEXT,
    "sourceUrl" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "parentRuleId" TEXT,
    "approvalStatus" TEXT NOT NULL DEFAULT 'APPROVED',
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmStatutoryRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmSalaryComponent" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "componentType" TEXT NOT NULL,
    "calculationType" TEXT NOT NULL DEFAULT 'FIXED',
    "defaultPercentage" DOUBLE PRECISION,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "isPartOfPfWage" BOOLEAN NOT NULL DEFAULT false,
    "isPartOfEsiWage" BOOLEAN NOT NULL DEFAULT false,
    "isPartOfPtWage" BOOLEAN NOT NULL DEFAULT false,
    "isPartOfGratuityWage" BOOLEAN NOT NULL DEFAULT false,
    "isPartOfSocialSecurityWage" BOOLEAN NOT NULL DEFAULT false,
    "isStatutory" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmSalaryComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmSalaryStructure" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "structureName" TEXT NOT NULL DEFAULT 'Standard Indian CTC Structure',
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMP(3),
    "annualCtc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "monthlyCtc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "basicPay" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "daPay" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hraPay" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conveyancePay" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "medicalPay" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "specialAllowance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherAllowances" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "grossSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "statutoryWageBase" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "employerPf" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "employerEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "employerGratuityProvision" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netTakeHomeEstimate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "minimumWageCompliant" BOOLEAN NOT NULL DEFAULT true,
    "minimumWageAlert" TEXT,
    "revisionReason" TEXT,
    "approvedBy" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmSalaryStructure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmSalaryStructureItem" (
    "id" TEXT NOT NULL,
    "salaryStructureId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "amountMonthly" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "amountAnnual" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmSalaryStructureItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmEmployeeLoanAdvance" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SALARY_ADVANCE',
    "principalAmount" DOUBLE PRECISION NOT NULL,
    "interestRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tenureMonths" INTEGER NOT NULL DEFAULT 1,
    "emiAmount" DOUBLE PRECISION NOT NULL,
    "totalRepaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remainingBalance" DOUBLE PRECISION NOT NULL,
    "startMonth" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "reason" TEXT,
    "approvedBy" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmEmployeeLoanAdvance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmPfRecord" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT,
    "payslipId" TEXT,
    "employeeId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "uanNumber" TEXT,
    "pfMemberId" TEXT,
    "grossWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pfWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "epsWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "edliWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "eeEpf12" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "vpfAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "erEpfShare" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "erEpsShare" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "erEdli05" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "erAdminCharges" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ncpDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "refundAdvance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "appliedRuleId" TEXT,
    "challanId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrmPfRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmEsiRecord" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT,
    "payslipId" TEXT,
    "employeeId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "esiIpNumber" TEXT,
    "contributionPeriod" TEXT NOT NULL,
    "esiWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "eeEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "erEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalEsi" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ipDays" DOUBLE PRECISION NOT NULL DEFAULT 30,
    "isContinuationBenefit" BOOLEAN NOT NULL DEFAULT false,
    "isPwdCeilingApplied" BOOLEAN NOT NULL DEFAULT false,
    "reasonCode" TEXT,
    "appliedRuleId" TEXT,
    "challanId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrmEsiRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmPtRecord" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT,
    "payslipId" TEXT,
    "employeeId" TEXT NOT NULL,
    "branchId" TEXT,
    "state" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "periodType" TEXT NOT NULL,
    "grossWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ptWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ptAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isExempt" BOOLEAN NOT NULL DEFAULT false,
    "exemptionReason" TEXT,
    "appliedRuleId" TEXT,
    "challanId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrmPtRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmLwfRecord" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT,
    "payslipId" TEXT,
    "employeeId" TEXT NOT NULL,
    "branchId" TEXT,
    "state" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "frequency" TEXT NOT NULL,
    "eeLwf" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "erLwf" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalLwf" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isApplicable" BOOLEAN NOT NULL DEFAULT true,
    "appliedRuleId" TEXT,
    "challanId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrmLwfRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmTaxDeclaration" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "regime" TEXT NOT NULL DEFAULT 'NEW',
    "panMasked" TEXT,
    "hraRentPaidAnnual" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "landlordName" TEXT,
    "landlordPan" TEXT,
    "isMetroCity" BOOLEAN NOT NULL DEFAULT false,
    "sec80CAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sec80DAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sec80CCD1BAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "homeLoanInterestSec24" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherIncome" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "previousEmployerGross" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "previousEmployerTds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherExemptions" JSONB DEFAULT '{}',
    "declarationJson" JSONB DEFAULT '{}',
    "proofStatus" TEXT NOT NULL DEFAULT 'DECLARED',
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmTaxDeclaration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmTaxCalculation" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "payrollRunId" TEXT,
    "financialYear" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "quarter" TEXT NOT NULL,
    "regime" TEXT NOT NULL,
    "projectedAnnualGross" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "standardDeduction" DOUBLE PRECISION NOT NULL DEFAULT 75000,
    "exemptionsTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "chapter6ADeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxableIncome" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "slabTax" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rebateAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "surcharge" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "healthEducationCess" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "annualTaxLiability" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tdsDeductedYtd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "monthlyTds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "appliedRuleId" TEXT,
    "calculationBreakdown" JSONB DEFAULT '{}',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrmTaxCalculation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmGratuityRecord" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "employmentCategory" TEXT NOT NULL,
    "joiningDate" TIMESTAMP(3) NOT NULL,
    "calculationDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exitDate" TIMESTAMP(3),
    "serviceYearsExact" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "completedYearsCount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isEligible" BOOLEAN NOT NULL DEFAULT false,
    "eligibilityRuleUsed" TEXT NOT NULL,
    "lastDrawnWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gratuityAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "statutoryCapApplied" DOUBLE PRECISION NOT NULL DEFAULT 2000000,
    "nomineeName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACCRUED',
    "paidDate" TIMESTAMP(3),
    "paymentRef" TEXT,
    "settlementId" TEXT,
    "appliedRuleId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmGratuityRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmBonusRecord" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "bonusType" TEXT NOT NULL DEFAULT 'STATUTORY_BONUS',
    "daysWorked" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "applicableWages" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "wageCeilingApplied" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bonusPercentage" DOUBLE PRECISION NOT NULL DEFAULT 8.33,
    "calculatedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "allocableSurplus" DOUBLE PRECISION,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'COMPUTED',
    "paidDate" TIMESTAMP(3),
    "payrollRunId" TEXT,
    "appliedRuleId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmBonusRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmMinimumWageCheck" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "branchId" TEXT,
    "state" TEXT NOT NULL,
    "industry" TEXT NOT NULL,
    "skillCategory" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "employeeApplicableWage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notifiedBasic" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notifiedVda" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notifiedTotalMinWage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "variance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isCompliant" BOOLEAN NOT NULL DEFAULT true,
    "alertStatus" TEXT NOT NULL DEFAULT 'RESOLVED',
    "appliedRuleId" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "workspaceId" TEXT,

    CONSTRAINT "HrmMinimumWageCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmStatutoryChallan" (
    "id" TEXT NOT NULL,
    "statutoryCategory" TEXT NOT NULL,
    "branchId" TEXT,
    "state" TEXT NOT NULL DEFAULT 'ALL',
    "periodMonth" INTEGER,
    "periodYear" INTEGER NOT NULL,
    "financialYear" TEXT,
    "quarter" TEXT,
    "returnFormType" TEXT NOT NULL,
    "trrnOrChallanNumber" TEXT,
    "bsrCode" TEXT,
    "acknowledgementNumber" TEXT,
    "employeeShareAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "employerShareAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "adminChargesAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "interestOrPenaltyAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmountPayable" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "paidDate" TIMESTAMP(3),
    "filedDate" TIMESTAMP(3),
    "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "filingStatus" TEXT NOT NULL DEFAULT 'NOT_FILED',
    "receiptFileUrl" TEXT,
    "exportFormatNote" TEXT,
    "createdByUserId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmStatutoryChallan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmComplianceRecord" (
    "id" TEXT NOT NULL,
    "complianceName" TEXT NOT NULL,
    "complianceCode" TEXT NOT NULL,
    "statutoryCategory" TEXT NOT NULL,
    "branchId" TEXT,
    "state" TEXT NOT NULL DEFAULT 'ALL',
    "establishmentType" TEXT NOT NULL DEFAULT 'ALL',
    "frequency" TEXT NOT NULL,
    "periodLabel" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "responsibleUserId" TEXT,
    "responsiblePersonName" TEXT,
    "amountPayable" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "filingStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "challanId" TEXT,
    "challanNumber" TEXT,
    "acknowledgementNumber" TEXT,
    "supportingDocuments" JSONB DEFAULT '[]',
    "reminderStatus" TEXT NOT NULL DEFAULT 'NONE',
    "reminderSentAt" TIMESTAMP(3),
    "applicabilityReason" TEXT,
    "history" JSONB DEFAULT '[]',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmComplianceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmEmployeeGoal" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "cycleName" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kpiMetric" TEXT,
    "targetValue" TEXT,
    "achievedValue" TEXT,
    "weightagePercent" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "progressPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmEmployeeGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmCandidate" (
    "id" TEXT NOT NULL,
    "jobId" TEXT,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "resumeUrl" TEXT,
    "currentCompany" TEXT,
    "experienceYears" DOUBLE PRECISION DEFAULT 0,
    "expectedCtc" DOUBLE PRECISION,
    "noticePeriodDays" INTEGER DEFAULT 30,
    "currentStage" TEXT NOT NULL DEFAULT 'APPLIED',
    "rating" DOUBLE PRECISION DEFAULT 0,
    "skills" JSONB DEFAULT '[]',
    "convertedEmployeeId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmInterview" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "roundName" TEXT NOT NULL DEFAULT 'Technical Round 1',
    "interviewerName" TEXT,
    "interviewerId" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "meetingLink" TEXT,
    "feedback" TEXT,
    "score" DOUBLE PRECISION,
    "recommendation" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmInterview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmOfferLetter" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobId" TEXT,
    "offeredCtc" DOUBLE PRECISION NOT NULL,
    "designation" TEXT NOT NULL,
    "joiningDate" TIMESTAMP(3),
    "letterType" TEXT NOT NULL DEFAULT 'OFFER_LETTER',
    "letterNumber" TEXT,
    "letterContent" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "sentAt" TIMESTAMP(3),
    "respondedAt" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmOfferLetter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmTrainingEnrollment" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "attendanceStatus" TEXT NOT NULL DEFAULT 'ENROLLED',
    "completionDate" TIMESTAMP(3),
    "certificateUrl" TEXT,
    "trainingExpenseAmt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "feedbackRating" DOUBLE PRECISION,
    "feedbackNotes" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmTrainingEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmMaternityCase" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "daysWorkedLast12M" INTEGER NOT NULL DEFAULT 0,
    "isEligible" BOOLEAN NOT NULL DEFAULT true,
    "claimCategory" TEXT NOT NULL DEFAULT 'FIRST_TWO_CHILDREN',
    "entitlementWeeks" INTEGER NOT NULL DEFAULT 26,
    "expectedDeliveryDate" TIMESTAMP(3) NOT NULL,
    "actualDeliveryDate" TIMESTAMP(3),
    "leaveStartDate" TIMESTAMP(3),
    "leaveEndDate" TIMESTAMP(3),
    "actualReturnDate" TIMESTAMP(3),
    "medicalBonusAmount" DOUBLE PRECISION NOT NULL DEFAULT 3500,
    "benefitAmountEstimate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "supportingDocuments" JSONB DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'APPLIED',
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "notes" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmMaternityCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmPoshCommitteeMember" (
    "id" TEXT NOT NULL,
    "branchId" TEXT,
    "userId" TEXT,
    "employeeId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "designation" TEXT,
    "appointedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "termEndDate" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmPoshCommitteeMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmPoshComplaint" (
    "id" TEXT NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "complainantUserId" TEXT,
    "complainantEmployeeId" TEXT,
    "complainantAlias" TEXT NOT NULL,
    "respondentDetailsEncrypted" TEXT,
    "branchId" TEXT,
    "incidentDate" TIMESTAMP(3) NOT NULL,
    "reportedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "descriptionEncrypted" TEXT NOT NULL,
    "conciliationRequested" BOOLEAN NOT NULL DEFAULT false,
    "interimReliefGranted" TEXT,
    "inquiryDeadline" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'REGISTERED',
    "findingSummaryEncrypted" TEXT,
    "actionRecommended" TEXT,
    "actionTaken" TEXT,
    "closedAt" TIMESTAMP(3),
    "isConfidential" BOOLEAN NOT NULL DEFAULT true,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmPoshComplaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmPoshInvestigationLog" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordedByUserId" TEXT NOT NULL,
    "notesEncrypted" TEXT NOT NULL,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HrmPoshInvestigationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmExitRecord" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "resignationDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "noticePeriodDays" INTEGER NOT NULL DEFAULT 30,
    "requestedLastDay" TIMESTAMP(3),
    "approvedLastDay" TIMESTAMP(3),
    "noticeWaiverDays" INTEGER NOT NULL DEFAULT 0,
    "noticeShortfallDays" INTEGER NOT NULL DEFAULT 0,
    "exitType" TEXT NOT NULL DEFAULT 'RESIGNATION',
    "reason" TEXT,
    "exitInterviewNotes" TEXT,
    "assetClearanceStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "itAccessRevoked" BOOLEAN NOT NULL DEFAULT false,
    "relievingLetterUrl" TEXT,
    "experienceCertUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "statutoryDueDate" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmExitRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmFnfSettlement" (
    "id" TEXT NOT NULL,
    "exitRecordId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "settlementNumber" TEXT NOT NULL,
    "settlementDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "workedDaysInFinalMonth" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pendingSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "leaveEncashmentDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "leaveEncashmentAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gratuityPayable" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bonusPayable" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reimbursementsPayable" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherEarnings" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "grossPayable" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "noticeShortfallRecovery" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "loanAdvanceRecovery" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "statutoryDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalDeductions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netSettlementAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "calculationSnapshot" JSONB DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "paymentDate" TIMESTAMP(3),
    "paymentReference" TEXT,
    "approvedByUserId" TEXT,
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmFnfSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrmApprovalRequest" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "employeeId" TEXT,
    "title" TEXT NOT NULL,
    "requesterName" TEXT,
    "requestedByUserId" TEXT,
    "approverRole" TEXT NOT NULL DEFAULT 'DEPARTMENT_MANAGER',
    "approverUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "decidedAt" TIMESTAMP(3),
    "workspaceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrmApprovalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HrmBranch_code_key" ON "HrmBranch"("code");

-- CreateIndex
CREATE INDEX "HrmBranch_workspaceId_idx" ON "HrmBranch"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmBranch_state_idx" ON "HrmBranch"("state");

-- CreateIndex
CREATE INDEX "HrmBranch_establishmentType_idx" ON "HrmBranch"("establishmentType");

-- CreateIndex
CREATE INDEX "HrmBranch_status_idx" ON "HrmBranch"("status");

-- CreateIndex
CREATE INDEX "HrmBranch_isDeleted_idx" ON "HrmBranch"("isDeleted");

-- CreateIndex
CREATE INDEX "HrmCostCenter_workspaceId_idx" ON "HrmCostCenter"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmCostCenter_branchId_idx" ON "HrmCostCenter"("branchId");

-- CreateIndex
CREATE INDEX "HrmCostCenter_departmentId_idx" ON "HrmCostCenter"("departmentId");

-- CreateIndex
CREATE INDEX "HrmCostCenter_status_idx" ON "HrmCostCenter"("status");

-- CreateIndex
CREATE INDEX "HrmJobRole_workspaceId_idx" ON "HrmJobRole"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmJobRole_departmentId_idx" ON "HrmJobRole"("departmentId");

-- CreateIndex
CREATE INDEX "HrmJobRole_status_idx" ON "HrmJobRole"("status");

-- CreateIndex
CREATE INDEX "HrmEmployeeNominee_employeeId_idx" ON "HrmEmployeeNominee"("employeeId");

-- CreateIndex
CREATE INDEX "HrmEmployeeNominee_nominationFor_idx" ON "HrmEmployeeNominee"("nominationFor");

-- CreateIndex
CREATE INDEX "HrmEmployeeNominee_workspaceId_idx" ON "HrmEmployeeNominee"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmEmployeeHistory_employeeId_idx" ON "HrmEmployeeHistory"("employeeId");

-- CreateIndex
CREATE INDEX "HrmEmployeeHistory_eventType_idx" ON "HrmEmployeeHistory"("eventType");

-- CreateIndex
CREATE INDEX "HrmEmployeeHistory_effectiveDate_idx" ON "HrmEmployeeHistory"("effectiveDate");

-- CreateIndex
CREATE INDEX "HrmEmployeeHistory_workspaceId_idx" ON "HrmEmployeeHistory"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmAttendanceRegularization_employeeId_idx" ON "HrmAttendanceRegularization"("employeeId");

-- CreateIndex
CREATE INDEX "HrmAttendanceRegularization_attendanceId_idx" ON "HrmAttendanceRegularization"("attendanceId");

-- CreateIndex
CREATE INDEX "HrmAttendanceRegularization_status_idx" ON "HrmAttendanceRegularization"("status");

-- CreateIndex
CREATE INDEX "HrmAttendanceRegularization_attendanceDate_idx" ON "HrmAttendanceRegularization"("attendanceDate");

-- CreateIndex
CREATE INDEX "HrmAttendanceRegularization_workspaceId_idx" ON "HrmAttendanceRegularization"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmOvertimeRecord_employeeId_idx" ON "HrmOvertimeRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmOvertimeRecord_date_idx" ON "HrmOvertimeRecord"("date");

-- CreateIndex
CREATE INDEX "HrmOvertimeRecord_status_idx" ON "HrmOvertimeRecord"("status");

-- CreateIndex
CREATE INDEX "HrmOvertimeRecord_payrollRunId_idx" ON "HrmOvertimeRecord"("payrollRunId");

-- CreateIndex
CREATE INDEX "HrmOvertimeRecord_workspaceId_idx" ON "HrmOvertimeRecord"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmLeaveType_code_idx" ON "HrmLeaveType"("code");

-- CreateIndex
CREATE INDEX "HrmLeaveType_stateCode_idx" ON "HrmLeaveType"("stateCode");

-- CreateIndex
CREATE INDEX "HrmLeaveType_workspaceId_idx" ON "HrmLeaveType"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmLeaveType_status_idx" ON "HrmLeaveType"("status");

-- CreateIndex
CREATE INDEX "HrmLeaveBalance_employeeId_idx" ON "HrmLeaveBalance"("employeeId");

-- CreateIndex
CREATE INDEX "HrmLeaveBalance_leaveTypeId_idx" ON "HrmLeaveBalance"("leaveTypeId");

-- CreateIndex
CREATE INDEX "HrmLeaveBalance_year_idx" ON "HrmLeaveBalance"("year");

-- CreateIndex
CREATE INDEX "HrmLeaveBalance_workspaceId_idx" ON "HrmLeaveBalance"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmLeaveBalance_employeeId_leaveTypeId_year_key" ON "HrmLeaveBalance"("employeeId", "leaveTypeId", "year");

-- CreateIndex
CREATE INDEX "HrmHoliday_date_idx" ON "HrmHoliday"("date");

-- CreateIndex
CREATE INDEX "HrmHoliday_year_idx" ON "HrmHoliday"("year");

-- CreateIndex
CREATE INDEX "HrmHoliday_state_idx" ON "HrmHoliday"("state");

-- CreateIndex
CREATE INDEX "HrmHoliday_branchId_idx" ON "HrmHoliday"("branchId");

-- CreateIndex
CREATE INDEX "HrmHoliday_workspaceId_idx" ON "HrmHoliday"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmStatutoryRule_statutoryCategory_idx" ON "HrmStatutoryRule"("statutoryCategory");

-- CreateIndex
CREATE INDEX "HrmStatutoryRule_state_idx" ON "HrmStatutoryRule"("state");

-- CreateIndex
CREATE INDEX "HrmStatutoryRule_financialYear_idx" ON "HrmStatutoryRule"("financialYear");

-- CreateIndex
CREATE INDEX "HrmStatutoryRule_effectiveFrom_effectiveUntil_idx" ON "HrmStatutoryRule"("effectiveFrom", "effectiveUntil");

-- CreateIndex
CREATE INDEX "HrmStatutoryRule_approvalStatus_idx" ON "HrmStatutoryRule"("approvalStatus");

-- CreateIndex
CREATE INDEX "HrmStatutoryRule_isActive_idx" ON "HrmStatutoryRule"("isActive");

-- CreateIndex
CREATE INDEX "HrmStatutoryRule_workspaceId_idx" ON "HrmStatutoryRule"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmStatutoryRule_ruleCode_version_key" ON "HrmStatutoryRule"("ruleCode", "version");

-- CreateIndex
CREATE UNIQUE INDEX "HrmSalaryComponent_code_key" ON "HrmSalaryComponent"("code");

-- CreateIndex
CREATE INDEX "HrmSalaryComponent_componentType_idx" ON "HrmSalaryComponent"("componentType");

-- CreateIndex
CREATE INDEX "HrmSalaryComponent_workspaceId_idx" ON "HrmSalaryComponent"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmSalaryStructure_employeeId_idx" ON "HrmSalaryStructure"("employeeId");

-- CreateIndex
CREATE INDEX "HrmSalaryStructure_isActive_idx" ON "HrmSalaryStructure"("isActive");

-- CreateIndex
CREATE INDEX "HrmSalaryStructure_effectiveFrom_idx" ON "HrmSalaryStructure"("effectiveFrom");

-- CreateIndex
CREATE INDEX "HrmSalaryStructure_workspaceId_idx" ON "HrmSalaryStructure"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmSalaryStructureItem_salaryStructureId_idx" ON "HrmSalaryStructureItem"("salaryStructureId");

-- CreateIndex
CREATE INDEX "HrmSalaryStructureItem_componentId_idx" ON "HrmSalaryStructureItem"("componentId");

-- CreateIndex
CREATE INDEX "HrmEmployeeLoanAdvance_employeeId_idx" ON "HrmEmployeeLoanAdvance"("employeeId");

-- CreateIndex
CREATE INDEX "HrmEmployeeLoanAdvance_status_idx" ON "HrmEmployeeLoanAdvance"("status");

-- CreateIndex
CREATE INDEX "HrmEmployeeLoanAdvance_workspaceId_idx" ON "HrmEmployeeLoanAdvance"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmPfRecord_payslipId_key" ON "HrmPfRecord"("payslipId");

-- CreateIndex
CREATE INDEX "HrmPfRecord_payrollRunId_idx" ON "HrmPfRecord"("payrollRunId");

-- CreateIndex
CREATE INDEX "HrmPfRecord_employeeId_idx" ON "HrmPfRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmPfRecord_year_month_idx" ON "HrmPfRecord"("year", "month");

-- CreateIndex
CREATE INDEX "HrmPfRecord_challanId_idx" ON "HrmPfRecord"("challanId");

-- CreateIndex
CREATE INDEX "HrmPfRecord_workspaceId_idx" ON "HrmPfRecord"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmEsiRecord_payslipId_key" ON "HrmEsiRecord"("payslipId");

-- CreateIndex
CREATE INDEX "HrmEsiRecord_payrollRunId_idx" ON "HrmEsiRecord"("payrollRunId");

-- CreateIndex
CREATE INDEX "HrmEsiRecord_employeeId_idx" ON "HrmEsiRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmEsiRecord_year_month_idx" ON "HrmEsiRecord"("year", "month");

-- CreateIndex
CREATE INDEX "HrmEsiRecord_contributionPeriod_idx" ON "HrmEsiRecord"("contributionPeriod");

-- CreateIndex
CREATE INDEX "HrmEsiRecord_challanId_idx" ON "HrmEsiRecord"("challanId");

-- CreateIndex
CREATE INDEX "HrmEsiRecord_workspaceId_idx" ON "HrmEsiRecord"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmPtRecord_payslipId_key" ON "HrmPtRecord"("payslipId");

-- CreateIndex
CREATE INDEX "HrmPtRecord_payrollRunId_idx" ON "HrmPtRecord"("payrollRunId");

-- CreateIndex
CREATE INDEX "HrmPtRecord_employeeId_idx" ON "HrmPtRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmPtRecord_state_year_month_idx" ON "HrmPtRecord"("state", "year", "month");

-- CreateIndex
CREATE INDEX "HrmPtRecord_challanId_idx" ON "HrmPtRecord"("challanId");

-- CreateIndex
CREATE INDEX "HrmPtRecord_workspaceId_idx" ON "HrmPtRecord"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmLwfRecord_payslipId_key" ON "HrmLwfRecord"("payslipId");

-- CreateIndex
CREATE INDEX "HrmLwfRecord_payrollRunId_idx" ON "HrmLwfRecord"("payrollRunId");

-- CreateIndex
CREATE INDEX "HrmLwfRecord_employeeId_idx" ON "HrmLwfRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmLwfRecord_state_year_month_idx" ON "HrmLwfRecord"("state", "year", "month");

-- CreateIndex
CREATE INDEX "HrmLwfRecord_challanId_idx" ON "HrmLwfRecord"("challanId");

-- CreateIndex
CREATE INDEX "HrmLwfRecord_workspaceId_idx" ON "HrmLwfRecord"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmTaxDeclaration_employeeId_idx" ON "HrmTaxDeclaration"("employeeId");

-- CreateIndex
CREATE INDEX "HrmTaxDeclaration_financialYear_idx" ON "HrmTaxDeclaration"("financialYear");

-- CreateIndex
CREATE INDEX "HrmTaxDeclaration_regime_idx" ON "HrmTaxDeclaration"("regime");

-- CreateIndex
CREATE INDEX "HrmTaxDeclaration_workspaceId_idx" ON "HrmTaxDeclaration"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmTaxDeclaration_employeeId_financialYear_key" ON "HrmTaxDeclaration"("employeeId", "financialYear");

-- CreateIndex
CREATE INDEX "HrmTaxCalculation_employeeId_idx" ON "HrmTaxCalculation"("employeeId");

-- CreateIndex
CREATE INDEX "HrmTaxCalculation_payrollRunId_idx" ON "HrmTaxCalculation"("payrollRunId");

-- CreateIndex
CREATE INDEX "HrmTaxCalculation_financialYear_quarter_idx" ON "HrmTaxCalculation"("financialYear", "quarter");

-- CreateIndex
CREATE INDEX "HrmTaxCalculation_workspaceId_idx" ON "HrmTaxCalculation"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmGratuityRecord_employeeId_idx" ON "HrmGratuityRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmGratuityRecord_status_idx" ON "HrmGratuityRecord"("status");

-- CreateIndex
CREATE INDEX "HrmGratuityRecord_workspaceId_idx" ON "HrmGratuityRecord"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmBonusRecord_employeeId_idx" ON "HrmBonusRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmBonusRecord_financialYear_idx" ON "HrmBonusRecord"("financialYear");

-- CreateIndex
CREATE INDEX "HrmBonusRecord_bonusType_idx" ON "HrmBonusRecord"("bonusType");

-- CreateIndex
CREATE INDEX "HrmBonusRecord_status_idx" ON "HrmBonusRecord"("status");

-- CreateIndex
CREATE INDEX "HrmBonusRecord_workspaceId_idx" ON "HrmBonusRecord"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmMinimumWageCheck_employeeId_idx" ON "HrmMinimumWageCheck"("employeeId");

-- CreateIndex
CREATE INDEX "HrmMinimumWageCheck_state_idx" ON "HrmMinimumWageCheck"("state");

-- CreateIndex
CREATE INDEX "HrmMinimumWageCheck_isCompliant_idx" ON "HrmMinimumWageCheck"("isCompliant");

-- CreateIndex
CREATE INDEX "HrmMinimumWageCheck_alertStatus_idx" ON "HrmMinimumWageCheck"("alertStatus");

-- CreateIndex
CREATE INDEX "HrmMinimumWageCheck_workspaceId_idx" ON "HrmMinimumWageCheck"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmStatutoryChallan_statutoryCategory_idx" ON "HrmStatutoryChallan"("statutoryCategory");

-- CreateIndex
CREATE INDEX "HrmStatutoryChallan_branchId_idx" ON "HrmStatutoryChallan"("branchId");

-- CreateIndex
CREATE INDEX "HrmStatutoryChallan_state_idx" ON "HrmStatutoryChallan"("state");

-- CreateIndex
CREATE INDEX "HrmStatutoryChallan_paymentStatus_idx" ON "HrmStatutoryChallan"("paymentStatus");

-- CreateIndex
CREATE INDEX "HrmStatutoryChallan_filingStatus_idx" ON "HrmStatutoryChallan"("filingStatus");

-- CreateIndex
CREATE INDEX "HrmStatutoryChallan_dueDate_idx" ON "HrmStatutoryChallan"("dueDate");

-- CreateIndex
CREATE INDEX "HrmStatutoryChallan_workspaceId_idx" ON "HrmStatutoryChallan"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_statutoryCategory_idx" ON "HrmComplianceRecord"("statutoryCategory");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_branchId_idx" ON "HrmComplianceRecord"("branchId");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_state_idx" ON "HrmComplianceRecord"("state");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_frequency_idx" ON "HrmComplianceRecord"("frequency");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_dueDate_idx" ON "HrmComplianceRecord"("dueDate");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_paymentStatus_idx" ON "HrmComplianceRecord"("paymentStatus");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_filingStatus_idx" ON "HrmComplianceRecord"("filingStatus");

-- CreateIndex
CREATE INDEX "HrmComplianceRecord_workspaceId_idx" ON "HrmComplianceRecord"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmEmployeeGoal_employeeId_idx" ON "HrmEmployeeGoal"("employeeId");

-- CreateIndex
CREATE INDEX "HrmEmployeeGoal_cycleName_idx" ON "HrmEmployeeGoal"("cycleName");

-- CreateIndex
CREATE INDEX "HrmEmployeeGoal_workspaceId_idx" ON "HrmEmployeeGoal"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmCandidate_jobId_idx" ON "HrmCandidate"("jobId");

-- CreateIndex
CREATE INDEX "HrmCandidate_currentStage_idx" ON "HrmCandidate"("currentStage");

-- CreateIndex
CREATE INDEX "HrmCandidate_email_idx" ON "HrmCandidate"("email");

-- CreateIndex
CREATE INDEX "HrmCandidate_workspaceId_idx" ON "HrmCandidate"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmInterview_candidateId_idx" ON "HrmInterview"("candidateId");

-- CreateIndex
CREATE INDEX "HrmInterview_scheduledAt_idx" ON "HrmInterview"("scheduledAt");

-- CreateIndex
CREATE INDEX "HrmInterview_workspaceId_idx" ON "HrmInterview"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmOfferLetter_candidateId_idx" ON "HrmOfferLetter"("candidateId");

-- CreateIndex
CREATE INDEX "HrmOfferLetter_jobId_idx" ON "HrmOfferLetter"("jobId");

-- CreateIndex
CREATE INDEX "HrmOfferLetter_status_idx" ON "HrmOfferLetter"("status");

-- CreateIndex
CREATE INDEX "HrmOfferLetter_workspaceId_idx" ON "HrmOfferLetter"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmTrainingEnrollment_programId_idx" ON "HrmTrainingEnrollment"("programId");

-- CreateIndex
CREATE INDEX "HrmTrainingEnrollment_employeeId_idx" ON "HrmTrainingEnrollment"("employeeId");

-- CreateIndex
CREATE INDEX "HrmTrainingEnrollment_workspaceId_idx" ON "HrmTrainingEnrollment"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmTrainingEnrollment_programId_employeeId_key" ON "HrmTrainingEnrollment"("programId", "employeeId");

-- CreateIndex
CREATE INDEX "HrmMaternityCase_employeeId_idx" ON "HrmMaternityCase"("employeeId");

-- CreateIndex
CREATE INDEX "HrmMaternityCase_status_idx" ON "HrmMaternityCase"("status");

-- CreateIndex
CREATE INDEX "HrmMaternityCase_workspaceId_idx" ON "HrmMaternityCase"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmPoshCommitteeMember_branchId_idx" ON "HrmPoshCommitteeMember"("branchId");

-- CreateIndex
CREATE INDEX "HrmPoshCommitteeMember_userId_idx" ON "HrmPoshCommitteeMember"("userId");

-- CreateIndex
CREATE INDEX "HrmPoshCommitteeMember_role_idx" ON "HrmPoshCommitteeMember"("role");

-- CreateIndex
CREATE INDEX "HrmPoshCommitteeMember_isActive_idx" ON "HrmPoshCommitteeMember"("isActive");

-- CreateIndex
CREATE INDEX "HrmPoshCommitteeMember_workspaceId_idx" ON "HrmPoshCommitteeMember"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmPoshComplaint_caseNumber_key" ON "HrmPoshComplaint"("caseNumber");

-- CreateIndex
CREATE INDEX "HrmPoshComplaint_status_idx" ON "HrmPoshComplaint"("status");

-- CreateIndex
CREATE INDEX "HrmPoshComplaint_reportedDate_idx" ON "HrmPoshComplaint"("reportedDate");

-- CreateIndex
CREATE INDEX "HrmPoshComplaint_workspaceId_idx" ON "HrmPoshComplaint"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmPoshInvestigationLog_complaintId_idx" ON "HrmPoshInvestigationLog"("complaintId");

-- CreateIndex
CREATE INDEX "HrmPoshInvestigationLog_eventDate_idx" ON "HrmPoshInvestigationLog"("eventDate");

-- CreateIndex
CREATE INDEX "HrmPoshInvestigationLog_workspaceId_idx" ON "HrmPoshInvestigationLog"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmExitRecord_employeeId_idx" ON "HrmExitRecord"("employeeId");

-- CreateIndex
CREATE INDEX "HrmExitRecord_status_idx" ON "HrmExitRecord"("status");

-- CreateIndex
CREATE INDEX "HrmExitRecord_workspaceId_idx" ON "HrmExitRecord"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmFnfSettlement_exitRecordId_key" ON "HrmFnfSettlement"("exitRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "HrmFnfSettlement_settlementNumber_key" ON "HrmFnfSettlement"("settlementNumber");

-- CreateIndex
CREATE INDEX "HrmFnfSettlement_employeeId_idx" ON "HrmFnfSettlement"("employeeId");

-- CreateIndex
CREATE INDEX "HrmFnfSettlement_status_idx" ON "HrmFnfSettlement"("status");

-- CreateIndex
CREATE INDEX "HrmFnfSettlement_workspaceId_idx" ON "HrmFnfSettlement"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmApprovalRequest_module_entityId_idx" ON "HrmApprovalRequest"("module", "entityId");

-- CreateIndex
CREATE INDEX "HrmApprovalRequest_status_idx" ON "HrmApprovalRequest"("status");

-- CreateIndex
CREATE INDEX "HrmApprovalRequest_approverRole_idx" ON "HrmApprovalRequest"("approverRole");

-- CreateIndex
CREATE INDEX "HrmApprovalRequest_workspaceId_idx" ON "HrmApprovalRequest"("workspaceId");

-- CreateIndex
CREATE INDEX "HrmAttendance_shiftId_idx" ON "HrmAttendance"("shiftId");

-- CreateIndex
CREATE INDEX "HrmDepartment_branchId_idx" ON "HrmDepartment"("branchId");

-- CreateIndex
CREATE INDEX "HrmDepartment_isDeleted_idx" ON "HrmDepartment"("isDeleted");

-- CreateIndex
CREATE INDEX "HrmDesignation_jobRoleId_idx" ON "HrmDesignation"("jobRoleId");

-- CreateIndex
CREATE INDEX "HrmDesignation_isDeleted_idx" ON "HrmDesignation"("isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "HrmEmployee_userId_key" ON "HrmEmployee"("userId");

-- CreateIndex
CREATE INDEX "HrmEmployee_branchId_idx" ON "HrmEmployee"("branchId");

-- CreateIndex
CREATE INDEX "HrmEmployee_reportingManagerId_idx" ON "HrmEmployee"("reportingManagerId");

-- CreateIndex
CREATE INDEX "HrmEmployee_employmentCategory_idx" ON "HrmEmployee"("employmentCategory");

-- CreateIndex
CREATE INDEX "HrmEmployee_uanNumber_idx" ON "HrmEmployee"("uanNumber");

-- CreateIndex
CREATE INDEX "HrmEmployee_esiIpNumber_idx" ON "HrmEmployee"("esiIpNumber");

-- CreateIndex
CREATE INDEX "HrmEmployee_panHash_idx" ON "HrmEmployee"("panHash");

-- CreateIndex
CREATE INDEX "HrmEmployee_aadhaarHash_idx" ON "HrmEmployee"("aadhaarHash");

-- CreateIndex
CREATE INDEX "HrmEmployee_isDeleted_idx" ON "HrmEmployee"("isDeleted");

-- CreateIndex
CREATE INDEX "HrmEmployeeDocument_documentType_idx" ON "HrmEmployeeDocument"("documentType");

-- CreateIndex
CREATE INDEX "HrmEmployeeDocument_verificationStatus_idx" ON "HrmEmployeeDocument"("verificationStatus");

-- CreateIndex
CREATE INDEX "HrmEmploymentType_category_idx" ON "HrmEmploymentType"("category");

-- CreateIndex
CREATE INDEX "HrmEmploymentType_isDeleted_idx" ON "HrmEmploymentType"("isDeleted");

-- CreateIndex
CREATE INDEX "HrmJobGrade_isDeleted_idx" ON "HrmJobGrade"("isDeleted");

-- CreateIndex
CREATE INDEX "HrmLeaveRequest_leaveTypeId_idx" ON "HrmLeaveRequest"("leaveTypeId");

-- CreateIndex
CREATE INDEX "HrmLocation_branchId_idx" ON "HrmLocation"("branchId");

-- CreateIndex
CREATE INDEX "HrmLocation_state_idx" ON "HrmLocation"("state");

-- CreateIndex
CREATE INDEX "HrmLocation_isDeleted_idx" ON "HrmLocation"("isDeleted");

-- CreateIndex
CREATE INDEX "HrmPayrollRun_branchId_idx" ON "HrmPayrollRun"("branchId");

-- CreateIndex
CREATE INDEX "HrmPayrollRun_periodCode_idx" ON "HrmPayrollRun"("periodCode");

-- CreateIndex
CREATE INDEX "HrmPayslip_payPeriod_idx" ON "HrmPayslip"("payPeriod");

-- CreateIndex
CREATE INDEX "HrmTrainingProgram_category_idx" ON "HrmTrainingProgram"("category");

-- CreateIndex
CREATE INDEX "HrmTrainingProgram_isMandatoryCompliance_idx" ON "HrmTrainingProgram"("isMandatoryCompliance");

-- AddForeignKey
ALTER TABLE "HrmCostCenter" ADD CONSTRAINT "HrmCostCenter_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmCostCenter" ADD CONSTRAINT "HrmCostCenter_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "HrmDepartment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmJobRole" ADD CONSTRAINT "HrmJobRole_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "HrmDepartment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmDepartment" ADD CONSTRAINT "HrmDepartment_parentDepartmentId_fkey" FOREIGN KEY ("parentDepartmentId") REFERENCES "HrmDepartment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmDepartment" ADD CONSTRAINT "HrmDepartment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmDesignation" ADD CONSTRAINT "HrmDesignation_jobRoleId_fkey" FOREIGN KEY ("jobRoleId") REFERENCES "HrmJobRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLocation" ADD CONSTRAINT "HrmLocation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployee" ADD CONSTRAINT "HrmEmployee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployee" ADD CONSTRAINT "HrmEmployee_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployee" ADD CONSTRAINT "HrmEmployee_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "HrmCostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployee" ADD CONSTRAINT "HrmEmployee_jobRoleId_fkey" FOREIGN KEY ("jobRoleId") REFERENCES "HrmJobRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployee" ADD CONSTRAINT "HrmEmployee_reportingManagerId_fkey" FOREIGN KEY ("reportingManagerId") REFERENCES "HrmEmployee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployeeNominee" ADD CONSTRAINT "HrmEmployeeNominee_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployeeHistory" ADD CONSTRAINT "HrmEmployeeHistory_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmAttendance" ADD CONSTRAINT "HrmAttendance_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "HrmShift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmAttendanceRegularization" ADD CONSTRAINT "HrmAttendanceRegularization_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmAttendanceRegularization" ADD CONSTRAINT "HrmAttendanceRegularization_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "HrmAttendance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmOvertimeRecord" ADD CONSTRAINT "HrmOvertimeRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmOvertimeRecord" ADD CONSTRAINT "HrmOvertimeRecord_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "HrmAttendance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLeaveBalance" ADD CONSTRAINT "HrmLeaveBalance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLeaveBalance" ADD CONSTRAINT "HrmLeaveBalance_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "HrmLeaveType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLeaveRequest" ADD CONSTRAINT "HrmLeaveRequest_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "HrmLeaveType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmHoliday" ADD CONSTRAINT "HrmHoliday_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmSalaryStructure" ADD CONSTRAINT "HrmSalaryStructure_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmSalaryStructureItem" ADD CONSTRAINT "HrmSalaryStructureItem_salaryStructureId_fkey" FOREIGN KEY ("salaryStructureId") REFERENCES "HrmSalaryStructure"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmSalaryStructureItem" ADD CONSTRAINT "HrmSalaryStructureItem_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "HrmSalaryComponent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployeeLoanAdvance" ADD CONSTRAINT "HrmEmployeeLoanAdvance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPayrollRun" ADD CONSTRAINT "HrmPayrollRun_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPayslip" ADD CONSTRAINT "HrmPayslip_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "HrmPayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPayslip" ADD CONSTRAINT "HrmPayslip_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPfRecord" ADD CONSTRAINT "HrmPfRecord_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "HrmPayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPfRecord" ADD CONSTRAINT "HrmPfRecord_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "HrmPayslip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPfRecord" ADD CONSTRAINT "HrmPfRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPfRecord" ADD CONSTRAINT "HrmPfRecord_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "HrmStatutoryChallan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEsiRecord" ADD CONSTRAINT "HrmEsiRecord_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "HrmPayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEsiRecord" ADD CONSTRAINT "HrmEsiRecord_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "HrmPayslip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEsiRecord" ADD CONSTRAINT "HrmEsiRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEsiRecord" ADD CONSTRAINT "HrmEsiRecord_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "HrmStatutoryChallan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPtRecord" ADD CONSTRAINT "HrmPtRecord_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "HrmPayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPtRecord" ADD CONSTRAINT "HrmPtRecord_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "HrmPayslip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPtRecord" ADD CONSTRAINT "HrmPtRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPtRecord" ADD CONSTRAINT "HrmPtRecord_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPtRecord" ADD CONSTRAINT "HrmPtRecord_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "HrmStatutoryChallan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLwfRecord" ADD CONSTRAINT "HrmLwfRecord_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "HrmPayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLwfRecord" ADD CONSTRAINT "HrmLwfRecord_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "HrmPayslip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLwfRecord" ADD CONSTRAINT "HrmLwfRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLwfRecord" ADD CONSTRAINT "HrmLwfRecord_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmLwfRecord" ADD CONSTRAINT "HrmLwfRecord_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "HrmStatutoryChallan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmTaxDeclaration" ADD CONSTRAINT "HrmTaxDeclaration_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmTaxCalculation" ADD CONSTRAINT "HrmTaxCalculation_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmTaxCalculation" ADD CONSTRAINT "HrmTaxCalculation_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "HrmPayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmGratuityRecord" ADD CONSTRAINT "HrmGratuityRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmBonusRecord" ADD CONSTRAINT "HrmBonusRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmMinimumWageCheck" ADD CONSTRAINT "HrmMinimumWageCheck_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmMinimumWageCheck" ADD CONSTRAINT "HrmMinimumWageCheck_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmStatutoryChallan" ADD CONSTRAINT "HrmStatutoryChallan_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmComplianceRecord" ADD CONSTRAINT "HrmComplianceRecord_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmComplianceRecord" ADD CONSTRAINT "HrmComplianceRecord_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "HrmStatutoryChallan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmEmployeeGoal" ADD CONSTRAINT "HrmEmployeeGoal_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmCandidate" ADD CONSTRAINT "HrmCandidate_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "HrmJobPosting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmInterview" ADD CONSTRAINT "HrmInterview_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "HrmCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmOfferLetter" ADD CONSTRAINT "HrmOfferLetter_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "HrmCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmOfferLetter" ADD CONSTRAINT "HrmOfferLetter_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "HrmJobPosting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmTrainingEnrollment" ADD CONSTRAINT "HrmTrainingEnrollment_programId_fkey" FOREIGN KEY ("programId") REFERENCES "HrmTrainingProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmTrainingEnrollment" ADD CONSTRAINT "HrmTrainingEnrollment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmMaternityCase" ADD CONSTRAINT "HrmMaternityCase_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPoshCommitteeMember" ADD CONSTRAINT "HrmPoshCommitteeMember_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "HrmBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmPoshInvestigationLog" ADD CONSTRAINT "HrmPoshInvestigationLog_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "HrmPoshComplaint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmExitRecord" ADD CONSTRAINT "HrmExitRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmFnfSettlement" ADD CONSTRAINT "HrmFnfSettlement_exitRecordId_fkey" FOREIGN KEY ("exitRecordId") REFERENCES "HrmExitRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmFnfSettlement" ADD CONSTRAINT "HrmFnfSettlement_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrmOnboardingTask" ADD CONSTRAINT "HrmOnboardingTask_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "HrmEmployee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

