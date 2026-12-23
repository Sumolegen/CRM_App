import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { HrmRecruitmentService } from '../recruitment/recruitment.service';
import { HrmMaternityService } from './maternity.service';
import { HrmPoshService } from './posh.service';
import { HrmExitFnfService } from './exit-fnf.service';

describe('Phase 6 HR Operations & Statutory Workflows', () => {
  describe('HrmRecruitmentService (Candidate -> Employee & KYC Onboarding)', () => {
    let service: HrmRecruitmentService;
    let prismaMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmCandidate: { findUnique: vi.fn(), update: vi.fn() },
        hrmBranch: { findUnique: vi.fn(), findFirst: vi.fn() },
        hrmEmployee: { count: vi.fn(), create: vi.fn() },
        hrmEmployeeHistory: { create: vi.fn() },
        hrmOnboardingTask: { create: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      service = new HrmRecruitmentService(prismaMock, auditMock);
    });

    it('converts selected candidate to Probationary Employee and seeds 7 Indian KYC Onboarding tasks', async () => {
      prismaMock.hrmCandidate.findUnique.mockResolvedValue({
        id: 'cand-1',
        fullName: 'Priya Sharma',
        email: 'priya.sharma@example.in',
        phone: '+91-9876543210',
        expectedCtc: 900000,
        convertedEmployeeId: null,
        jobPosting: { departmentId: 'dept-eng', jobTitle: 'Senior Engineer' },
        offers: [{ offeredCtc: 1050000, designation: 'Senior Engineer', joiningDate: new Date('2026-12-01') }],
      });
      prismaMock.hrmBranch.findFirst.mockResolvedValue({ id: 'br-chennai' });
      prismaMock.hrmEmployee.count.mockResolvedValue(5);
      prismaMock.hrmEmployee.create.mockImplementation(async ({ data }: any) => ({
        id: 'emp-new-1',
        ...data,
      }));

      const emp = await service.convertCandidateToEmployee(
        'cand-1',
        { employmentCategory: 'PERMANENT' },
        { id: 'hr-user-1' },
      );

      expect(emp.employeeNumber).toBe('EMP-0106');
      expect(emp.employmentStatusDetail).toBe('PROBATION');
      expect(emp.salary).toBe(1050000);
      expect(prismaMock.hrmCandidate.update).toHaveBeenCalledWith({
        where: { id: 'cand-1' },
        data: { currentStage: 'HIRED', convertedEmployeeId: 'emp-new-1' },
      });
      expect(prismaMock.hrmEmployeeHistory.create).toHaveBeenCalledTimes(1);
      expect(prismaMock.hrmOnboardingTask.create).toHaveBeenCalledTimes(7);
    });
  });

  describe('HrmMaternityService (Maternity Benefit Act Eligibility & Privacy)', () => {
    let service: HrmMaternityService;
    let prismaMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
        hrmAttendance: { count: vi.fn() },
        hrmMaternityCase: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      service = new HrmMaternityService(prismaMock, auditMock);
    });

    it('awards 26 weeks & Rs 3,500 medical bonus when daysWorkedLast12M >= 80, and marks < 80 ineligible', async () => {
      prismaMock.hrmEmployee.findUnique.mockResolvedValue({
        id: 'emp-f1',
        employeeNumber: 'EMP-201',
        salary: 720000,
        salaryStructures: [{ grossSalary: 60000 }],
        workspaceId: 'ws-1',
      });
      prismaMock.hrmMaternityCase.create.mockImplementation(async ({ data }: any) => ({
        id: 'mat-1',
        ...data,
      }));

      const eligibleCase = await service.applyCase(
        {
          employeeId: 'emp-f1',
          claimCategory: 'FIRST_TWO_CHILDREN',
          leaveStartDate: '2026-12-01',
          daysWorkedLast12M: 120,
        },
        { id: 'hr-admin', role: 'HR_ADMIN' },
      );

      expect(eligibleCase.isEligible).toBe(true);
      expect(eligibleCase.entitlementWeeks).toBe(26);
      expect(eligibleCase.medicalBonusAmount).toBe(3500);
      // (60000 / 30) * 182 + 3500 = 364000 + 3500 = 367500
      expect(eligibleCase.benefitAmountEstimate).toBe(367500);

      const ineligibleCase = await service.applyCase(
        {
          employeeId: 'emp-f1',
          claimCategory: 'ADOPTING_MOTHER',
          leaveStartDate: '2026-12-01',
          daysWorkedLast12M: 45,
        },
        { id: 'hr-admin', role: 'HR_ADMIN' },
      );

      expect(ineligibleCase.isEligible).toBe(false);
      expect(ineligibleCase.entitlementWeeks).toBe(12);
      expect(ineligibleCase.benefitAmountEstimate).toBe(0);
    });

    it('blocks unauthorized managers/unrelated roles without hrm.maternity:read from listing maternity cases', async () => {
      prismaMock.hrmEmployee.findFirst.mockResolvedValue(null);
      await expect(
        service.listCases({}, { id: 'mgr-1', role: 'DEPARTMENT_MANAGER' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('HrmPoshService (AES-256-GCM Confidentiality, IC-Only Access & Sec 21 Report)', () => {
    let service: HrmPoshService;
    let prismaMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findFirst: vi.fn(), findUnique: vi.fn() },
        hrmBranch: { findMany: vi.fn().mockResolvedValue([]) },
        hrmTrainingProgram: { count: vi.fn() },
        hrmPoshCommitteeMember: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), count: vi.fn() },
        hrmPoshComplaint: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
        hrmPoshInvestigationLog: { create: vi.fn() },
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      service = new HrmPoshService(prismaMock, auditMock);
    });

    it('encrypts sensitive POSH narratives, calculates 90-day inquiry deadline & blocks HR_EXECUTIVE from inquiry updates', async () => {
      let storedRow: any = null;
      prismaMock.hrmEmployee.findFirst.mockResolvedValue({ id: 'emp-1' });
      prismaMock.hrmPoshComplaint.create.mockImplementation(async ({ data }: any) => {
        storedRow = { id: 'posh-1', ...data };
        return storedRow;
      });

      const filing = await service.registerComplaint(
        {
          respondentDetails: 'Senior Lead X',
          incidentDate: '2026-11-10',
          description: 'Confidential workplace harassment incident details.',
        },
        { id: 'user-emp-1', role: 'EMPLOYEE' },
      );

      expect(filing.caseNumber).toMatch(/^POSH-/);
      expect(storedRow.descriptionEncrypted).toMatch(/^v1:/);
      expect(storedRow.descriptionEncrypted).not.toContain('Confidential workplace');

      const diffDays = Math.round(
        (new Date(storedRow.inquiryDeadline).getTime() - new Date(storedRow.reportedDate).getTime()) /
          (1000 * 60 * 60 * 24),
      );
      expect(diffDays).toBe(90);

      // HR_EXECUTIVE is NOT an IC member -> must receive ForbiddenException
      prismaMock.hrmPoshCommitteeMember.findFirst.mockResolvedValue(null);
      await expect(
        service.updateComplaint('posh-1', { status: 'INQUIRY_IN_PROGRESS' }, { id: 'hr-exec-1', role: 'HR_EXECUTIVE' }),
      ).rejects.toThrow(ForbiddenException);

      // Active IC member -> allowed to decrypt complaints and view Section 21 Annual Report
      prismaMock.hrmPoshCommitteeMember.findFirst.mockResolvedValue({ id: 'ic-1', isActive: true });
      prismaMock.hrmPoshComplaint.findMany.mockResolvedValue([{ ...storedRow, investigations: [] }]);
      prismaMock.hrmTrainingProgram.count.mockResolvedValue(2);
      prismaMock.hrmPoshCommitteeMember.count.mockResolvedValue(4);

      const docket = await service.listComplaints({ id: 'ic-user-1', role: 'HR_ADMIN' });
      expect(docket.accessLevel).toBe('IC_COMMITTEE');
      expect(docket.data[0].description).toBe('Confidential workplace harassment incident details.');

      const report = await service.getAnnualReport(2026, { id: 'ic-user-1', role: 'COMPLIANCE_OFFICER' });
      expect(report.complaintsReceived).toBe(1);
      expect(report.workshopsConducted).toBe(2);
      expect(report.activeCommitteeMembers).toBe(4);
    });
  });

  describe('HrmExitFnfService (Notice Shortfall, EL Encashment, Gratuity, Loans -> Final F&F Settlement)', () => {
    let service: HrmExitFnfService;
    let prismaMock: any;
    let auditMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
        hrmExitRecord: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
        hrmFnfSettlement: { upsert: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
        hrmEmployeeLoanAdvance: { updateMany: vi.fn() },
        hrmBonusRecord: { updateMany: vi.fn() },
        $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
      };
      auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
      service = new HrmExitFnfService(prismaMock, auditMock);
    });

    it('computes complete F&F settlement and marks employee RESIGNED with loans closed upon PAID close-out', async () => {
      prismaMock.hrmExitRecord.findUnique.mockResolvedValue({
        id: 'exit-1',
        employeeId: 'emp-5yr',
        resignationDate: new Date('2026-11-01'),
        requestedLastDay: new Date('2026-11-15'),
        approvedLastDay: new Date('2026-11-15'), // 15 worked days in Nov (30 days)
        noticePeriodDays: 30,
        noticeShortfallDays: 15,
        exitType: 'RESIGNATION',
        workspaceId: 'ws-1',
        employee: {
          id: 'emp-5yr',
          employeeNumber: 'EMP-0050',
          joiningDate: new Date('2020-01-01'), // > 6 years service
          employmentCategory: 'PERMANENT',
          gratuityEligible: true,
          pfApplicable: true,
          ptApplicable: true,
          salary: 720000,
          salaryStructures: [{ grossSalary: 60000, basicPay: 30000, daPay: 0 }],
          leaveBalances: [
            { year: 2026, balance: 13, leaveType: { code: 'EL', encashmentAllowed: true } },
          ],
          loansAdvances: [{ id: 'loan-1', remainingBalance: 10000 }],
          bonusRecords: [{ id: 'bon-1', calculatedAmount: 7000 }],
        },
      });

      prismaMock.hrmFnfSettlement.upsert.mockImplementation(async ({ create }: any) => ({
        id: 'fnf-1',
        ...create,
      }));

      const fnf = await service.computeFnfSettlement(
        'exit-1',
        { reimbursementsPayable: 2000 },
        { id: 'payroll-1', role: 'PAYROLL_ADMIN' },
      );

      // Pending Salary: (60000/30)*15 = 30000
      expect(fnf.pendingSalary).toBe(30000);
      // Leave Encashment: (30000/26)*13 = 15000
      expect(fnf.leaveEncashmentDays).toBe(13);
      expect(fnf.leaveEncashmentAmount).toBe(15000);
      // Gratuity (2020-01-01 -> 2026-11-15 = 6.87 yrs -> 7 yrs): (30000 * 15 * 7) / 26 = 121154
      expect(fnf.gratuityPayable).toBe(121154);
      expect(fnf.bonusPayable).toBe(7000);
      expect(fnf.reimbursementsPayable).toBe(2000);
      expect(fnf.grossPayable).toBe(175154);

      // Deductions:
      // Notice shortfall: (30000/30)*15 = 15000
      // Loan: 10000
      // Statutory (EPF 15000*0.12=1800 + PT 200 = 2000)
      expect(fnf.noticeShortfallRecovery).toBe(15000);
      expect(fnf.loanAdvanceRecovery).toBe(10000);
      expect(fnf.statutoryDeductions).toBe(2000);
      expect(fnf.totalDeductions).toBe(27000);
      expect(fnf.netSettlementAmount).toBe(148154);

      // Now finalize F&F as PAID
      prismaMock.hrmFnfSettlement.findUnique.mockResolvedValue({
        ...fnf,
        exitRecord: { approvedLastDay: new Date('2026-11-15'), exitType: 'RESIGNATION' },
        employee: { id: 'emp-5yr' },
      });
      prismaMock.hrmFnfSettlement.update.mockResolvedValue({
        ...fnf,
        status: 'PAID',
        paymentReference: 'NEFT-998877',
      });

      const paid = await service.finalizeFnf(
        'fnf-1',
        { status: 'PAID', paymentReference: 'NEFT-998877' },
        { id: 'payroll-1', role: 'PAYROLL_ADMIN' },
      );

      expect(paid.status).toBe('PAID');
      expect(prismaMock.hrmEmployeeLoanAdvance.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['loan-1'] } },
        data: { remainingBalance: 0, status: 'COMPLETED' },
      });
      expect(prismaMock.hrmBonusRecord.updateMany).toHaveBeenCalled();
      expect(prismaMock.hrmExitRecord.update).toHaveBeenCalledWith({
        where: { id: 'exit-1' },
        data: { status: 'COMPLETED' },
      });
      expect(prismaMock.hrmEmployee.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'emp-5yr' },
          data: expect.objectContaining({ status: 'RESIGNED', employmentStatusDetail: 'RESIGNED' }),
        }),
      );
    });
  });
});
