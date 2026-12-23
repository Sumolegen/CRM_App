import { Module } from '@nestjs/common';
import { HrmCommonModule } from './common/hrm-common.module';
import { HrmStatutoryRulesModule } from './statutory-rules/statutory-rules.module';
import { HrmDashboardModule } from './dashboard/dashboard.module';
import { HrmBranchesModule } from './branches/branches.module';
import { HrmEmployeesModule } from './employees/employees.module';
import { HrmDepartmentsModule } from './departments/departments.module';
import { HrmDesignationsModule } from './designations/designations.module';
import { HrmLocationsModule } from './locations/locations.module';
import { HrmJobGradesModule } from './job-grades/job-grades.module';
import { HrmEmploymentTypesModule } from './employment-types/employment-types.module';
import { HrmEmployeeDocumentsModule } from './employee-documents/employee-documents.module';
import { HrmEmployeeEducationModule } from './employee-education/employee-education.module';
import { HrmEmployeeExperienceModule } from './employee-experience/employee-experience.module';
import { HrmEmployeeSkillsModule } from './employee-skills/employee-skills.module';
import { HrmEmployeeCertificationsModule } from './employee-certifications/employee-certifications.module';
import { HrmEmployeeHistoryModule } from './employee-history/employee-history.module';
import { HrmReportingModule } from './reporting/reporting.module';
import { HrmAttendanceModule } from './attendance/attendance.module';
import { HrmOvertimeModule } from './overtime/overtime.module';
import { HrmLeaveManagementModule } from './leave-management/leave-management.module';
import { HrmShiftsModule } from './shifts/shifts.module';
import { HrmPayrollModule } from './payroll/payroll.module';
import { HrmIndianComplianceModule } from './compliance/compliance.module';
import { HrmRecruitmentModule } from './recruitment/recruitment.module';
import { HrmOperationsModule } from './operations/operations.module';
import { HrmOnboardingModule } from './onboarding/onboarding.module';
import { HrmPerformanceModule } from './performance/performance.module';
import { HrmExpensesModule } from './expenses/expenses.module';
import { HrmAssetsModule } from './assets/assets.module';
import { HrmTrainingModule } from './training/training.module';
import { HrmHelpdeskModule } from './helpdesk/helpdesk.module';
import { HrmNotificationsModule } from './notifications/hrm-notifications.module';
import { HrmReportsModule } from './reports/reports.module';

@Module({
  imports: [
    HrmCommonModule,
    HrmStatutoryRulesModule,
    HrmDashboardModule,
    HrmBranchesModule,
    HrmEmployeesModule,
    HrmDepartmentsModule,
    HrmDesignationsModule,
    HrmLocationsModule,
    HrmJobGradesModule,
    HrmEmploymentTypesModule,
    HrmEmployeeDocumentsModule,
    HrmEmployeeEducationModule,
    HrmEmployeeExperienceModule,
    HrmEmployeeSkillsModule,
    HrmEmployeeCertificationsModule,
    HrmEmployeeHistoryModule,
    HrmReportingModule,
    HrmAttendanceModule,
    HrmOvertimeModule,
    HrmLeaveManagementModule,
    HrmShiftsModule,
    HrmPayrollModule,
    HrmIndianComplianceModule,
    HrmRecruitmentModule,
    HrmOperationsModule,
    HrmOnboardingModule,
    HrmPerformanceModule,
    HrmExpensesModule,
    HrmAssetsModule,
    HrmTrainingModule,
    HrmHelpdeskModule,
    HrmNotificationsModule,
    HrmReportsModule,
  ],
  exports: [
    HrmCommonModule,
    HrmStatutoryRulesModule,
    HrmDashboardModule,
    HrmBranchesModule,
    HrmEmployeesModule,
    HrmDepartmentsModule,
    HrmDesignationsModule,
    HrmLocationsModule,
    HrmJobGradesModule,
    HrmEmploymentTypesModule,
    HrmEmployeeDocumentsModule,
    HrmEmployeeEducationModule,
    HrmEmployeeExperienceModule,
    HrmEmployeeSkillsModule,
    HrmEmployeeCertificationsModule,
    HrmEmployeeHistoryModule,
    HrmReportingModule,
    HrmAttendanceModule,
    HrmOvertimeModule,
    HrmLeaveManagementModule,
    HrmShiftsModule,
    HrmPayrollModule,
    HrmIndianComplianceModule,
    HrmRecruitmentModule,
    HrmOperationsModule,
    HrmOnboardingModule,
    HrmPerformanceModule,
    HrmExpensesModule,
    HrmAssetsModule,
    HrmTrainingModule,
    HrmHelpdeskModule,
    HrmNotificationsModule,
    HrmReportsModule,
  ],
})
export class HrmModule {}
