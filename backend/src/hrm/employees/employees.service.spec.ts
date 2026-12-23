import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { HrmEmployeesService } from './employees.service';

describe('HrmEmployeesService (Indian Lifecycle, DPDP Encryption & RBAC)', () => {
  let service: HrmEmployeesService;
  let prismaMock: any;
  let auditMock: any;

  beforeEach(() => {
    prismaMock = {
      hrmEmployee: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      hrmDepartment: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
      hrmDesignation: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
      hrmBranch: { findFirst: vi.fn() },
      hrmLocation: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
      hrmEmployeeHistory: { create: vi.fn() },
      hrmEmployeeNominee: { create: vi.fn(), findMany: vi.fn(), delete: vi.fn() },
      $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
    };
    auditMock = { logAction: vi.fn().mockResolvedValue(undefined) };
    service = new HrmEmployeesService(prismaMock, auditMock);
  });

  it('encrypts PAN, Aadhaar & Bank Account, masks values, and strips ciphertext from response', async () => {
    prismaMock.hrmEmployee.findFirst.mockResolvedValue(null);
    prismaMock.hrmEmployee.count.mockResolvedValue(1);

    let capturedCreateData: any;
    prismaMock.hrmEmployee.create.mockImplementation(async ({ data }: any) => {
      capturedCreateData = data;
      return {
        id: 'emp-tn-1',
        ...data,
        department: { name: 'Engineering' },
        designation: { title: 'Senior Developer' },
        branch: { name: 'Chennai HQ', state: 'Tamil Nadu' },
      };
    });

    const res = await service.create(
      {
        firstName: 'Aravind',
        lastName: 'Subramanian',
        email: 'aravind@company.in',
        pan: 'ABCDE1234F',
        aadhaar: '234567890123',
        bankAccountNumber: '12345678901234',
        ifscCode: 'HDFC0001234',
        uanNumber: '100900123456',
      },
      { id: 'hr-1', role: { name: 'HR_ADMIN' } },
    );

    // Database payload stores ciphertext & blind hash
    expect(capturedCreateData.panEncrypted).toBeTruthy();
    expect(capturedCreateData.panEncrypted).not.toContain('ABCDE1234F');
    expect(capturedCreateData.panHash).toHaveLength(64);
    expect(capturedCreateData.aadhaarEncrypted).toBeTruthy();
    expect(capturedCreateData.aadhaarEncrypted).not.toContain('234567890123');

    // Returned API payload exposes only masked strings, NEVER ciphertext/hashes
    expect(res.panMasked).toBe('ABCDE****F');
    expect(res.aadhaarMasked).toBe('XXXX-XXXX-0123');
    expect(res.bankAccountMasked).toBe('XXXXXXXXXX1234');
    expect((res as any).panEncrypted).toBeUndefined();
    expect((res as any).aadhaarEncrypted).toBeUndefined();
    expect((res as any).panHash).toBeUndefined();
    expect(auditMock.logAction).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed Indian PAN and Aadhaar numbers', async () => {
    await expect(
      service.create({
        firstName: 'Test',
        lastName: 'User',
        email: 't@in.com',
        pan: 'BADPAN',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create({
        firstName: 'Test',
        lastName: 'User',
        email: 't@in.com',
        aadhaar: '111122223333', // cannot start with 1
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces duplicate PAN check during employee creation', async () => {
    prismaMock.hrmEmployee.findFirst.mockImplementation(async (args: any) => {
      if (args?.where?.panHash) return { id: 'existing-emp' };
      return null;
    });

    await expect(
      service.create({
        firstName: 'Dup',
        lastName: 'Pan',
        email: 'dup@company.in',
        pan: 'ABCDE1234F',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('audits and decrypts statutory info ONLY on explicit unmasked call', async () => {
    let savedData: any;
    prismaMock.hrmEmployee.findFirst.mockResolvedValue(null);
    prismaMock.hrmEmployee.count.mockResolvedValue(1);
    prismaMock.hrmEmployee.create.mockImplementation(async ({ data }: any) => {
      savedData = { id: 'emp-9', ...data };
      return savedData;
    });

    await service.create({
      firstName: 'Priya',
      lastName: 'Natarajan',
      email: 'priya@company.in',
      pan: 'BCPTN4567K',
      aadhaar: '987654321012',
      bankAccountNumber: '998877665544',
      ifscCode: 'SBIN0004321',
    });

    prismaMock.hrmEmployee.findFirst.mockResolvedValue(savedData);
    const unmasked = await service.getUnmaskedStatutoryInfo('emp-9', {
      id: 'payroll-admin-1',
      email: 'payroll@company.in',
    });

    expect(unmasked.pan).toBe('BCPTN4567K');
    expect(unmasked.aadhaar).toBe('987654321012');
    expect(unmasked.bankAccountNumber).toBe('998877665544');
    expect(auditMock.logAction).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: 'HRM_STATUTORY_PII_UNMASK',
        entityId: 'emp-9',
      }),
    );
  });

  it('blocks self-service EMPLOYEE role from viewing another colleague profile', async () => {
    prismaMock.hrmEmployee.findFirst.mockResolvedValue({
      id: 'emp-other',
      userId: 'user-other',
      email: 'other@company.in',
      employeeNumber: 'EMP-0002',
    });

    await expect(
      service.findOne('emp-other', {
        id: 'user-self',
        email: 'self@company.in',
        role: { name: 'EMPLOYEE' },
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('records HrmEmployeeHistory when confirming probation and transferring branches', async () => {
    prismaMock.hrmEmployee.findFirst.mockResolvedValue({
      id: 'emp-5',
      employeeNumber: 'EMP-0005',
      employmentStatusDetail: 'PROBATION',
      branch: { name: 'Chennai HQ' },
      department: { name: 'Engineering' },
      workspaceId: 'ws-1',
    });
    prismaMock.hrmEmployee.update.mockResolvedValue({
      id: 'emp-5',
      employeeNumber: 'EMP-0005',
      firstName: 'Karthik',
      lastName: 'Raja',
      employmentStatusDetail: 'CONFIRMED',
      branch: { name: 'Bengaluru Tech Park', state: 'Karnataka' },
      department: { name: 'Platform' },
    });

    const confirmed = await service.confirmProbation(
      'emp-5',
      { remarks: 'Probation cleared' },
      { id: 'hr-1' },
    );
    expect(confirmed.employmentStatusDetail).toBe('CONFIRMED');
    expect(prismaMock.hrmEmployeeHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ eventType: 'CONFIRMED', newValue: 'CONFIRMED' }),
      }),
    );

    await service.transferEmployee(
      'emp-5',
      { branchId: 'br-blr', departmentId: 'dept-plat', reason: 'Project relocation' },
      { id: 'hr-1' },
    );
    expect(prismaMock.hrmEmployeeHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ eventType: 'TRANSFER' }),
      }),
    );
  });
});
