import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { HrmAuditHelper } from '../common/hrm-audit.helper';

@Injectable()
export class HrmReportingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditHelper: HrmAuditHelper,
  ) {}

  async getOrgChart(currentUser?: any) {
    const where: any = { isDeleted: false, status: { not: 'TERMINATED' } };
    if (currentUser?.activeWorkspaceId) {
      where.OR = [{ workspaceId: null }, { workspaceId: currentUser.activeWorkspaceId }];
    }

    const employees = await this.prisma.hrmEmployee.findMany({
      where,
      include: {
        department: true,
        designation: true,
        branch: true,
      },
      orderBy: { firstName: 'asc' },
    });

    const nodeMap = new Map<string, any>();
    for (const emp of employees) {
      nodeMap.set(emp.id, {
        id: emp.id,
        employeeNumber: emp.employeeNumber,
        name: `${emp.firstName} ${emp.lastName}`.trim(),
        designation: emp.designation?.title || 'Staff Member',
        department: emp.department?.name || 'General',
        branch: emp.branch?.name || null,
        state: emp.branch?.state || null,
        reportingManagerId: emp.reportingManagerId,
        directReports: [] as any[],
      });
    }

    const roots: any[] = [];
    for (const node of nodeMap.values()) {
      if (node.reportingManagerId && nodeMap.has(node.reportingManagerId)) {
        nodeMap.get(node.reportingManagerId).directReports.push(node);
      } else {
        roots.push(node);
      }
    }

    return {
      totalEmployees: employees.length,
      data: roots.map((r) => ({ ...r, reportsCount: r.directReports.length })),
      allNodes: Array.from(nodeMap.values()).map((n) => ({
        ...n,
        reportsCount: n.directReports.length,
      })),
    };
  }

  async getHierarchy(employeeId: string) {
    const emp = await this.prisma.hrmEmployee.findFirst({
      where: {
        OR: [{ id: employeeId }, { employeeNumber: employeeId }],
        isDeleted: false,
      },
      include: {
        department: true,
        designation: true,
        branch: true,
        reportingManager: {
          include: { designation: true, department: true },
        },
        subordinates: {
          where: { isDeleted: false },
          include: { designation: true, department: true },
        },
      },
    });
    if (!emp) {
      throw new NotFoundException(`Employee ${employeeId} not found`);
    }

    return {
      id: emp.id,
      employeeNumber: emp.employeeNumber,
      name: `${emp.firstName} ${emp.lastName}`.trim(),
      designation: emp.designation?.title || null,
      department: emp.department?.name || null,
      manager: emp.reportingManager
        ? {
            id: emp.reportingManager.id,
            employeeNumber: emp.reportingManager.employeeNumber,
            name: `${emp.reportingManager.firstName} ${emp.reportingManager.lastName}`.trim(),
            designation: emp.reportingManager.designation?.title || null,
          }
        : null,
      directReports: emp.subordinates.map((s) => ({
        id: s.id,
        employeeNumber: s.employeeNumber,
        name: `${s.firstName} ${s.lastName}`.trim(),
        designation: s.designation?.title || null,
        department: s.department?.name || null,
      })),
    };
  }

  async getDirectReports(managerId: string) {
    const reports = await this.prisma.hrmEmployee.findMany({
      where: { reportingManagerId: managerId, isDeleted: false },
      include: { department: true, designation: true, branch: true },
      orderBy: { firstName: 'asc' },
    });

    return {
      managerId,
      count: reports.length,
      directReports: reports.map((r) => ({
        id: r.id,
        employeeNumber: r.employeeNumber,
        name: `${r.firstName} ${r.lastName}`.trim(),
        designation: r.designation?.title || null,
        department: r.department?.name || null,
        branch: r.branch?.name || null,
      })),
    };
  }

  async assignManager(
    data: { employeeId: string; managerId?: string | null },
    user?: any,
  ) {
    if (!data.employeeId) {
      throw new BadRequestException('employeeId is required');
    }
    if (data.managerId && data.managerId === data.employeeId) {
      throw new BadRequestException('Employee cannot report to themselves');
    }

    const emp = await this.prisma.hrmEmployee.findFirst({
      where: { OR: [{ id: data.employeeId }, { employeeNumber: data.employeeId }], isDeleted: false },
      include: { reportingManager: true },
    });
    if (!emp) throw new NotFoundException(`Employee ${data.employeeId} not found`);

    let managerName = 'None';
    let resolvedManagerId: string | null = null;

    if (data.managerId) {
      const mgr = await this.prisma.hrmEmployee.findFirst({
        where: { OR: [{ id: data.managerId }, { employeeNumber: data.managerId }], isDeleted: false },
      });
      if (!mgr) throw new NotFoundException(`Manager ${data.managerId} not found`);
      resolvedManagerId = mgr.id;
      managerName = `${mgr.firstName} ${mgr.lastName}`.trim();
    }

    const prevMgrName = emp.reportingManager
      ? `${emp.reportingManager.firstName} ${emp.reportingManager.lastName}`.trim()
      : 'Unassigned';

    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.hrmEmployee.update({
        where: { id: emp.id },
        data: { reportingManagerId: resolvedManagerId },
        include: { reportingManager: true, department: true, designation: true },
      });

      await tx.hrmEmployeeHistory.create({
        data: {
          employeeId: emp.id,
          eventType: 'MANAGER_CHANGED',
          description: `Reporting manager changed from ${prevMgrName} to ${managerName}`,
          previousValue: prevMgrName,
          newValue: managerName,
          effectiveDate: new Date(),
          changedByUserId: user?.id ?? null,
          workspaceId: emp.workspaceId,
        },
      });

      return u;
    });

    await this.auditHelper.logAction({
      action: 'ASSIGN',
      entityType: 'HRM_REPORTING',
      entityId: emp.id,
      entityName: `${emp.firstName} ${emp.lastName}`,
      user,
      details: { previousManager: prevMgrName, newManager: managerName },
    });

    return {
      employeeId: updated.id,
      employeeName: `${updated.firstName} ${updated.lastName}`.trim(),
      reportingManagerId: updated.reportingManagerId,
      managerName,
    };
  }
}
