import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { PublicRoute } from './components/guards/PublicRoute';
import { ProtectedRoute } from './components/guards/ProtectedRoute';
import { LoginPage } from './pages/platform/auth/LoginPage';
import { RegisterPage } from './pages/platform/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/platform/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/platform/auth/ResetPasswordPage';
import { EmailVerificationPage } from './pages/platform/auth/EmailVerificationPage';
import { ChangePasswordPage } from './pages/platform/auth/ChangePasswordPage';
import { SessionManagementPage } from './pages/platform/auth/SessionManagementPage';
import { ProfilePage } from './pages/platform/auth/ProfilePage';
import { WorkspaceSwitcherPage } from './pages/platform/workspaces/WorkspaceSwitcherPage';
import { WorkspaceMembersPage } from './pages/platform/workspaces/WorkspaceMembersPage';
import { WorkspaceRolesPage } from './pages/platform/workspaces/WorkspaceRolesPage';
import { WorkspaceSettingsPage } from './pages/platform/workspaces/WorkspaceSettingsPage';
import { UsersListPage } from './pages/platform/users/UsersListPage';
import { InviteUserPage } from './pages/platform/users/InviteUserPage';
import { UserDetailsPage } from './pages/platform/users/UserDetailsPage';
import { EditUserPage } from './pages/platform/users/EditUserPage';
import { UserActivitiesPage } from './pages/platform/users/UserActivitiesPage';
import { UserPerformancePage } from './pages/platform/users/UserPerformancePage';
import { TeamsListPage } from './pages/platform/teams/TeamsListPage';
import { CreateTeamPage } from './pages/platform/teams/CreateTeamPage';
import { TeamDetailsPage } from './pages/platform/teams/TeamDetailsPage';
import { EditTeamPage } from './pages/platform/teams/EditTeamPage';
import { TeamMembersPage } from './pages/platform/teams/TeamMembersPage';
import { TeamActivitiesPage } from './pages/platform/teams/TeamActivitiesPage';
import { TeamPerformancePage } from './pages/platform/teams/TeamPerformancePage';
import { RolesListPage } from './pages/platform/roles/RolesListPage';
import { CreateRolePage } from './pages/platform/roles/CreateRolePage';
import { RoleDetailsPage } from './pages/platform/roles/RoleDetailsPage';
import { EditRolePage } from './pages/platform/roles/EditRolePage';
import { CustomFieldsListPage } from './pages/platform/custom-fields/CustomFieldsListPage';
import { CreateCustomFieldPage } from './pages/platform/custom-fields/CreateCustomFieldPage';
import { CustomFieldDetailsPage } from './pages/platform/custom-fields/CustomFieldDetailsPage';
import { EditCustomFieldPage } from './pages/platform/custom-fields/EditCustomFieldPage';
import { NotificationsPage } from './pages/platform/notifications';
import { TagsListPage } from './pages/crm/tags/TagsListPage';
import { CreateTagPage } from './pages/crm/tags/CreateTagPage';
import { EditTagPage } from './pages/crm/tags/EditTagPage';
import { TagUsagePage } from './pages/crm/tags/TagUsagePage';
import { LeadGenOverviewPage } from './pages/crm/lead-generation/LeadGenOverviewPage';
import { SourcesListPage } from './pages/crm/lead-generation/SourcesListPage';
import { SourceFormPage } from './pages/crm/lead-generation/SourceFormPage';
import { SourceDetailsPage } from './pages/crm/lead-generation/SourceDetailsPage';
import { WebFormsListPage } from './pages/crm/lead-generation/WebFormsListPage';
import { FormBuilderPage } from './pages/crm/lead-generation/FormBuilderPage';
import { CaptureFormsPage } from './pages/crm/lead-generation/CaptureFormsPage';
import { ManualCapturePage } from './pages/crm/lead-generation/ManualCapturePage';
import { ChannelLeadsPage } from './pages/crm/lead-generation/ChannelLeadsPage';
import { ScoringPage } from './pages/crm/lead-generation/ScoringPage';
import { QualificationPage } from './pages/crm/lead-generation/QualificationPage';
import { RoutingPage } from './pages/crm/lead-generation/RoutingPage';
import { AssignmentRulesPage } from './pages/crm/lead-generation/AssignmentRulesPage';
import { LeadGenAnalyticsPage } from './pages/crm/lead-generation/LeadGenAnalyticsPage';
import { SourceAnalyticsPage } from './pages/crm/lead-generation/SourceAnalyticsPage';
import {
  LeadsExplorerPage,
  CreateLeadPage,
  EditLeadPage,
  LeadDetailsPage,
  LeadAssignmentPage,
  LeadQualificationPage,
  LeadScoringPage,
  LeadActivitiesPage,
  LeadNotesPage,
  LeadDocumentsPage,
  LeadImportPage,
  LeadExportPage,
  LeadConversionPage,
  LeadSettingsPage,
} from './pages/crm/leads';
import {
  ContactsExplorerPage,
  CreateContactPage,
  EditContactPage,
  ContactDetailsPage,
  ContactActivitiesPage,
  ContactNotesPage,
  ContactDocumentsPage,
  ContactImportPage,
  ContactExportPage,
} from './pages/crm/contacts';
import {
  PipelineOverviewPage,
  PipelineSelectorPage,
  CreatePipelinePage,
  EditPipelinePage,
  StageManagementPage,
  StageProbabilityPage,
  PipelineSettingsPage,
} from './pages/crm/pipelines';
import {
  DealsExplorerPage,
  CreateDealPage,
  EditDealPage,
  DealDetailsPage,
  DealActivitiesPage,
  DealNotesPage,
  DealDocumentsPage,
  DealSettingsPage,
} from './pages/crm/deals';
import {
  ActivitiesExplorerPage,
  CreateActivityPage,
  EditActivityPage,
  ActivityDetailsPage,
} from './pages/crm/activities';
import {
  CalendarExplorerPage,
  CreateEventPage,
  EditEventPage,
  EventDetailsPage,
  MeetingSchedulingPage,
  CalendarRemindersPage,
} from './pages/crm/calendar';
import {
  CommunicationCenterPage,
  EmailsExplorerPage,
  ComposeEmailPage,
  EmailDetailsPage,
  InternalCommentsPage,
  CommunicationHistoryPage,
  EmailTemplatesPage,
} from './pages/crm/communications';
import { GlobalSearchPage } from './pages/crm/search';
import { DashboardExplorerPage } from './pages/platform/dashboard';
import { AnalyticsExplorerPage } from './pages/crm/analytics';
import { SettingsExplorerPage } from './pages/platform/settings';
import { AuditLogsExplorerPage } from './pages/platform/audit-logs';
import { HelpSupportExplorerPage } from './pages/platform/help-support';
import {
  ErpDashboardPage,
  ErpWorkflowsPage,
  ErpApprovalsPage,
  ErpProcurementPage,
  ErpOrdersPage,
  ErpSupplyChainPage,
  ErpProjectsPage,
  ErpManufacturingPage,
  ErpQualityPage,
  ErpIntegrationsPage,
  ErpReportsPage,
} from './pages/erp';
import {
  HrmDashboardPage,
  EmployeesPage,
  DepartmentsPage,
  BranchesPage,
  DesignationsPage,
  LocationsPage,
  JobGradesPage,
  EmploymentTypesPage,
  EmployeeDocumentsPage,
  EmployeeEducationPage,
  EmployeeExperiencePage,
  EmployeeSkillsPage,
  EmployeeCertificationsPage,
  EmployeeHistoryPage,
  ReportingPage,
  AttendancePage,
  LeaveManagementPage,
  ShiftsPage,
  PayrollPage,
  IndianCompliancePage,
  RecruitmentPage,
  OnboardingPage,
  PerformancePage,
  ExpensesPage,
  AssetsPage,
  TrainingPage,
  MaternityPage,
  PoshCompliancePage,
  ExitsFnfPage,
  HelpdeskPage,
  ReportsPage,
} from './pages/hrm';
import {
  InventoryDashboardPage,
  ProductsPage,
  CategoriesPage,
  BrandsPage,
  UnitsPage,
  WarehousesPage,
  WarehouseLocationsPage,
  SuppliersPage,
  CustomersPage,
  InventorySettingsPage,
  PurchaseRequisitionsPage,
  PurchaseOrdersPage,
  GoodsReceiptsPage,
  PurchaseInvoicesPage,
  PurchaseReturnsPage,
  StockOverviewPage,
  StockInwardPage,
  StockOutwardPage,
  StockTransfersPage,
  StockAdjustmentsPage,
  StockLedgerPage,
  StockReservationsPage,
  SalesOrdersPage,
  DeliveryChallansPage,
  SalesInvoicesPage,
  SalesReturnsPage,
  BatchesSerialsValuationPage,
  InventoryReportsPage,
} from './pages/inventory';
import {
  FinanceDashboardPage,
  ChartOfAccountsPage,
  CostCentresPage,
  OpeningBalancesPage,
  JournalEntriesPage,
  VouchersPage,
  GeneralLedgerPage,
  TrialBalancePage,
  FinanceSettingsPage,
  AccountsPayablePage,
  AccountsReceivablePage,
  BankingCashPage,
  GstManagementPage,
  TdsTcsPage,
  ExpenseManagementPage,
  FixedAssetsPage,
  BudgetsPage,
  IntegrationsPage,
  FinancialReportsPage,
} from './pages/finance';
import { NotFoundPage } from './pages/NotFoundPage';
import { ApiConfigBanner } from './components/common/ApiConfigBanner';
import { GlobalSelectEnhancer } from './components/common/GlobalSelectEnhancer';

export function App() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <>
      <ApiConfigBanner />
      <GlobalSelectEnhancer />
      <Routes>
      {/* Root redirect depending on authentication state */}
      <Route
        path="/"
        element={
          isLoading ? (
            <div className="auth-loading-screen" role="status">
              <span className="auth-loading-msg">Loading CRM Portal...</span>
            </div>
          ) : isAuthenticated ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* Public Authentication Routes (Guarded: redirect to workspaces if already logged in) */}
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<EmailVerificationPage />} />
      </Route>

      {/* Protected Routes (Guarded: redirect to login if unauthenticated) */}
      <Route element={<ProtectedRoute />}>
        <Route path="/workspaces" element={<Navigate to="/workspaces/members" replace />} />
        <Route path="/workspaces/switcher" element={<WorkspaceSwitcherPage />} />
        <Route path="/workspaces/members" element={<WorkspaceMembersPage />} />
        <Route path="/workspaces/roles" element={<WorkspaceRolesPage />} />
        <Route path="/workspaces/settings" element={<WorkspaceSettingsPage />} />
        <Route path="/users" element={<UsersListPage />} />
        <Route path="/users/invite" element={<InviteUserPage />} />
        <Route path="/users/:id" element={<UserDetailsPage />} />
        <Route path="/users/:id/edit" element={<EditUserPage />} />
        <Route path="/users/:id/activities" element={<UserActivitiesPage />} />
        <Route path="/users/:id/performance" element={<UserPerformancePage />} />
        <Route path="/teams" element={<TeamsListPage />} />
        <Route path="/teams/create" element={<CreateTeamPage />} />
        <Route path="/teams/:id" element={<TeamDetailsPage />} />
        <Route path="/teams/:id/edit" element={<EditTeamPage />} />
        <Route path="/teams/:id/members" element={<TeamMembersPage />} />
        <Route path="/teams/:id/activities" element={<TeamActivitiesPage />} />
        <Route path="/teams/:id/performance" element={<TeamPerformancePage />} />
        <Route path="/roles" element={<RolesListPage />} />
        <Route path="/roles/create" element={<CreateRolePage />} />
        <Route path="/roles/:id" element={<RoleDetailsPage />} />
        <Route path="/roles/:id/edit" element={<EditRolePage />} />
        <Route path="/custom-fields" element={<CustomFieldsListPage />} />
        <Route path="/custom-fields/create" element={<CreateCustomFieldPage />} />
        <Route path="/custom-fields/:id" element={<CustomFieldDetailsPage />} />
        <Route path="/custom-fields/:id/edit" element={<EditCustomFieldPage />} />
        <Route path="/tags" element={<TagsListPage />} />
        <Route path="/tags/create" element={<CreateTagPage />} />
        <Route path="/tags/usage" element={<TagUsagePage />} />
        <Route path="/tags/:id/edit" element={<EditTagPage />} />
        <Route path="/tags/:id/usage" element={<TagUsagePage />} />

        {/* Lead Generation Module Routes */}
        <Route path="/lead-generation" element={<LeadGenOverviewPage />} />
        <Route path="/lead-generation/sources" element={<SourcesListPage />} />
        <Route path="/lead-generation/sources/create" element={<SourceFormPage />} />
        <Route path="/lead-generation/sources/:id/edit" element={<SourceFormPage />} />
        <Route path="/lead-generation/sources/:id" element={<SourceDetailsPage />} />
        <Route path="/lead-generation/forms" element={<WebFormsListPage />} />
        <Route path="/lead-generation/forms/create" element={<FormBuilderPage />} />
        <Route path="/lead-generation/forms/:id/edit" element={<FormBuilderPage />} />
        <Route path="/lead-generation/capture-forms" element={<CaptureFormsPage />} />
        <Route path="/lead-generation/manual-capture" element={<ManualCapturePage />} />
        <Route path="/lead-generation/leads/:channel" element={<ChannelLeadsPage />} />
        <Route path="/lead-generation/scoring" element={<ScoringPage />} />
        <Route path="/lead-generation/qualification" element={<QualificationPage />} />
        <Route path="/lead-generation/routing" element={<RoutingPage />} />
        <Route path="/lead-generation/assignment-rules" element={<AssignmentRulesPage />} />
        <Route path="/lead-generation/analytics" element={<LeadGenAnalyticsPage />} />
        <Route path="/lead-generation/analytics/sources" element={<SourceAnalyticsPage />} />

        {/* Leads Module Routes */}
        <Route path="/leads" element={<LeadsExplorerPage />} />
        <Route path="/leads/my" element={<LeadsExplorerPage />} />
        <Route path="/leads/list" element={<LeadsExplorerPage />} />
        <Route path="/leads/board" element={<LeadsExplorerPage />} />
        <Route path="/leads/table" element={<LeadsExplorerPage />} />
        <Route path="/leads/create" element={<CreateLeadPage />} />
        <Route path="/leads/assignment" element={<LeadAssignmentPage />} />
        <Route path="/leads/qualification" element={<LeadQualificationPage />} />
        <Route path="/leads/scoring" element={<LeadScoringPage />} />
        <Route path="/leads/activities" element={<LeadActivitiesPage />} />
        <Route path="/leads/notes" element={<LeadNotesPage />} />
        <Route path="/leads/documents" element={<LeadDocumentsPage />} />
        <Route path="/leads/import" element={<LeadImportPage />} />
        <Route path="/leads/export" element={<LeadExportPage />} />
        <Route path="/leads/conversion" element={<LeadConversionPage />} />
        <Route path="/leads/settings" element={<LeadSettingsPage />} />
        <Route path="/leads/:id" element={<LeadDetailsPage />} />
        <Route path="/leads/:id/edit" element={<EditLeadPage />} />
        <Route path="/leads/:id/assignment" element={<LeadAssignmentPage />} />
        <Route path="/leads/:id/qualification" element={<LeadQualificationPage />} />
        <Route path="/leads/:id/scoring" element={<LeadScoringPage />} />
        <Route path="/leads/:id/activities" element={<LeadActivitiesPage />} />
        <Route path="/leads/:id/notes" element={<LeadNotesPage />} />
        <Route path="/leads/:id/documents" element={<LeadDocumentsPage />} />
        <Route path="/leads/:id/convert" element={<LeadConversionPage />} />

        {/* Contacts Module Routes */}
        <Route path="/contacts" element={<ContactsExplorerPage />} />
        <Route path="/contacts/my" element={<ContactsExplorerPage />} />
        <Route path="/contacts/list" element={<ContactsExplorerPage />} />
        <Route path="/contacts/table" element={<ContactsExplorerPage />} />
        <Route path="/contacts/create" element={<CreateContactPage />} />
        <Route path="/contacts/activities" element={<ContactActivitiesPage />} />
        <Route path="/contacts/notes" element={<ContactNotesPage />} />
        <Route path="/contacts/documents" element={<ContactDocumentsPage />} />
        <Route path="/contacts/import" element={<ContactImportPage />} />
        <Route path="/contacts/export" element={<ContactExportPage />} />
        <Route path="/contacts/:id" element={<ContactDetailsPage />} />
        <Route path="/contacts/:id/edit" element={<EditContactPage />} />
        <Route path="/contacts/:id/activities" element={<ContactActivitiesPage />} />
        <Route path="/contacts/:id/notes" element={<ContactNotesPage />} />
        <Route path="/contacts/:id/documents" element={<ContactDocumentsPage />} />

        {/* Sales Pipeline Module Routes */}
        <Route path="/pipelines" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/board" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/list" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/table" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/selector" element={<PipelineSelectorPage />} />
        <Route path="/pipelines/stages" element={<StageManagementPage />} />
        <Route path="/pipelines/create" element={<CreatePipelinePage />} />
        <Route path="/pipelines/stage-management" element={<StageManagementPage />} />
        <Route path="/pipelines/probability" element={<StageProbabilityPage />} />
        <Route path="/pipelines/settings" element={<PipelineSettingsPage />} />
        <Route path="/pipelines/:id" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/:id/board" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/:id/list" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/:id/table" element={<PipelineOverviewPage />} />
        <Route path="/pipelines/:id/edit" element={<EditPipelinePage />} />
        <Route path="/pipelines/:id/stages" element={<StageManagementPage />} />
        <Route path="/pipelines/:id/stage-management" element={<StageManagementPage />} />
        <Route path="/pipelines/:id/probability" element={<StageProbabilityPage />} />

        {/* Deals Module Routes */}
        <Route path="/deals" element={<DealsExplorerPage scope="all" />} />
        <Route path="/deals/my" element={<DealsExplorerPage scope="my" />} />
        <Route path="/deals/list" element={<DealsExplorerPage scope="all" forcedView="list" />} />
        <Route path="/deals/board" element={<DealsExplorerPage scope="all" forcedView="board" />} />
        <Route path="/deals/table" element={<DealsExplorerPage scope="all" forcedView="table" />} />
        <Route path="/deals/won" element={<DealsExplorerPage scope="won" />} />
        <Route path="/deals/lost" element={<DealsExplorerPage scope="lost" />} />
        <Route path="/deals/create" element={<CreateDealPage />} />
        <Route path="/deals/activities" element={<DealActivitiesPage />} />
        <Route path="/deals/notes" element={<DealNotesPage />} />
        <Route path="/deals/documents" element={<DealDocumentsPage />} />
        <Route path="/deals/settings" element={<DealSettingsPage />} />
        <Route path="/deals/:id" element={<DealDetailsPage />} />
        <Route path="/deals/:id/edit" element={<EditDealPage />} />
        <Route path="/deals/:id/activities" element={<DealActivitiesPage />} />
        <Route path="/deals/:id/notes" element={<DealNotesPage />} />
        <Route path="/deals/:id/documents" element={<DealDocumentsPage />} />

        {/* Activities Module Routes */}
        <Route path="/activities" element={<ActivitiesExplorerPage scope="all" />} />
        <Route path="/activities/my" element={<ActivitiesExplorerPage scope="my" />} />
        <Route path="/activities/tasks" element={<ActivitiesExplorerPage scope="tasks" />} />
        <Route path="/activities/calls" element={<ActivitiesExplorerPage scope="calls" />} />
        <Route path="/activities/meetings" element={<ActivitiesExplorerPage scope="meetings" />} />
        <Route path="/activities/follow-ups" element={<ActivitiesExplorerPage scope="follow-ups" />} />
        <Route path="/activities/emails" element={<ActivitiesExplorerPage scope="emails" />} />
        <Route path="/activities/completed" element={<ActivitiesExplorerPage scope="completed" />} />
        <Route path="/activities/overdue" element={<ActivitiesExplorerPage scope="overdue" />} />
        <Route path="/activities/create" element={<CreateActivityPage />} />
        <Route path="/activities/:id" element={<ActivityDetailsPage />} />
        <Route path="/activities/:id/edit" element={<EditActivityPage />} />

        {/* Calendar Module Routes */}
        <Route path="/calendar" element={<CalendarExplorerPage />} />
        <Route path="/calendar/day" element={<CalendarExplorerPage forcedView="day" />} />
        <Route path="/calendar/week" element={<CalendarExplorerPage forcedView="week" />} />
        <Route path="/calendar/month" element={<CalendarExplorerPage forcedView="month" />} />
        <Route path="/calendar/schedule" element={<CalendarExplorerPage forcedView="schedule" />} />
        <Route path="/calendar/create" element={<CreateEventPage />} />
        <Route path="/calendar/meeting-scheduling" element={<MeetingSchedulingPage />} />
        <Route path="/calendar/reminders" element={<CalendarRemindersPage />} />
        <Route path="/calendar/events/:id" element={<EventDetailsPage />} />
        <Route path="/calendar/events/:id/edit" element={<EditEventPage />} />

        {/* Communications Module Routes */}
        <Route path="/communications" element={<CommunicationCenterPage />} />
        <Route path="/communications/center" element={<CommunicationCenterPage />} />
        <Route path="/communications/emails" element={<EmailsExplorerPage forcedFolder="ALL" />} />
        <Route path="/communications/inbox" element={<EmailsExplorerPage forcedFolder="INBOX" />} />
        <Route path="/communications/sent" element={<EmailsExplorerPage forcedFolder="SENT" />} />
        <Route path="/communications/compose" element={<ComposeEmailPage />} />
        <Route path="/communications/emails/:id" element={<EmailDetailsPage />} />
        <Route path="/communications/comments" element={<InternalCommentsPage mode="comments" />} />
        <Route path="/communications/mentions" element={<InternalCommentsPage mode="mentions" />} />
        <Route path="/communications/history" element={<CommunicationHistoryPage />} />
        <Route path="/communications/templates" element={<EmailTemplatesPage />} />

        {/* Global Search Module Routes */}
        <Route path="/search" element={<GlobalSearchPage scope="all" />} />
        <Route path="/search/leads" element={<GlobalSearchPage scope="leads" />} />
        <Route path="/search/contacts" element={<GlobalSearchPage scope="contacts" />} />
        <Route path="/search/companies" element={<GlobalSearchPage scope="companies" />} />
        <Route path="/search/deals" element={<GlobalSearchPage scope="deals" />} />
        <Route path="/search/activities" element={<GlobalSearchPage scope="activities" />} />
        <Route path="/search/documents" element={<GlobalSearchPage scope="documents" />} />
        <Route path="/search/notes" element={<GlobalSearchPage scope="notes" />} />
        <Route path="/search/users" element={<GlobalSearchPage scope="users" />} />

        {/* Dashboard / Home Module Routes */}
        <Route path="/home" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardExplorerPage screen="overview" />} />
        <Route path="/dashboard/overview" element={<DashboardExplorerPage screen="overview" />} />
        <Route path="/dashboard/sales" element={<DashboardExplorerPage screen="sales" />} />
        <Route path="/dashboard/leads" element={<DashboardExplorerPage screen="leads" />} />
        <Route path="/dashboard/revenue" element={<DashboardExplorerPage screen="revenue" />} />
        <Route path="/dashboard/teams" element={<DashboardExplorerPage screen="teams" />} />
        <Route path="/dashboard/team-performance" element={<DashboardExplorerPage screen="teams" />} />
        <Route path="/dashboard/custom" element={<DashboardExplorerPage screen="custom" />} />

        {/* Analytics Module Routes */}
        <Route path="/analytics" element={<AnalyticsExplorerPage screen="sales" />} />
        <Route path="/analytics/sales" element={<AnalyticsExplorerPage screen="sales" />} />
        <Route path="/analytics/leads" element={<AnalyticsExplorerPage screen="leads" />} />
        <Route path="/analytics/lead-sources" element={<AnalyticsExplorerPage screen="lead-sources" />} />
        <Route path="/analytics/pipeline" element={<AnalyticsExplorerPage screen="pipeline" />} />
        <Route path="/analytics/revenue" element={<AnalyticsExplorerPage screen="revenue" />} />
        <Route path="/analytics/conversion" element={<AnalyticsExplorerPage screen="conversion" />} />
        <Route path="/analytics/activities" element={<AnalyticsExplorerPage screen="activities" />} />
        <Route path="/analytics/teams" element={<AnalyticsExplorerPage screen="teams" />} />
        <Route path="/analytics/performance" element={<AnalyticsExplorerPage screen="performance" />} />

        {/* Platform Notifications Center */}
        <Route path="/notifications" element={<NotificationsPage />} />

        {/* Settings Module Routes */}
        <Route path="/settings" element={<SettingsExplorerPage screen="account" />} />
        <Route path="/settings/account" element={<SettingsExplorerPage screen="account" />} />
        <Route path="/settings/profile" element={<SettingsExplorerPage screen="profile" />} />
        <Route path="/settings/workspace" element={<SettingsExplorerPage screen="workspace" />} />
        <Route path="/settings/general" element={<SettingsExplorerPage screen="general" />} />
        <Route path="/settings/leads" element={<SettingsExplorerPage screen="leads" />} />
        <Route path="/settings/contacts" element={<SettingsExplorerPage screen="contacts" />} />
        <Route path="/settings/companies" element={<SettingsExplorerPage screen="companies" />} />
        <Route path="/settings/deals" element={<SettingsExplorerPage screen="deals" />} />
        <Route path="/settings/pipelines" element={<SettingsExplorerPage screen="pipelines" />} />
        <Route path="/settings/activities" element={<SettingsExplorerPage screen="activities" />} />
        <Route path="/settings/notifications" element={<SettingsExplorerPage screen="notifications" />} />
        <Route path="/settings/email" element={<SettingsExplorerPage screen="email" />} />
        <Route path="/settings/integrations" element={<SettingsExplorerPage screen="integrations" />} />
        <Route path="/settings/security" element={<SettingsExplorerPage screen="security" />} />

        {/* Audit Logs Module Routes */}
        <Route path="/audit-logs" element={<AuditLogsExplorerPage screen="all" />} />
        <Route path="/audit-logs/all" element={<AuditLogsExplorerPage screen="all" />} />
        <Route path="/audit-logs/user-activity" element={<AuditLogsExplorerPage screen="user-activity" />} />
        <Route path="/audit-logs/record-changes" element={<AuditLogsExplorerPage screen="record-changes" />} />
        <Route path="/audit-logs/permission-changes" element={<AuditLogsExplorerPage screen="permission-changes" />} />
        <Route path="/audit-logs/login-history" element={<AuditLogsExplorerPage screen="login-history" />} />
        <Route path="/audit-logs/system-events" element={<AuditLogsExplorerPage screen="system-events" />} />

        {/* Help & Support Module Routes */}
        <Route path="/help" element={<HelpSupportExplorerPage screen="center" />} />
        <Route path="/help/center" element={<HelpSupportExplorerPage screen="center" />} />
        <Route path="/help/docs" element={<HelpSupportExplorerPage screen="documentation" />} />
        <Route path="/help/documentation" element={<HelpSupportExplorerPage screen="documentation" />} />
        <Route path="/help/faqs" element={<HelpSupportExplorerPage screen="faqs" />} />
        <Route path="/help/support" element={<HelpSupportExplorerPage screen="support" />} />
        <Route path="/help/contact" element={<HelpSupportExplorerPage screen="support" />} />
        <Route path="/help/feedback" element={<HelpSupportExplorerPage screen="feedback" />} />

        {/* ERP Enterprise Module Routes */}
        <Route path="/erp" element={<ErpDashboardPage />} />
        <Route path="/erp/dashboard" element={<ErpDashboardPage />} />
        <Route path="/erp/workflows" element={<ErpWorkflowsPage />} />
        <Route path="/erp/approvals" element={<ErpApprovalsPage />} />
        <Route path="/erp/procurement" element={<ErpProcurementPage />} />
        <Route path="/erp/orders" element={<ErpOrdersPage />} />
        <Route path="/erp/supply-chain" element={<ErpSupplyChainPage />} />
        <Route path="/erp/projects" element={<ErpProjectsPage />} />
        <Route path="/erp/manufacturing" element={<ErpManufacturingPage />} />
        <Route path="/erp/quality" element={<ErpQualityPage />} />
        <Route path="/erp/integrations" element={<ErpIntegrationsPage />} />
        <Route path="/erp/reports" element={<ErpReportsPage />} />

        {/* HRM Human Resource Management Routes */}
        <Route path="/hrm" element={<HrmDashboardPage />} />
        <Route path="/hrm/dashboard" element={<HrmDashboardPage />} />
        <Route path="/hrm/employees" element={<EmployeesPage />} />
        <Route path="/hrm/departments" element={<DepartmentsPage />} />
        <Route path="/hrm/branches" element={<BranchesPage />} />
        <Route path="/hrm/designations" element={<DesignationsPage />} />
        <Route path="/hrm/locations" element={<LocationsPage />} />
        <Route path="/hrm/job-grades" element={<JobGradesPage />} />
        <Route path="/hrm/employment-types" element={<EmploymentTypesPage />} />
        <Route path="/hrm/employee-documents" element={<EmployeeDocumentsPage />} />
        <Route path="/hrm/employee-education" element={<EmployeeEducationPage />} />
        <Route path="/hrm/employee-experience" element={<EmployeeExperiencePage />} />
        <Route path="/hrm/employee-skills" element={<EmployeeSkillsPage />} />
        <Route path="/hrm/employee-certifications" element={<EmployeeCertificationsPage />} />
        <Route path="/hrm/employee-history" element={<EmployeeHistoryPage />} />
        <Route path="/hrm/reporting" element={<ReportingPage />} />
        <Route path="/hrm/attendance" element={<AttendancePage />} />
        <Route path="/hrm/leave-management" element={<LeaveManagementPage />} />
        <Route path="/hrm/shifts" element={<ShiftsPage />} />
        <Route path="/hrm/payroll" element={<PayrollPage />} />
        <Route path="/hrm/compliance" element={<IndianCompliancePage />} />
        <Route path="/hrm/recruitment" element={<RecruitmentPage />} />
        <Route path="/hrm/onboarding" element={<OnboardingPage />} />
        <Route path="/hrm/performance" element={<PerformancePage />} />
        <Route path="/hrm/expenses" element={<ExpensesPage />} />
        <Route path="/hrm/assets" element={<AssetsPage />} />
        <Route path="/hrm/training" element={<TrainingPage />} />
        <Route path="/hrm/maternity" element={<MaternityPage />} />
        <Route path="/hrm/posh" element={<PoshCompliancePage />} />
        <Route path="/hrm/exits" element={<ExitsFnfPage />} />
        <Route path="/hrm/helpdesk" element={<HelpdeskPage />} />
        <Route path="/hrm/reports" element={<ReportsPage />} />

        {/* Inventory Management Module Routes (Phase 1 Live + Phase 2-6 Structured Routes) */}
        <Route path="/inventory" element={<InventoryDashboardPage />} />
        <Route path="/inventory/dashboard" element={<InventoryDashboardPage />} />
        <Route path="/inventory/products" element={<ProductsPage />} />
        <Route path="/inventory/categories" element={<CategoriesPage />} />
        <Route path="/inventory/brands" element={<BrandsPage />} />
        <Route path="/inventory/units" element={<UnitsPage />} />
        <Route path="/inventory/warehouses" element={<WarehousesPage />} />
        <Route path="/inventory/warehouse-locations" element={<WarehouseLocationsPage />} />
        <Route path="/inventory/suppliers" element={<SuppliersPage />} />
        <Route path="/inventory/customers" element={<CustomersPage />} />
        <Route path="/inventory/settings" element={<InventorySettingsPage />} />

        <Route path="/inventory/purchase-requisitions" element={<PurchaseRequisitionsPage />} />
        <Route path="/inventory/purchase-orders" element={<PurchaseOrdersPage />} />
        <Route path="/inventory/goods-receipts" element={<GoodsReceiptsPage />} />
        <Route path="/inventory/purchase-invoices" element={<PurchaseInvoicesPage />} />
        <Route path="/inventory/purchase-returns" element={<PurchaseReturnsPage />} />
        <Route path="/inventory/sales-orders" element={<SalesOrdersPage />} />
        <Route path="/inventory/delivery-challans" element={<DeliveryChallansPage />} />
        <Route path="/inventory/sales-invoices" element={<SalesInvoicesPage />} />
        <Route path="/inventory/sales-returns" element={<SalesReturnsPage />} />
        <Route path="/inventory/stock-overview" element={<StockOverviewPage />} />
        <Route path="/inventory/stock-inward" element={<StockInwardPage />} />
        <Route path="/inventory/stock-outward" element={<StockOutwardPage />} />
        <Route path="/inventory/stock-transfers" element={<StockTransfersPage />} />
        <Route path="/inventory/stock-adjustments" element={<StockAdjustmentsPage />} />
        <Route path="/inventory/stock-ledger" element={<StockLedgerPage />} />
        <Route path="/inventory/stock-reservations" element={<StockReservationsPage />} />
        <Route path="/inventory/batches-serials" element={<BatchesSerialsValuationPage />} />
        <Route path="/inventory/reports" element={<InventoryReportsPage />} />

        {/* Finance & Accounting Module Routes (Phase 1 Accounting Foundation + Phase 2-7 Structured Routes) */}
        <Route path="/finance" element={<FinanceDashboardPage />} />
        <Route path="/finance/dashboard" element={<FinanceDashboardPage />} />
        <Route path="/finance/coa" element={<ChartOfAccountsPage />} />
        <Route path="/finance/cost-centres" element={<CostCentresPage />} />
        <Route path="/finance/opening-balances" element={<OpeningBalancesPage />} />
        <Route path="/finance/journals" element={<JournalEntriesPage />} />
        <Route path="/finance/vouchers/payment" element={<VouchersPage voucherType="PAYMENT" />} />
        <Route path="/finance/vouchers/receipt" element={<VouchersPage voucherType="RECEIPT" />} />
        <Route path="/finance/vouchers/contra" element={<VouchersPage voucherType="CONTRA" />} />
        <Route path="/finance/vouchers/debit-notes" element={<VouchersPage voucherType="DEBIT_NOTE" />} />
        <Route path="/finance/vouchers/credit-notes" element={<VouchersPage voucherType="CREDIT_NOTE" />} />
        <Route path="/finance/general-ledger" element={<GeneralLedgerPage />} />
        <Route path="/finance/trial-balance" element={<TrialBalancePage />} />
        <Route path="/finance/settings" element={<FinanceSettingsPage />} />

        <Route path="/finance/ap/outstanding" element={<AccountsPayablePage initialTab="outstanding" />} />
        <Route path="/finance/ap/invoices" element={<AccountsPayablePage initialTab="invoices" />} />
        <Route path="/finance/ap/payments" element={<AccountsPayablePage initialTab="payments" />} />
        <Route path="/finance/ap/advances" element={<AccountsPayablePage initialTab="advances" />} />
        <Route path="/finance/ap/allocations" element={<AccountsPayablePage initialTab="allocations" />} />
        <Route path="/finance/ap/credit-notes" element={<AccountsPayablePage initialTab="credit-notes" />} />
        <Route path="/finance/ap/ageing" element={<AccountsPayablePage initialTab="ageing" />} />
        <Route path="/finance/ap/*" element={<AccountsPayablePage initialTab="outstanding" />} />

        <Route path="/finance/ar/outstanding" element={<AccountsReceivablePage initialTab="outstanding" />} />
        <Route path="/finance/ar/invoices" element={<AccountsReceivablePage initialTab="invoices" />} />
        <Route path="/finance/ar/receipts" element={<AccountsReceivablePage initialTab="receipts" />} />
        <Route path="/finance/ar/advances" element={<AccountsReceivablePage initialTab="advances" />} />
        <Route path="/finance/ar/allocations" element={<AccountsReceivablePage initialTab="allocations" />} />
        <Route path="/finance/ar/credit-notes" element={<AccountsReceivablePage initialTab="credit-notes" />} />
        <Route path="/finance/ar/ageing" element={<AccountsReceivablePage initialTab="ageing" />} />
        <Route path="/finance/ar/*" element={<AccountsReceivablePage initialTab="outstanding" />} />
        <Route path="/finance/banking/accounts" element={<BankingCashPage initialTab="accounts" />} />
        <Route path="/finance/banking/cash" element={<BankingCashPage initialTab="cash" />} />
        <Route path="/finance/banking/transactions" element={<BankingCashPage initialTab="transactions" />} />
        <Route path="/finance/banking/reconciliation" element={<BankingCashPage initialTab="reconciliation" />} />
        <Route path="/finance/banking/cheques" element={<BankingCashPage initialTab="cheques" />} />
        <Route path="/finance/banking/deposits" element={<BankingCashPage initialTab="deposits" />} />
        <Route path="/finance/banking/withdrawals" element={<BankingCashPage initialTab="withdrawals" />} />
        <Route path="/finance/banking/charges" element={<BankingCashPage initialTab="charges" />} />
        <Route path="/finance/banking/cash-flow" element={<BankingCashPage initialTab="cash-flow" />} />
        <Route path="/finance/banking/*" element={<BankingCashPage initialTab="accounts" />} />
        <Route path="/finance/gst" element={<GstManagementPage initialTab="dashboard" />} />
        <Route path="/finance/gst/dashboard" element={<GstManagementPage initialTab="dashboard" />} />
        <Route path="/finance/gst/config" element={<GstManagementPage initialTab="config" />} />
        <Route path="/finance/gst/input" element={<GstManagementPage initialTab="input" />} />
        <Route path="/finance/gst/output" element={<GstManagementPage initialTab="output" />} />
        <Route path="/finance/gst/itc" element={<GstManagementPage initialTab="itc" />} />
        <Route path="/finance/gst/reconciliation" element={<GstManagementPage initialTab="reconciliation" />} />
        <Route path="/finance/gst/gstr1" element={<GstManagementPage initialTab="gstr1" />} />
        <Route path="/finance/gst/gstr3b" element={<GstManagementPage initialTab="gstr3b" />} />
        <Route path="/finance/gst/gstr2b" element={<GstManagementPage initialTab="gstr2b" />} />
        <Route path="/finance/gst/e-invoice" element={<GstManagementPage initialTab="e-invoice" />} />
        <Route path="/finance/gst/e-way-bill" element={<GstManagementPage initialTab="e-way-bill" />} />
        <Route path="/finance/gst/reports" element={<GstManagementPage initialTab="reports" />} />
        <Route path="/finance/tds" element={<TdsTcsPage initialTab="config" />} />
        <Route path="/finance/tds/config" element={<TdsTcsPage initialTab="config" />} />
        <Route path="/finance/tds/payable" element={<TdsTcsPage initialTab="payable" />} />
        <Route path="/finance/tds/receivable" element={<TdsTcsPage initialTab="receivable" />} />
        <Route path="/finance/tds/transactions" element={<TdsTcsPage initialTab="transactions" />} />
        <Route path="/finance/tds/challans" element={<TdsTcsPage initialTab="challans" />} />
        <Route path="/finance/tds/returns" element={<TdsTcsPage initialTab="returns" />} />
        <Route path="/finance/tds/certificates" element={<TdsTcsPage initialTab="certificates" />} />
        <Route path="/finance/tcs" element={<TdsTcsPage initialTab="tcs" />} />
        <Route path="/finance/tds/reports" element={<TdsTcsPage initialTab="reports" />} />
        <Route path="/finance/expenses" element={<ExpenseManagementPage initialTab="entries" />} />
        <Route path="/finance/expenses/categories" element={<ExpenseManagementPage initialTab="categories" />} />
        <Route path="/finance/expenses/entries" element={<ExpenseManagementPage initialTab="entries" />} />
        <Route path="/finance/expenses/claims" element={<ExpenseManagementPage initialTab="claims" />} />
        <Route path="/finance/expenses/approvals" element={<ExpenseManagementPage initialTab="approvals" />} />
        <Route path="/finance/expenses/reimbursements" element={<ExpenseManagementPage initialTab="reimbursements" />} />
        <Route path="/finance/expenses/travel" element={<ExpenseManagementPage initialTab="travel" />} />
        <Route path="/finance/expenses/recurring" element={<ExpenseManagementPage initialTab="recurring" />} />
        <Route path="/finance/expenses/reports" element={<ExpenseManagementPage initialTab="reports" />} />
        <Route path="/finance/assets" element={<FixedAssetsPage initialTab="register" />} />
        <Route path="/finance/assets/register" element={<FixedAssetsPage initialTab="register" />} />
        <Route path="/finance/assets/categories" element={<FixedAssetsPage initialTab="categories" />} />
        <Route path="/finance/assets/acquisition" element={<FixedAssetsPage initialTab="acquisition" />} />
        <Route path="/finance/assets/allocation" element={<FixedAssetsPage initialTab="allocation" />} />
        <Route path="/finance/assets/depreciation" element={<FixedAssetsPage initialTab="depreciation" />} />
        <Route path="/finance/assets/transfer" element={<FixedAssetsPage initialTab="transfer" />} />
        <Route path="/finance/assets/disposal" element={<FixedAssetsPage initialTab="disposal" />} />
        <Route path="/finance/assets/reports" element={<FixedAssetsPage initialTab="reports" />} />
        <Route path="/finance/budgets" element={<BudgetsPage initialTab="annual" />} />
        <Route path="/finance/budgets/annual" element={<BudgetsPage initialTab="annual" />} />
        <Route path="/finance/budgets/department" element={<BudgetsPage initialTab="department" />} />
        <Route path="/finance/budgets/branch" element={<BudgetsPage initialTab="branch" />} />
        <Route path="/finance/budgets/allocation" element={<BudgetsPage initialTab="allocation" />} />
        <Route path="/finance/budgets/approval" element={<BudgetsPage initialTab="approval" />} />
        <Route path="/finance/budgets/variance" element={<BudgetsPage initialTab="variance" />} />
        <Route path="/finance/integrations" element={<IntegrationsPage initialTab="payroll" />} />
        <Route path="/finance/integrations/payroll" element={<IntegrationsPage initialTab="payroll" />} />
        <Route path="/finance/integrations/inventory" element={<IntegrationsPage initialTab="inventory" />} />
        <Route path="/finance/integrations/valuation" element={<IntegrationsPage initialTab="valuation" />} />
        <Route path="/finance/integrations/crm" element={<IntegrationsPage initialTab="crm" />} />
        <Route path="/finance/reports" element={<FinancialReportsPage initialTab="pnl" />} />
        <Route path="/finance/reports/pnl" element={<FinancialReportsPage initialTab="pnl" />} />
        <Route path="/finance/reports/balance-sheet" element={<FinancialReportsPage initialTab="balance-sheet" />} />
        <Route path="/finance/reports/cash-flow" element={<FinancialReportsPage initialTab="cash-flow" />} />
        <Route path="/finance/reports/registers" element={<FinancialReportsPage initialTab="registers" />} />
        <Route path="/finance/reports/ap" element={<FinancialReportsPage initialTab="ap" />} />
        <Route path="/finance/reports/ar" element={<FinancialReportsPage initialTab="ar" />} />
        <Route path="/finance/reports/gst" element={<FinancialReportsPage initialTab="gst" />} />
        <Route path="/finance/reports/tds" element={<FinancialReportsPage initialTab="tds" />} />
        <Route path="/finance/reports/expenses" element={<FinancialReportsPage initialTab="expenses" />} />
        <Route path="/finance/reports/brs" element={<FinancialReportsPage initialTab="brs" />} />
        <Route path="/finance/reports/assets" element={<FinancialReportsPage initialTab="assets" />} />
        <Route path="/finance/reports/*" element={<FinancialReportsPage initialTab="pnl" />} />

        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/sessions" element={<SessionManagementPage />} />
      </Route>

      {/* Fallback 404 Route */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </>
  );
}

export default App;
