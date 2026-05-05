import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/layouts/AppLayout";
import { AdminLayout } from "@/layouts/AdminLayout";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { MembersPage } from "@/pages/MembersPage";
import { MembershipPackagesPage } from "@/pages/MembershipPackagesPage";
import { TrainersPage } from "@/pages/TrainersPage";
import { CheckInsPage } from "@/pages/CheckInsPage";
import { InvoicesPage } from "@/pages/InvoicesPage";
import { SubscriptionsPage } from "@/pages/SubscriptionsPage";
import { ClassSchedulesPage } from "@/pages/ClassSchedulesPage";
import { PtBookingsPage } from "@/pages/PtBookingsPage";
import { UsersPage } from "@/pages/UsersPage";
import { DiscountCodesPage } from "@/pages/DiscountCodesPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { MemberDetailPage } from "@/pages/MemberDetailPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { MySchedulesPage } from "@/pages/MySchedulesPage";
import { MemberGymCheckInPage } from "@/pages/MemberGymCheckInPage";
import { ArticlesPage } from "@/pages/ArticlesPage";
import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import { AdminUsersPage } from "@/pages/admin/AdminUsersPage";
import { AdminMembersPage } from "@/pages/admin/AdminMembersPage";
import { AdminPackagesPage } from "@/pages/admin/AdminPackagesPage";
import { AdminTrainersPage } from "@/pages/admin/AdminTrainersPage";
import { AdminDiscountCodesPage } from "@/pages/admin/AdminDiscountCodesPage";
import { AdminInvoicesPage } from "@/pages/admin/AdminInvoicesPage";
import { AdminSubscriptionsPage } from "@/pages/admin/AdminSubscriptionsPage";
import { AdminCheckInsPage } from "@/pages/admin/AdminCheckInsPage";
import { AdminGroupClassesPage } from "@/pages/admin/AdminGroupClassesPage";
import { AdminClassSchedulesPage } from "@/pages/admin/AdminClassSchedulesPage";
import { AdminPtBookingsPage } from "@/pages/admin/AdminPtBookingsPage";
import { AdminNotificationsPage } from "@/pages/admin/AdminNotificationsPage";
import { AdminArticlesPage } from "@/pages/admin/AdminArticlesPage";
import { AdminAnnouncementsPage } from "@/pages/admin/AdminAnnouncementsPage";
import { PaymentHistoryPage } from "@/pages/PaymentHistoryPage";
import { MemberAccountPage } from "@/pages/MemberAccountPage";
import { MySubscriptionsPage } from "@/pages/MySubscriptionsPage";
import { PaymentVnpayReturnPage } from "@/pages/PaymentVnpayReturnPage";
import { TrainerApprovalsPage } from "@/pages/TrainerApprovalsPage";
import { TrainerGroupClassesPage } from "@/pages/TrainerGroupClassesPage";
import { TrainerStudentsPage } from "@/pages/TrainerStudentsPage";
import { TrainerPackagesPage } from "@/pages/TrainerPackagesPage";
import { TrainerPayrollPage } from "@/pages/TrainerPayrollPage";
import { TrainerSchedulePage } from "@/pages/TrainerSchedulePage";
import { Spin } from "antd";

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function StaffOnly({ children }: { children: React.ReactNode }) {
  const { canAccessStaff } = useAuth();
  if (!canAccessStaff) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AdminOnly({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function MemberOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spin size="large" />;
  if (!user || user.role !== "MEMBER") return <Navigate to="/" replace />;
  return <>{children}</>;
}

function TrainerOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spin size="large" />;
  if (!user || user.role !== "TRAINER") return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/payment/vnpay/return"
        element={
          <Protected>
            <PaymentVnpayReturnPage />
          </Protected>
        }
      />
      <Route
        path="/"
        element={
          <Protected>
            <AppLayout />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route
          path="members"
          element={
            <StaffOnly>
              <MembersPage />
            </StaffOnly>
          }
        />
        <Route
          path="members/:id"
          element={
            <StaffOnly>
              <MemberDetailPage />
            </StaffOnly>
          }
        />
        <Route
          path="account"
          element={
            <MemberOnly>
              <MemberAccountPage />
            </MemberOnly>
          }
        />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="packages" element={<MembershipPackagesPage />} />
        <Route path="trainers" element={<TrainersPage />} />
        <Route
          path="check-ins"
          element={
            <StaffOnly>
              <CheckInsPage />
            </StaffOnly>
          }
        />
        <Route
          path="invoices"
          element={
            <StaffOnly>
              <InvoicesPage />
            </StaffOnly>
          }
        />
        <Route
          path="subscriptions"
          element={
            <StaffOnly>
              <SubscriptionsPage />
            </StaffOnly>
          }
        />
        <Route path="class-schedules" element={<ClassSchedulesPage />} />
        <Route path="pt-bookings" element={<PtBookingsPage />} />
        <Route
          path="articles"
          element={
            <MemberOnly>
              <ArticlesPage />
            </MemberOnly>
          }
        />
        <Route
          path="my-payments"
          element={
            <MemberOnly>
              <PaymentHistoryPage />
            </MemberOnly>
          }
        />
        <Route
          path="my-subscriptions"
          element={
            <MemberOnly>
              <MySubscriptionsPage />
            </MemberOnly>
          }
        />
        <Route
          path="my-schedule"
          element={
            <MemberOnly>
              <MySchedulesPage />
            </MemberOnly>
          }
        />
        <Route
          path="gym-check-in"
          element={
            <MemberOnly>
              <MemberGymCheckInPage />
            </MemberOnly>
          }
        />
        <Route
          path="users"
          element={
            <AdminOnly>
              <UsersPage />
            </AdminOnly>
          }
        />
        <Route
          path="discount-codes"
          element={
            <AdminOnly>
              <DiscountCodesPage />
            </AdminOnly>
          }
        />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route
          path="trainer/schedule"
          element={
            <TrainerOnly>
              <TrainerSchedulePage />
            </TrainerOnly>
          }
        />
        <Route
          path="trainer/approvals"
          element={
            <TrainerOnly>
              <TrainerApprovalsPage />
            </TrainerOnly>
          }
        />
        <Route
          path="trainer/group-classes"
          element={
            <TrainerOnly>
              <TrainerGroupClassesPage />
            </TrainerOnly>
          }
        />
        <Route
          path="trainer/students"
          element={
            <TrainerOnly>
              <TrainerStudentsPage />
            </TrainerOnly>
          }
        />
        <Route
          path="trainer/packages"
          element={
            <TrainerOnly>
              <TrainerPackagesPage />
            </TrainerOnly>
          }
        />
        <Route
          path="trainer/payroll"
          element={
            <TrainerOnly>
              <TrainerPayrollPage />
            </TrainerOnly>
          }
        />
      </Route>

      <Route
        path="/admin"
        element={
          <Protected>
            <AdminOnly>
              <AdminLayout />
            </AdminOnly>
          </Protected>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="members" element={<AdminMembersPage />} />
        <Route path="members/:id" element={<MemberDetailPage />} />
        <Route path="packages" element={<AdminPackagesPage />} />
        <Route path="trainers" element={<AdminTrainersPage />} />
        <Route path="discount-codes" element={<AdminDiscountCodesPage />} />
        <Route path="invoices" element={<AdminInvoicesPage />} />
        <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
        <Route path="check-ins" element={<AdminCheckInsPage />} />
        <Route path="group-classes" element={<AdminGroupClassesPage />} />
        <Route path="class-schedules" element={<AdminClassSchedulesPage />} />
        <Route path="pt-bookings" element={<AdminPtBookingsPage />} />
        <Route path="notifications" element={<AdminNotificationsPage />} />
        <Route path="articles" element={<AdminArticlesPage />} />
        <Route path="announcements" element={<AdminAnnouncementsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
