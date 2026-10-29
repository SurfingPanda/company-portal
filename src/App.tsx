import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { UserAdministrationLayout } from '@/components/admin/UserAdministrationLayout'
import UsersListPage from '@/pages/admin/users/UsersListPage'
import UserCreatePage from '@/pages/admin/users/UserCreatePage'
import UserDetailPage from '@/pages/admin/users/UserDetailPage'
import UserEditPage from '@/pages/admin/users/UserEditPage'
import { AccessEditPage, AccessListPage } from '@/pages/admin/users/UserAccessPages'
import AccessTemplatesPage from '@/pages/admin/users/AccessTemplatesPage'
import { PortalPreferencesProvider } from '@/context/PortalPreferencesContext'
import { AuthProvider } from '@/context/AuthContext'
import { NotificationProvider } from '@/context/NotificationContext'
import AnnouncementDetailPage from '@/pages/announcements/AnnouncementDetailPage'
import AnnouncementsPage from '@/pages/announcements/AnnouncementsPage'
import CreateAnnouncementPage from '@/pages/announcements/CreateAnnouncementPage'
import HelpdeskPage from '@/pages/helpdesk/HelpdeskPage'
import KnowledgeBaseArticlePage from '@/pages/helpdesk/KnowledgeBaseArticlePage'
import KnowledgeBasePage from '@/pages/helpdesk/KnowledgeBasePage'
import NewTicketPage from '@/pages/helpdesk/NewTicketPage'
import TicketDetailPage from '@/pages/helpdesk/TicketDetailPage'
import TicketsPage from '@/pages/helpdesk/TicketsPage'
import AccountSettingsPage from '@/pages/account/AccountSettingsPage'
import EditProfilePage from '@/pages/profile/EditProfilePage'
import ProfilePage from '@/pages/profile/ProfilePage'
import { documentCategories } from '@/data/documentCategories'
import NotificationsPage from '@/pages/notifications/NotificationsPage'
import { placeholderRoutes } from '@/data/pages'
import CalendarPage from '@/pages/calendar/CalendarPage'
import EventDetailPage from '@/pages/calendar/EventDetailPage'
import CompanyDepartments from '@/pages/company/CompanyDepartments'
import CompanyHistory from '@/pages/company/CompanyHistory'
import CompanyLeadership from '@/pages/company/CompanyLeadership'
import CompanyLocations from '@/pages/company/CompanyLocations'
import CompanyOverview from '@/pages/company/CompanyOverview'
import EditCompanyPage from '@/pages/company/EditCompanyPage'
import ManageLeadershipPage from '@/pages/company/ManageLeadershipPage'
import LeadershipProfilePage from '@/pages/company/LeadershipProfilePage'
import Directory from '@/pages/Directory'
import DocumentCategoryPage from '@/pages/documents/DocumentCategoryPage'
import DocumentDetailPage from '@/pages/documents/DocumentDetailPage'
import DocumentsPage from '@/pages/documents/DocumentsPage'
import CreateDocumentPage from '@/pages/documents/CreateDocumentPage'
import EmployeeProfile from '@/pages/EmployeeProfile'
import Home from '@/pages/Home'
import NotFound from '@/pages/NotFound'
import FormDetailPage from '@/pages/forms/FormDetailPage'
import FormsPage from '@/pages/forms/FormsPage'
import PlaceholderPage from '@/pages/PlaceholderPage'
import RequestDetailPage from '@/pages/requests/RequestDetailPage'
import RequestsPage from '@/pages/requests/RequestsPage'
import HRHomePage from '@/pages/hr/HRHomePage'
import LoginPage from '@/pages/auth/LoginPage'
import SetPasswordPage from '@/pages/auth/SetPasswordPage'
import { ApiAuthHandlers } from '@/auth/ApiAuthHandlers'
import { PreferencesSync } from '@/components/settings/PreferencesSync'
import { ProtectedRoute, PublicOnlyRoute } from '@/auth/RouteGuards'
import CompanyOrganization from '@/pages/company/CompanyOrganization'
import PersonalInfoPage from '@/pages/profile/PersonalInfoPage'
import PoliciesPage from '@/pages/policies/PoliciesPage'
import CreatePolicyPage from '@/pages/policies/CreatePolicyPage'
import PolicyDetailPage from '@/pages/policies/PolicyDetailPage'
import OnboardingPage from '@/pages/onboarding/OnboardingPage'
import Unauthorized from '@/pages/Unauthorized'
import ResourcesPage from '@/pages/resources/ResourcesPage'
import SearchPage from '@/pages/search/SearchPage'
import HRResourcesPage from '@/pages/resources/HRResourcesPage'
import ITResourcesPage from '@/pages/resources/ITResourcesPage'
import CompanyResourcesPage from '@/pages/resources/CompanyResourcesPage'
import ResourceFAQPage from '@/pages/resources/ResourceFAQPage'
import BenefitsPage from '@/pages/benefits/BenefitsPage'
import BenefitDetailPage from '@/pages/benefits/BenefitDetailPage'
import BenefitsFAQPage from '@/pages/benefits/BenefitsFAQPage'
import BenefitsResourcesPage from '@/pages/benefits/BenefitsResourcesPage'
import RecruitmentHomePage from '@/pages/recruitment/RecruitmentHomePage'
import JobsPage from '@/pages/recruitment/JobsPage'
import JobDetailPage from '@/pages/recruitment/JobDetailPage'
import ApplyPage from '@/pages/recruitment/ApplyPage'
import ReferralPage from '@/pages/recruitment/ReferralPage'
import ApplicationsPage from '@/pages/recruitment/ApplicationsPage'
import ApplicationDetailPage from '@/pages/recruitment/ApplicationDetailPage'
import HRHubServicesPage from '@/pages/hr/HRServicesPage'
import LeavePage from '@/pages/hr/LeavePage'
import LeaveRequestPage from '@/pages/hr/LeaveRequestPage'
import LeaveRequestsPage from '@/pages/hr/LeaveRequestsPage'
import LeaveRequestDetailPage from '@/pages/hr/LeaveRequestDetailPage'

export default function App() {
  return (
    <BrowserRouter>
      <PortalPreferencesProvider>
      <AuthProvider>
      <NotificationProvider>
      <ApiAuthHandlers />
      <PreferencesSync />
      <Routes>
        {/* Public, standalone page: no portal navigation. */}
        <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
        <Route path="/set-password" element={<SetPasswordPage />} />
        {/* Everything below requires a signed-in employee (including unknown paths). */}
        <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<AppLayout />}>
          <Route path="/user-administration" element={<UserAdministrationLayout />}>
            <Route index element={<UsersListPage />} />
            <Route path="create" element={<UserCreatePage />} />
            <Route path="access" element={<AccessListPage />} />
            <Route path="access/templates" element={<AccessTemplatesPage />} />
            <Route path="access/:userId" element={<AccessEditPage />} />
            <Route path=":userId" element={<UserDetailPage />} />
            <Route path=":userId/edit" element={<UserEditPage />} />
          </Route>
          <Route index element={<Home />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/helpdesk" element={<HelpdeskPage />} />
          <Route path="/helpdesk/new" element={<NewTicketPage />} />
          <Route path="/helpdesk/tickets" element={<TicketsPage />} />
          <Route path="/helpdesk/tickets/:ticketId" element={<TicketDetailPage />} />
          <Route path="/helpdesk/knowledge-base" element={<KnowledgeBasePage />} />
          <Route path="/helpdesk/knowledge-base/:articleId" element={<KnowledgeBaseArticlePage />} />
          <Route path="/hr" element={<HRHomePage />} />
          <Route path="/hr/services" element={<HRHubServicesPage />} />
          <Route path="/hr/leave" element={<LeavePage />} />
          <Route path="/hr/leave/request" element={<LeaveRequestPage />} />
          <Route path="/hr/leave/requests" element={<LeaveRequestsPage />} />
          <Route path="/hr/leave/requests/:requestId" element={<LeaveRequestDetailPage />} />
          <Route path="/hr/benefits" element={<Navigate to="/benefits" replace />} />
          <Route path="/benefits" element={<BenefitsPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/resources/hr" element={<HRResourcesPage />} />
          <Route path="/resources/it" element={<ITResourcesPage />} />
          <Route path="/resources/company" element={<CompanyResourcesPage />} />
          <Route path="/resources/faq" element={<ResourceFAQPage />} />
          <Route path="/benefits/faq" element={<BenefitsFAQPage />} />
          <Route path="/benefits/resources" element={<BenefitsResourcesPage />} />
          <Route path="/benefits/:benefitId" element={<BenefitDetailPage />} />
          <Route path="/recruitment" element={<RecruitmentHomePage />} />
          <Route path="/recruitment/jobs" element={<JobsPage />} />
          <Route path="/recruitment/jobs/:jobId" element={<JobDetailPage />} />
          <Route path="/recruitment/apply/:jobId" element={<ApplyPage />} />
          <Route path="/recruitment/referral/:jobId" element={<ReferralPage />} />
          <Route path="/recruitment/applications" element={<ApplicationsPage />} />
          <Route path="/recruitment/applications/:applicationId" element={<ApplicationDetailPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/announcements/create" element={<CreateAnnouncementPage />} />
          <Route path="/announcements/:announcementId" element={<AnnouncementDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/edit" element={<EditProfilePage />} />
          <Route path="/account/settings" element={<AccountSettingsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/forms" element={<FormsPage />} />
          <Route path="/forms/:formId" element={<FormDetailPage />} />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/requests/:requestId" element={<RequestDetailPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/calendar/:eventId" element={<EventDetailPage />} />
          <Route path="/company" element={<CompanyOverview />} />
          <Route path="/company/edit" element={<EditCompanyPage />} />
          <Route path="/company/history" element={<CompanyHistory />} />
          <Route path="/company/leadership" element={<CompanyLeadership />} />
          <Route path="/company/leadership/manage" element={<ManageLeadershipPage />} />
          <Route path="/company/leadership/manage/create" element={<LeadershipProfilePage />} />
          <Route path="/company/leadership/manage/:leaderId/edit" element={<LeadershipProfilePage />} />
          <Route path="/company/departments" element={<CompanyDepartments />} />
          <Route path="/company/organization" element={<CompanyOrganization />} />
          <Route path="/company/locations" element={<CompanyLocations />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/documents/create" element={<CreateDocumentPage />} />
          {documentCategories
            .filter((c) => !c.href.includes('?'))
            .map((c) => (
              <Route key={c.id} path={c.href} element={<DocumentCategoryPage category={c.id} />} />
            ))}
          <Route path="/documents/:documentId" element={<DocumentDetailPage />} />
          <Route path="/profile/personal" element={<PersonalInfoPage />} />
          <Route path="/policies" element={<PoliciesPage />} />
          <Route path="/policies/create" element={<CreatePolicyPage />} />
          <Route path="/policies/:policyId" element={<PolicyDetailPage />} />
          <Route path="/directory" element={<Directory />} />
          <Route path="/directory/:employeeId" element={<EmployeeProfile />} />
          {placeholderRoutes.map(({ path, ...page }) => (
            <Route key={path} path={path} element={<PlaceholderPage {...page} />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
        </Route>
      </Routes>
      </NotificationProvider>
      </AuthProvider>
      </PortalPreferencesProvider>
    </BrowserRouter>
  )
}
