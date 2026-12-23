import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HrmDashboardService } from '../dashboard/dashboard.service';
import { HrmComplianceRegisterService } from '../compliance/compliance-register.service';
import { HrmReportsService } from './reports.service';
import { HrmNotificationsService } from '../notifications/hrm-notifications.service';

describe('Phase 7 Dashboard, Unified Compliance Register, Reports & Notifications', () => {
  describe('HrmDashboardService (Live Database Executive Overview)', () => {
    let service: HrmDashboardService;
    let prismaMock: any;

    beforeEach(() => {
      const today = new Date();
      const dobTomorrow = new Date(1994, today.getMonth(), today.getDate() + 1);
      const join2YrAgoToday = new Date(today.getFullYear() - 2, today.getMonth(), today.getDate());
      const contractIn15d = new Date(today);
      contractIn15d.setDate(contractIn15d.getDate() + 15);

      prismaMock = {
        hrmEmployee: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'e1',
              employeeNumber: 'EMP-001',
              firstName: 'Ananya',
              lastName: 'Iyer',
              status: 'ACTIVE',
              employmentStatusDetail: 'CONFIRMED',
              employmentCategory: 'PERMANENT',
              dateOfBirth: dobTomorrow,
              joiningDate: join2YrAgoToday,
              contractEndDate: null,
              department: { id: 'd-eng', name: 'Engineering' },
              branch: { id: 'b-tn', name: 'Chennai HQ', state: 'Tamil Nadu' },
            },
            {
              id: 'e2',
              employeeNumber: 'EMP-002',
              firstName: 'Karthik',
              lastName: 'Nair',
              status: 'ACTIVE',
              employmentStatusDetail: 'PROBATION',
              employmentCategory: 'FIXED_TERM',
              dateOfBirth: null,
              joiningDate: new Date(),
              contractEndDate: contractIn15d,
              department: { id: 'd-hr', name: 'Human Resources' },
              branch: { id: 'b-ka', name: 'Bengaluru Tech Park', state: 'Karnataka' },
            },
            {
              id: 'e3',
              employeeNumber: 'EMP-003',
              firstName: 'Meera',
              lastName: 'Joshi',
              status: 'RESIGNED',
              employmentStatusDetail: 'RESIGNED',
              employmentCategory: 'PERMANENT',
              dateOfBirth: null,
              joiningDate: new Date('2023-01-10'),
              contractEndDate: null,
              department: { id: 'd-eng', name: 'Engineering' },
              branch: { id: 'b-tn', name: 'Chennai HQ', state: 'Tamil Nadu' },
            },
          ]),
          count: vi.fn().mockResolvedValue(3),
        },
        hrmAttendance: {
          findMany: vi.fn().mockResolvedValue([
            { status: 'PRESENT', lateMinutes: 0 },
            { status: 'LATE', lateMinutes: 18 },
          ]),
          count: vi.fn().mockResolvedValue(2),
        },
        hrmLeaveRequest: { count: vi.fn().mockResolvedValue(1) },
        hrmPayrollRun: {
          findFirst: vi.fn().mockResolvedValue({
            month: 'December 2026',
            status: 'LOCKED',
            totalGross: 180000,
            totalNet: 158000,
            totalCtc: 198000,
            totalEmployeePf: 7200,
            totalEmployerPf: 2200,
            totalEps: 5000,
            totalEmployeeEsi: 150,
            totalEmployerEsi: 650,
            totalPt: 400,
            totalTds: 5000,
          }),
          count: vi.fn().mockResolvedValue(1),
        },
        hrmStatutoryChallan: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'ch-1', statutoryCategory: 'EPF', state: 'ALL', totalAmountPayable: 14400, dueDate: new Date(), paymentStatus: 'PENDING' },
          ]),
        },
        hrmAttendanceRegularization: { count: vi.fn().mockResolvedValue(2) },
        hrmOvertimeRecord: { count: vi.fn().mockResolvedValue(1) },
        hrmExpense: { count: vi.fn().mockResolvedValue(1) },
        hrmExitRecord: { count: vi.fn().mockResolvedValue(1) },
        hrmEmployeeDocument: { count: vi.fn().mockResolvedValue(3) },
        hrmHoliday: { findMany: vi.fn().mockResolvedValue([]) },
        hrmJobPosting: { count: vi.fn().mockResolvedValue(2) },
        hrmComplianceRecord: { findMany: vi.fn().mockResolvedValue([]) },
        hrmMinimumWageCheck: { count: vi.fn().mockResolvedValue(1) },
      };

      service = new HrmDashboardService(prismaMock);
    });

    it('computes real headcount, probation, exits, attendance, payroll & compliance alerts for HR_ADMIN while hiding payroll for EMPLOYEE', async () => {
      const hrView = await service.getOverview({ id: 'u1', role: 'HR_ADMIN' });
      expect(hrView.metrics.totalEmployees).toBe(3);
      expect(hrView.metrics.activeEmployees).toBe(2);
      expect(hrView.metrics.employeesOnProbation).toBe(1);
      expect(hrView.metrics.employeesResigned).toBe(1);
      expect(hrView.metrics.expiringContracts).toBe(1);
      expect(hrView.metrics.lateArrivals).toBe(1);
      expect(hrView.headcountByDepartment).toHaveLength(2);
      expect(hrView.headcountByBranch).toHaveLength(2);
      expect(hrView.upcomingBirthdays).toHaveLength(1);
      expect(hrView.workAnniversaries).toHaveLength(1);
      expect(hrView.payrollSummary?.totalSalaryExpenditure).toBe(180000);
      expect(hrView.payrollSummary?.employerPfContribution).toBe(7200);
      expect(hrView.complianceAlerts.some((a) => a.category === 'MINIMUM_WAGE')).toBe(true);
      expect(hrView.complianceAlerts.some((a) => a.category === 'CONTRACT_EXPIRY')).toBe(true);

      const empView = await service.getOverview({ id: 'u2', role: 'EMPLOYEE' });
      expect(empView.payrollSummary).toBeNull();
    });
  });

  describe('HrmComplianceRegisterService (Branch & Headcount Applicability)', () => {
    let service: HrmComplianceRegisterService;
    let prismaMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmBranch: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'br-tn',
              name: 'Chennai IT Office',
              state: 'Tamil Nadu',
              establishmentType: 'IT_ITES',
              epfEstablishmentCode: 'TN/MAS/12345',
              esicEmployerCode: '51000123',
            },
            {
              id: 'br-dl',
              name: 'Delhi Sales Office',
              state: 'Delhi', // Zero PT state
              establishmentType: 'SHOPS_AND_ESTABLISHMENT',
              epfEstablishmentCode: null,
              esicEmployerCode: null,
            },
          ]),
        },
        hrmEmployee: {
          findMany: vi.fn().mockResolvedValue(
            Array.from({ length: 22 }, (_, i) => ({
              id: `emp-${i}`,
              branchId: i < 15 ? 'br-tn' : 'br-dl',
              employmentCategory: 'PERMANENT',
              esiApplicable: i < 5,
              pfApplicable: true,
            })),
          ),
        },
        hrmStatutoryChallan: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'ch-epf', statutoryCategory: 'EPF', state: 'ALL', totalAmountPayable: 35000, paymentStatus: 'PAID', trrnOrChallanNumber: 'TRRN-2026-99' },
          ]),
        },
        hrmComplianceRecord: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn(async ({ data }: any) => ({ id: `cr-${data.complianceCode}`, ...data })),
          update: vi.fn(),
        },
      };
      service = new HrmComplianceRegisterService(prismaMock, { logAction: vi.fn() } as any);
    });

    it('creates only applicable compliance obligations (skips Factory/CLRA & Delhi PT, links EPF Challan)', async () => {
      const res = await service.syncComplianceRegister({ month: 9, year: 2026 }, { email: 'admin@in.com' });
      const codes = res.data.map((d: any) => d.complianceCode);

      expect(codes.some((c: string) => c.startsWith('EPF-2026-09'))).toBe(true);
      expect(codes.some((c: string) => c.startsWith('ESI-2026-09'))).toBe(true);
      expect(codes.some((c: string) => c.startsWith('POSH-ANN-2026'))).toBe(true); // >= 10 staff
      expect(codes.some((c: string) => c.startsWith('PT-TAM'))).toBe(true); // Tamil Nadu Sep H1 PT
      expect(codes.some((c: string) => c.startsWith('PT-DEL'))).toBe(false); // Delhi has no PT
      expect(codes.some((c: string) => c.startsWith('FACT-'))).toBe(false); // No FACTORY branch
      expect(codes.some((c: string) => c.startsWith('CLRA-'))).toBe(false); // No CONTRACT staff

      const epfRecord = res.data.find((d: any) => d.complianceCode === 'EPF-2026-09');
      expect(epfRecord.paymentStatus).toBe('PAID');
      expect(epfRecord.challanNumber).toBe('TRRN-2026-99');
    });
  });

  describe('HrmReportsService (Masked PII & CSV/Excel/HTML Exports)', () => {
    let service: HrmReportsService;
    let prismaMock: any;

    beforeEach(() => {
      prismaMock = {
        hrmEmployee: {
          findMany: vi.fn().mockResolvedValue([
            {
              employeeNumber: 'EMP-101',
              firstName: 'Arjun',
              lastName: 'Rao',
              department: { name: 'Engineering' },
              designation: { title: 'Staff Engineer' },
              branch: { name: 'Chennai HQ', state: 'Tamil Nadu' },
              employmentCategory: 'PERMANENT',
              joiningDate: new Date('2022-04-01'),
              status: 'ACTIVE',
              panMasked: 'ABCDE****F',
              uanNumber: '100999888777',
              salary: 1800000,
              panEncrypted: 'v1:SECRET_RAW_PAN_SHOULD_NOT_EXPORT',
              aadhaarEncrypted: 'v1:SECRET_RAW_AADHAAR',
            },
          ]),
        },
      };
      service = new HrmReportsService(prismaMock, { logAction: vi.fn() } as any);
    });

    it('exports Employee Master CSV & Excel XML with masked PII only and includes non-filing statutory disclaimer', async () => {
      const csvFile = await service.exportReportFile({ type: 'employee_master', month: 12, year: 2026 }, 'csv', { id: 'hr-1' });
      expect(csvFile.contentType).toContain('text/csv');
      expect(csvFile.content).toContain('ABCDE****F');
      expect(csvFile.content).not.toContain('SECRET_RAW_PAN');
      expect(csvFile.content).toContain('Does NOT constitute a completed government filing');

      const xlsFile = await service.exportReportFile({ type: 'employee_master', month: 12, year: 2026 }, 'excel', { id: 'hr-1' });
      expect(xlsFile.contentType).toContain('application/vnd.ms-excel');
      expect(xlsFile.content).toContain('<Workbook');
      expect(xlsFile.content).toContain('Arjun Rao');
    });
  });

  describe('HrmNotificationsService (Alert Scanner & 24h Deduplication)', () => {
    let service: HrmNotificationsService;
    let prismaMock: any;
    let emailMock: any;

    beforeEach(() => {
      const today = new Date();
      const contractIn10d = new Date(today);
      contractIn10d.setDate(contractIn10d.getDate() + 10);

      prismaMock = {
        hrmPayrollRun: { findMany: vi.fn().mockResolvedValue([{ id: 'pr-1', month: 'Dec 2026', status: 'LOCKED', totalNet: 250000 }]) },
        hrmComplianceRecord: { findMany: vi.fn().mockResolvedValue([]) },
        hrmStatutoryChallan: { findMany: vi.fn().mockResolvedValue([]) },
        hrmEmployee: {
          findMany: vi
            .fn()
            .mockResolvedValueOnce([{ id: 'e-c', employeeNumber: 'EMP-90', firstName: 'Sita', lastName: 'Menon', contractEndDate: contractIn10d }])
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([]),
        },
        hrmEmployeeDocument: { findMany: vi.fn().mockResolvedValue([]) },
        hrmLeaveRequest: { count: vi.fn().mockResolvedValue(2) },
        hrmAttendance: { count: vi.fn().mockResolvedValue(1) },
        hrmMinimumWageCheck: { count: vi.fn().mockResolvedValue(1) },
        user: {
          findMany: vi.fn().mockResolvedValue([{ id: 'admin-1', email: 'hr@company.in', firstName: 'HR' }]),
        },
        notification: {
          findMany: vi.fn().mockResolvedValue([{ title: 'Payroll Salary Payout Due: Dec 2026' }]),
          create: vi.fn().mockResolvedValue({ id: 'n-1' }),
        },
      };
      emailMock = { sendSystemNotificationEmail: vi.fn().mockResolvedValue(undefined) };
      service = new HrmNotificationsService(prismaMock, emailMock, { logAction: vi.fn() } as any);
    });

    it('detects payroll, min-wage, contract expiry, leave & attendance alerts, deduplicates 24h repeats, and emails warnings', async () => {
      const res = await service.scanAndDispatch(true, { id: 'admin-1' });
      expect(res.evaluated).toBeGreaterThanOrEqual(5);
      // Payroll Salary Payout Due: Dec 2026 was already present -> 1 fewer created than evaluated
      expect(res.dispatchedInApp).toBe(res.evaluated - 1);
      expect(prismaMock.notification.create).toHaveBeenCalledTimes(res.dispatchedInApp);
      expect(emailMock.sendSystemNotificationEmail).toHaveBeenCalled();
    });
  });
});
