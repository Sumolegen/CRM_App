import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';
import {
  decryptSensitive,
  encryptSensitive,
  hashSensitiveIdentifier,
  isValidAadhaar,
  isValidIfsc,
  isValidPan,
  isValidUan,
  maskAadhaar,
  maskBankAccount,
  maskPan,
} from '../common/encryption.util';
import {
  hasHrmPermission,
  isManagerScopedRole,
  isSelfServiceOnlyRole,
} from '../common/hrm-rbac';
import {
  ConfirmEmployeeDto,
  CreateEmployeeDto,
  CreateNomineeDto,
  PromoteEmployeeDto,
  TransferEmployeeDto,
  UpdateEmployeeDto,
} from './dto/employee.dto';

@Injectable()
export class HrmEmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  private sanitizeEmployeeResponse(emp: any, includePiiMasks = true) {
    if (!emp) return emp;
    // Explicitly strip ciphertext columns from API responses
    const {
      panEncrypted: _p,
      aadhaarEncrypted: _a,
      bankAccountEncrypted: _b,
      panHash: _ph,
      aadhaarHash: _ah,
      ...safe
    } = emp;

    return {
      ...safe,
      department: emp.department?.name || emp.department || null,
      designation: emp.designation?.title || emp.designation || null,
      location: emp.location?.name || emp.location || null,
      branchName: emp.branch?.name || null,
      branchState: emp.branch?.state || emp.location?.state || null,
      costCenterName: emp.costCenter?.name || null,
      jobRoleTitle: emp.jobRole?.title || null,
      jobGrade:
        emp.jobGrade?.gradeLevel ||
        emp.jobGrade?.gradeName ||
        emp.jobGrade ||
        null,
      employmentType: emp.employmentType?.name || emp.employmentType || null,
      reportingManagerName: emp.reportingManager
        ? `${emp.reportingManager.firstName} ${emp.reportingManager.lastName}`.trim()
        : null,
      panMasked: includePiiMasks ? emp.panMasked || null : null,
      aadhaarMasked: includePiiMasks ? emp.aadhaarMasked || null : null,
      bankAccountMasked: includePiiMasks ? emp.bankAccountMasked || null : null,
    };
  }

  async findAll(query?: any, currentUser?: any) {
    const where: any = { isDeleted: false };

    if (query?.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query?.branchId) {
      where.branchId = query.branchId;
    }
    if (query?.employmentCategory) {
      where.employmentCategory = query.employmentCategory;
    }

    if (currentUser?.activeWorkspaceId) {
      where.OR = [
        { workspaceId: null },
        { workspaceId: currentUser.activeWorkspaceId },
      ];
    }

    // Role-based scope isolation (Module 25)
    if (currentUser && isSelfServiceOnlyRole(currentUser)) {
      where.AND = [
        {
          OR: [
            { userId: currentUser.id },
            { email: currentUser.email },
          ],
        },
      ];
    } else if (currentUser && isManagerScopedRole(currentUser)) {
      const selfEmp = await this.prisma.hrmEmployee.findFirst({
        where: {
          OR: [{ userId: currentUser.id }, { email: currentUser.email }],
          isDeleted: false,
        },
      });
      if (selfEmp) {
        where.AND = [
          {
            OR: [
              { id: selfEmp.id },
              { reportingManagerId: selfEmp.id },
              ...(selfEmp.departmentId ? [{ departmentId: selfEmp.departmentId }] : []),
            ],
          },
        ];
      }
    }

    const dbItems = await this.prisma.hrmEmployee.findMany({
      where,
      include: {
        department: true,
        designation: true,
        location: true,
        branch: true,
        costCenter: true,
        jobRole: true,
        jobGrade: true,
        employmentType: true,
        reportingManager: {
          select: { id: true, firstName: true, lastName: true, employeeNumber: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const showMaskedPii =
      !currentUser ||
      hasHrmPermission(currentUser, 'hrm.statutory_pii:read') ||
      isSelfServiceOnlyRole(currentUser);

    let result = dbItems.map((emp) =>
      this.sanitizeEmployeeResponse(emp, showMaskedPii),
    );

    if (query?.search) {
      const q = String(query.search).toLowerCase();
      result = result.filter(
        (item) =>
          item.firstName?.toLowerCase().includes(q) ||
          item.lastName?.toLowerCase().includes(q) ||
          item.email?.toLowerCase().includes(q) ||
          item.employeeNumber?.toLowerCase().includes(q) ||
          item.department?.toLowerCase().includes(q) ||
          item.designation?.toLowerCase().includes(q) ||
          item.branchName?.toLowerCase().includes(q) ||
          item.uanNumber?.toLowerCase().includes(q),
      );
    }

    if (query?.department) {
      result = result.filter(
        (item) =>
          item.department === query.department ||
          item.departmentId === query.department,
      );
    }

    return { data: result, meta: { total: result.length } };
  }

  async findOne(id: string, currentUser?: any) {
    const item = await this.prisma.hrmEmployee.findFirst({
      where: {
        OR: [{ id }, { employeeNumber: id }, { email: id }],
        isDeleted: false,
      },
      include: {
        department: true,
        designation: true,
        location: true,
        branch: true,
        costCenter: true,
        jobRole: true,
        jobGrade: true,
        employmentType: true,
        reportingManager: {
          select: { id: true, firstName: true, lastName: true, employeeNumber: true },
        },
        nominees: true,
        documents: { where: { isDeleted: false }, orderBy: { createdAt: 'desc' } },
        historyLogs: { orderBy: { effectiveDate: 'desc' }, take: 30 },
        skills: { where: { isDeleted: false } },
        education: { where: { isDeleted: false } },
        experience: { where: { isDeleted: false } },
        certifications: { where: { isDeleted: false } },
      },
    });

    if (!item) {
      throw new NotFoundException(`Employee with ID ${id} not found`);
    }

    // Ownership check for self-service users
    if (
      currentUser &&
      isSelfServiceOnlyRole(currentUser) &&
      item.userId !== currentUser.id &&
      item.email !== currentUser.email
    ) {
      throw new ForbiddenException(
        'Employees are authorized to access only their own employee profile',
      );
    }

    const canSeePii =
      !currentUser ||
      hasHrmPermission(currentUser, 'hrm.statutory_pii:read') ||
      item.userId === currentUser.id ||
      item.email === currentUser.email;

    return this.sanitizeEmployeeResponse(item, canSeePii);
  }

  async getUnmaskedStatutoryInfo(id: string, currentUser: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { OR: [{ id }, { employeeNumber: id }], isDeleted: false },
    });
    if (!emp) throw new NotFoundException(`Employee ${id} not found`);

    await this.auditHelper.logAction({
      action: 'READ',
      entityType: 'HRM_STATUTORY_PII_UNMASK',
      entityId: emp.id,
      entityName: emp.employeeNumber,
      user: currentUser,
      details: { reason: 'Authorized statutory PII access' },
    });

    return {
      employeeId: emp.id,
      employeeNumber: emp.employeeNumber,
      pan: decryptSensitive(emp.panEncrypted),
      aadhaar: decryptSensitive(emp.aadhaarEncrypted),
      bankAccountNumber: decryptSensitive(emp.bankAccountEncrypted),
      ifscCode: emp.ifscCode,
      uanNumber: emp.uanNumber,
      pfMemberId: emp.pfMemberId,
      esiIpNumber: emp.esiIpNumber,
    };
  }

  private async resolveDepartmentId(
    departmentId?: string,
    departmentName?: string,
  ): Promise<string | null> {
    if (departmentId) {
      const existing = await this.prisma.hrmDepartment.findUnique({
        where: { id: departmentId },
      });
      if (existing) return existing.id;
    }
    const cleanName = String(departmentName || '').trim();
    if (!cleanName) return null;

    let dept = await this.prisma.hrmDepartment.findFirst({
      where: {
        OR: [
          { name: { equals: cleanName, mode: 'insensitive' } },
          { code: { equals: cleanName, mode: 'insensitive' } },
        ],
        isDeleted: false,
      },
    });
    if (!dept) {
      dept = await this.prisma.hrmDepartment.create({
        data: {
          name: cleanName,
          code:
            cleanName
              .replace(/[^a-zA-Z0-9]/g, '')
              .substring(0, 6)
              .toUpperCase() || 'DEPT',
          status: 'ACTIVE',
        },
      });
    }
    return dept.id;
  }

  private async resolveDesignationId(
    designationId?: string,
    designationTitle?: string,
    departmentId?: string | null,
  ): Promise<string | null> {
    if (designationId) {
      const existing = await this.prisma.hrmDesignation.findUnique({
        where: { id: designationId },
      });
      if (existing) return existing.id;
    }
    const cleanTitle = String(designationTitle || '').trim();
    if (!cleanTitle) return null;

    let des = await this.prisma.hrmDesignation.findFirst({
      where: {
        OR: [
          { title: { equals: cleanTitle, mode: 'insensitive' } },
          { code: { equals: cleanTitle, mode: 'insensitive' } },
        ],
        isDeleted: false,
      },
    });
    if (!des) {
      des = await this.prisma.hrmDesignation.create({
        data: {
          title: cleanTitle,
          code:
            cleanTitle
              .replace(/[^a-zA-Z0-9]/g, '')
              .substring(0, 6)
              .toUpperCase() || 'ROLE',
          departmentId: departmentId ?? null,
          status: 'ACTIVE',
        },
      });
    }
    return des.id;
  }

  private validateAndPreparePii(data: any, existingId?: string) {
    const out: any = {};

    if (data.pan !== undefined && data.pan !== '') {
      const cleanPan = String(data.pan).trim().toUpperCase();
      if (!isValidPan(cleanPan)) {
        throw new BadRequestException('Invalid Indian PAN format (expected AAAAA9999A)');
      }
      out.panEncrypted = encryptSensitive(cleanPan);
      out.panMasked = maskPan(cleanPan);
      out.panHash = hashSensitiveIdentifier(cleanPan);
    }

    if (data.aadhaar !== undefined && data.aadhaar !== '') {
      const cleanAadhaar = String(data.aadhaar).replace(/[\s-]/g, '');
      if (!isValidAadhaar(cleanAadhaar)) {
        throw new BadRequestException('Invalid Indian Aadhaar number (expected 12 digits starting 2-9)');
      }
      out.aadhaarEncrypted = encryptSensitive(cleanAadhaar);
      out.aadhaarMasked = maskAadhaar(cleanAadhaar);
      out.aadhaarHash = hashSensitiveIdentifier(cleanAadhaar);
    }

    if (data.bankAccountNumber !== undefined && data.bankAccountNumber !== '') {
      const cleanAcct = String(data.bankAccountNumber).replace(/\s/g, '');
      out.bankAccountEncrypted = encryptSensitive(cleanAcct);
      out.bankAccountMasked = maskBankAccount(cleanAcct);
    }

    if (data.ifscCode !== undefined && data.ifscCode !== '') {
      const cleanIfsc = String(data.ifscCode).trim().toUpperCase();
      if (!isValidIfsc(cleanIfsc)) {
        throw new BadRequestException('Invalid Indian IFSC code (expected e.g. HDFC0001234)');
      }
      out.ifscCode = cleanIfsc;
    }

    if (data.uanNumber !== undefined && data.uanNumber !== '') {
      const cleanUan = String(data.uanNumber).replace(/\s/g, '');
      if (!isValidUan(cleanUan)) {
        throw new BadRequestException('Invalid EPFO UAN (expected 12 numeric digits)');
      }
      out.uanNumber = cleanUan;
    }

    void existingId;
    return out;
  }

  async create(data: CreateEmployeeDto | any, currentUser?: any) {
    const firstName = String(data.firstName || '').trim();
    const lastName = String(data.lastName || '').trim();
    if (!firstName || !data.email) {
      throw new BadRequestException('firstName and email are required');
    }

    const email = String(data.email).trim().toLowerCase();
    const employeeNumber =
      data.employeeNumber?.trim() ||
      `EMP-${Math.floor(1000 + Math.random() * 9000)}`;

    const dupEmpNo = await this.prisma.hrmEmployee.findUnique({
      where: { employeeNumber },
    });
    if (dupEmpNo) {
      throw new ConflictException(`Employee number ${employeeNumber} already exists`);
    }

    const piiFields = this.validateAndPreparePii(data);
    if (piiFields.panHash) {
      const dupPan = await this.prisma.hrmEmployee.findFirst({
        where: { panHash: piiFields.panHash, isDeleted: false },
      });
      if (dupPan) throw new ConflictException('PAN is already registered to another active employee');
    }
    if (piiFields.aadhaarHash) {
      const dupAadhaar = await this.prisma.hrmEmployee.findFirst({
        where: { aadhaarHash: piiFields.aadhaarHash, isDeleted: false },
      });
      if (dupAadhaar) throw new ConflictException('Aadhaar is already registered to another active employee');
    }

    const departmentId = await this.resolveDepartmentId(
      data.departmentId,
      data.department,
    );
    const designationId = await this.resolveDesignationId(
      data.designationId,
      data.designation,
      departmentId,
    );

    let locationId: string | null = data.locationId || null;
    if (!locationId && data.location) {
      const loc = await this.prisma.hrmLocation.findFirst({
        where: { OR: [{ name: data.location }, { code: data.location }], isDeleted: false },
      });
      if (loc) locationId = loc.id;
    }

    let branchId: string | null = data.branchId || null;
    if (!branchId) {
      const hq = await this.prisma.hrmBranch.findFirst({
        where: { isDeleted: false },
        orderBy: { isHeadquarters: 'desc' },
      });
      if (hq) branchId = hq.id;
    }

    const joiningDate = data.joiningDate ? new Date(data.joiningDate) : new Date();
    const probationMonths = data.probationMonths !== undefined ? Number(data.probationMonths) : 6;
    const probationEndDate = data.probationEndDate
      ? new Date(data.probationEndDate)
      : probationMonths > 0
        ? new Date(joiningDate.getTime() + probationMonths * 30 * 24 * 60 * 60 * 1000)
        : null;

    const created = await this.prisma.$transaction(async (tx) => {
      const emp = await tx.hrmEmployee.create({
        data: {
          employeeNumber,
          userId: data.userId || null,
          firstName,
          middleName: data.middleName || null,
          lastName: lastName || '-',
          email,
          personalEmail: data.personalEmail || null,
          officialEmail: data.officialEmail || email,
          phone: data.phone ? String(data.phone).trim() : null,
          avatar: data.avatar || null,
          gender: data.gender || null,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          maritalStatus: data.maritalStatus || null,
          bloodGroup: data.bloodGroup || null,
          fatherOrSpouseName: data.fatherOrSpouseName || null,
          nationality: data.nationality || 'Indian',
          emergencyContactName: data.emergencyContactName || null,
          emergencyContactRelation: data.emergencyContactRelation || null,
          emergencyContactPhone: data.emergencyContactPhone || null,
          currentAddress: data.currentAddress ?? {},
          permanentAddress: data.permanentAddress ?? {},
          isPersonWithDisability: Boolean(data.isPersonWithDisability),
          disabilityType: data.disabilityType || null,
          departmentId,
          designationId,
          locationId,
          branchId,
          costCenterId: data.costCenterId || null,
          jobRoleId: data.jobRoleId || null,
          jobGradeId: data.jobGradeId || null,
          employmentTypeId: data.employmentTypeId || null,
          reportingManagerId: data.reportingManagerId || null,
          employmentCategory: data.employmentCategory || 'PERMANENT',
          skillCategory: data.skillCategory || 'SKILLED',
          status: data.status || 'ACTIVE',
          employmentStatusDetail:
            data.employmentStatusDetail ||
            (probationMonths > 0 ? 'PROBATION' : 'CONFIRMED'),
          joiningDate,
          probationMonths,
          probationEndDate,
          confirmationDate: data.confirmationDate ? new Date(data.confirmationDate) : null,
          contractStartDate: data.contractStartDate ? new Date(data.contractStartDate) : null,
          contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : null,
          noticePeriodDays: data.noticePeriodDays !== undefined ? Number(data.noticePeriodDays) : 60,
          salary: data.salary !== undefined && data.salary !== '' ? Number(data.salary) : null,
          currency: data.currency || 'INR',
          pfApplicable: data.pfApplicable !== undefined ? Boolean(data.pfApplicable) : true,
          pfOnActualWages: Boolean(data.pfOnActualWages),
          vpfPercent: data.vpfPercent ? Number(data.vpfPercent) : 0,
          esiApplicable: Boolean(data.esiApplicable),
          ptApplicable: data.ptApplicable !== undefined ? Boolean(data.ptApplicable) : true,
          lwfApplicable: data.lwfApplicable !== undefined ? Boolean(data.lwfApplicable) : true,
          gratuityEligible: data.gratuityEligible !== undefined ? Boolean(data.gratuityEligible) : true,
          otEligible: Boolean(data.otEligible),
          taxRegimePreference: data.taxRegimePreference || 'NEW',
          pfMemberId: data.pfMemberId || null,
          pfJoiningDate: data.pfJoiningDate ? new Date(data.pfJoiningDate) : joiningDate,
          previousPfAccountNo: data.previousPfAccountNo || null,
          esiIpNumber: data.esiIpNumber || null,
          esiDispensary: data.esiDispensary || null,
          bankName: data.bankName || null,
          bankBranch: data.bankBranch || null,
          accountHolderName: data.accountHolderName || `${firstName} ${lastName}`.trim(),
          ...piiFields,
          workspaceId: currentUser?.activeWorkspaceId ?? null,
        },
        include: {
          department: true,
          designation: true,
          location: true,
          branch: true,
          jobGrade: true,
          employmentType: true,
        },
      });

      await tx.hrmEmployeeHistory.create({
        data: {
          employeeId: emp.id,
          eventType: 'JOINED',
          description: `Employee ${emp.firstName} ${emp.lastName} (${emp.employeeNumber}) onboarded`,
          newValue: emp.designation?.title || emp.employmentCategory,
          effectiveDate: joiningDate,
          changedByUserId: currentUser?.id ?? null,
          workspaceId: emp.workspaceId,
        },
      });

      return emp;
    });

    await this.auditHelper.logAction({
      action: 'CREATE',
      entityType: 'HRM_EMPLOYEE',
      entityId: created.id,
      entityName: `${created.employeeNumber} - ${created.firstName} ${created.lastName}`,
      user: currentUser,
    });

    return this.sanitizeEmployeeResponse(created, true);
  }

  async update(id: string, data: UpdateEmployeeDto | any, currentUser?: any) {
    const existing = await this.prisma.hrmEmployee.findFirst({
      where: { OR: [{ id }, { employeeNumber: id }], isDeleted: false },
    });
    if (!existing) throw new NotFoundException(`Employee ${id} not found`);

    const piiFields = this.validateAndPreparePii(data, existing.id);
    if (piiFields.panHash) {
      const dup = await this.prisma.hrmEmployee.findFirst({
        where: { panHash: piiFields.panHash, id: { not: existing.id }, isDeleted: false },
      });
      if (dup) throw new ConflictException('PAN is already registered to another employee');
    }
    if (piiFields.aadhaarHash) {
      const dup = await this.prisma.hrmEmployee.findFirst({
        where: { aadhaarHash: piiFields.aadhaarHash, id: { not: existing.id }, isDeleted: false },
      });
      if (dup) throw new ConflictException('Aadhaar is already registered to another employee');
    }

    const updateData: any = { ...piiFields };
    const scalarFields = [
      'firstName', 'middleName', 'lastName', 'personalEmail', 'officialEmail',
      'phone', 'avatar', 'gender', 'maritalStatus', 'bloodGroup', 'fatherOrSpouseName',
      'nationality', 'emergencyContactName', 'emergencyContactRelation', 'emergencyContactPhone',
      'currentAddress', 'permanentAddress', 'disabilityType', 'branchId', 'locationId',
      'costCenterId', 'jobRoleId', 'jobGradeId', 'employmentTypeId', 'reportingManagerId',
      'employmentCategory', 'skillCategory', 'status', 'employmentStatusDetail', 'currency',
      'taxRegimePreference', 'pfMemberId', 'previousPfAccountNo', 'esiIpNumber', 'esiDispensary',
      'bankName', 'bankBranch', 'accountHolderName', 'exitReason', 'userId',
    ];
    for (const key of scalarFields) {
      if (data[key] !== undefined) updateData[key] = data[key];
    }
    if (data.email !== undefined) updateData.email = String(data.email).trim().toLowerCase();
    if (data.salary !== undefined) {
      updateData.salary = data.salary === '' || data.salary === null ? null : Number(data.salary);
    }
    for (const dateKey of [
      'dateOfBirth', 'joiningDate', 'probationEndDate', 'confirmationDate',
      'contractStartDate', 'contractEndDate', 'resignationDate', 'lastWorkingDate', 'exitDate', 'pfJoiningDate',
    ]) {
      if (data[dateKey] !== undefined) {
        updateData[dateKey] = data[dateKey] ? new Date(data[dateKey]) : null;
      }
    }
    for (const boolKey of [
      'isPersonWithDisability', 'pfApplicable', 'pfOnActualWages', 'esiApplicable',
      'ptApplicable', 'lwfApplicable', 'gratuityEligible', 'otEligible',
    ]) {
      if (data[boolKey] !== undefined) updateData[boolKey] = Boolean(data[boolKey]);
    }
    if (data.probationMonths !== undefined) updateData.probationMonths = Number(data.probationMonths);
    if (data.noticePeriodDays !== undefined) updateData.noticePeriodDays = Number(data.noticePeriodDays);
    if (data.vpfPercent !== undefined) updateData.vpfPercent = Number(data.vpfPercent);

    if (data.departmentId !== undefined || data.department !== undefined) {
      updateData.departmentId = await this.resolveDepartmentId(data.departmentId, data.department);
    }
    if (data.designationId !== undefined || data.designation !== undefined) {
      updateData.designationId = await this.resolveDesignationId(
        data.designationId,
        data.designation,
        updateData.departmentId ?? existing.departmentId,
      );
    }

    const updated = await this.prisma.hrmEmployee.update({
      where: { id: existing.id },
      data: updateData,
      include: {
        department: true,
        designation: true,
        location: true,
        branch: true,
        costCenter: true,
        jobRole: true,
        jobGrade: true,
        employmentType: true,
        reportingManager: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_EMPLOYEE',
      entityId: updated.id,
      entityName: `${updated.employeeNumber} - ${updated.firstName} ${updated.lastName}`,
      user: currentUser,
    });

    return this.sanitizeEmployeeResponse(updated, true);
  }

  // Lifecycle Actions
  async confirmProbation(id: string, dto: ConfirmEmployeeDto, currentUser?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({ where: { id, isDeleted: false } });
    if (!emp) throw new NotFoundException(`Employee ${id} not found`);

    const confirmationDate = dto.confirmationDate ? new Date(dto.confirmationDate) : new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.hrmEmployee.update({
        where: { id: emp.id },
        data: { confirmationDate, employmentStatusDetail: 'CONFIRMED', status: 'ACTIVE' },
        include: { department: true, designation: true, branch: true },
      });
      await tx.hrmEmployeeHistory.create({
        data: {
          employeeId: emp.id,
          eventType: 'CONFIRMED',
          description: dto.remarks || 'Probation completed and employment confirmed',
          previousValue: emp.employmentStatusDetail,
          newValue: 'CONFIRMED',
          effectiveDate: confirmationDate,
          changedByUserId: currentUser?.id ?? null,
          workspaceId: emp.workspaceId,
        },
      });
      return u;
    });

    await this.auditHelper.logAction({
      action: 'STATUS_CHANGE',
      entityType: 'HRM_EMPLOYEE_CONFIRMATION',
      entityId: emp.id,
      entityName: emp.employeeNumber,
      user: currentUser,
    });

    return this.sanitizeEmployeeResponse(updated, true);
  }

  async transferEmployee(id: string, dto: TransferEmployeeDto, currentUser?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { id, isDeleted: false },
      include: { department: true, branch: true, location: true },
    });
    if (!emp) throw new NotFoundException(`Employee ${id} not found`);

    const effectiveDate = dto.effectiveDate ? new Date(dto.effectiveDate) : new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.hrmEmployee.update({
        where: { id: emp.id },
        data: {
          ...(dto.departmentId !== undefined ? { departmentId: dto.departmentId || null } : {}),
          ...(dto.branchId !== undefined ? { branchId: dto.branchId || null } : {}),
          ...(dto.locationId !== undefined ? { locationId: dto.locationId || null } : {}),
          ...(dto.reportingManagerId !== undefined ? { reportingManagerId: dto.reportingManagerId || null } : {}),
        },
        include: { department: true, designation: true, branch: true, location: true },
      });
      await tx.hrmEmployeeHistory.create({
        data: {
          employeeId: emp.id,
          eventType: 'TRANSFER',
          description: dto.reason || `Internal transfer effective ${effectiveDate.toISOString().split('T')[0]}`,
          previousValue: `${emp.branch?.name || '-'} / ${emp.department?.name || '-'}`,
          newValue: `${u.branch?.name || '-'} / ${u.department?.name || '-'}`,
          effectiveDate,
          changedByUserId: currentUser?.id ?? null,
          workspaceId: emp.workspaceId,
        },
      });
      return u;
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_EMPLOYEE_TRANSFER',
      entityId: emp.id,
      entityName: emp.employeeNumber,
      user: currentUser,
    });

    return this.sanitizeEmployeeResponse(updated, true);
  }

  async promoteEmployee(id: string, dto: PromoteEmployeeDto, currentUser?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { id, isDeleted: false },
      include: { designation: true },
    });
    if (!emp) throw new NotFoundException(`Employee ${id} not found`);

    const effectiveDate = dto.effectiveDate ? new Date(dto.effectiveDate) : new Date();
    const designationId = await this.resolveDesignationId(
      dto.designationId,
      dto.designation,
      emp.departmentId,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.hrmEmployee.update({
        where: { id: emp.id },
        data: {
          ...(designationId ? { designationId } : {}),
          ...(dto.jobGradeId ? { jobGradeId: dto.jobGradeId } : {}),
          ...(dto.newAnnualCtc !== undefined ? { salary: Number(dto.newAnnualCtc) } : {}),
        },
        include: { department: true, designation: true, jobGrade: true, branch: true },
      });
      await tx.hrmEmployeeHistory.create({
        data: {
          employeeId: emp.id,
          eventType: 'PROMOTION',
          description: dto.remarks || 'Employee promoted with compensation/role revision',
          previousValue: `${emp.designation?.title || '-'} (₹${emp.salary ?? 0})`,
          newValue: `${u.designation?.title || '-'} (₹${u.salary ?? 0})`,
          effectiveDate,
          changedByUserId: currentUser?.id ?? null,
          workspaceId: emp.workspaceId,
        },
      });
      return u;
    });

    await this.auditHelper.logAction({
      action: 'UPDATE',
      entityType: 'HRM_EMPLOYEE_PROMOTION',
      entityId: emp.id,
      entityName: emp.employeeNumber,
      user: currentUser,
    });

    return this.sanitizeEmployeeResponse(updated, true);
  }

  // Nominees & ESI Dependents
  async listNominees(employeeId: string) {
    return this.prisma.hrmEmployeeNominee.findMany({
      where: { employeeId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addNominee(employeeId: string, dto: CreateNomineeDto, currentUser?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({ where: { id: employeeId, isDeleted: false } });
    if (!emp) throw new NotFoundException(`Employee ${employeeId} not found`);

    return this.prisma.hrmEmployeeNominee.create({
      data: {
        employeeId: emp.id,
        name: dto.name,
        relationship: dto.relationship,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
        phone: dto.phone || null,
        address: dto.address || null,
        nominationFor: dto.nominationFor || 'ALL',
        sharePercentage: dto.sharePercentage ?? 100,
        isMinor: Boolean(dto.isMinor),
        guardianName: dto.guardianName || null,
        isDependent: Boolean(dto.isDependent),
        workspaceId: currentUser?.activeWorkspaceId ?? emp.workspaceId ?? null,
      },
    });
  }

  async removeNominee(employeeId: string, nomineeId: string) {
    const nom = await this.prisma.hrmEmployeeNominee.findFirst({
      where: { id: nomineeId, employeeId },
    });
    if (!nom) throw new NotFoundException(`Nominee ${nomineeId} not found`);
    await this.prisma.hrmEmployeeNominee.delete({ where: { id: nomineeId } });
    return { message: 'Nominee removed' };
  }

  async remove(id: string, currentUser?: any) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { id, isDeleted: false },
    });
    if (!emp) throw new NotFoundException(`Employee with ID ${id} not found`);

    // Soft-delete preserves all statutory payroll, PF, ESI, TDS, and exit history (Module 27)
    const archived = await this.prisma.hrmEmployee.update({
      where: { id: emp.id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: 'INACTIVE',
      },
    });

    await this.auditHelper.logAction({
      action: 'DELETE',
      entityType: 'HRM_EMPLOYEE',
      entityId: emp.id,
      entityName: `${emp.employeeNumber} - ${emp.firstName} ${emp.lastName}`,
      user: currentUser,
      details: { mode: 'SOFT_DELETE' },
    });

    return { message: 'Employee record soft-deleted (statutory history preserved)', item: archived };
  }
}
