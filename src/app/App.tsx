import { Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { SiteShell } from "../components";
import { RequireVerifiedStudent } from "./RequireVerifiedStudent";
import {
  AdminPage, ForgotPasswordPage, ImpactPage, LandingPage, LoginPage, MatchesPage, NotFoundPage,
  NotificationsPage, ProfilePage, RegisterPage, ResetPasswordPage, ScorePage, SemesterSwitchPage,
  VerificationPage, WantBoardPage, WantFormPage, WantRequestPage,
} from "../pages";

const MarketplacePage = lazy(async () => ({
  default: (await import("../pages/marketplace")).MarketplacePage,
}));
const ListingDetailPage = lazy(async () => ({
  default: (await import("../pages/marketplace")).ListingDetailPage,
}));
const ListingFormPage = lazy(async () => ({
  default: (await import("../pages/marketplace")).ListingFormPage,
}));
const StudentProfilePage = lazy(async () => ({
  default: (await import("../pages/marketplace")).StudentProfilePage,
}));
const DashboardPage = lazy(async () => ({
  default: (await import("../pages/marketplace")).DashboardPage,
}));
const SavedPage = lazy(async () => ({
  default: (await import("../pages/marketplace")).SavedPage,
}));
const RequestsPage = lazy(async () => ({
  default: (await import("../pages/marketplace")).RequestsPage,
}));

function RouteScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <RouteScrollReset />
      <Suspense fallback={<main className="page-frame container"><p className="async-state" role="status">Loading marketplace…</p></main>}>
      <Routes>
        <Route element={<SiteShell />}>
          <Route index element={<LandingPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="verify" element={<VerificationPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route element={<RequireVerifiedStudent />}>
            <Route path="marketplace" element={<MarketplacePage />} />
            <Route path="listing/:id" element={<ListingDetailPage />} />
            <Route path="students/:id" element={<StudentProfilePage />} />
            <Route path="listings/new" element={<ListingFormPage />} />
            <Route path="listings/:id/edit" element={<ListingFormPage />} />
            <Route path="want-board" element={<WantBoardPage />} />
            <Route path="want-board/new" element={<WantFormPage />} />
            <Route path="want-board/:id" element={<WantRequestPage />} />
            <Route path="want-board/:id/edit" element={<WantFormPage />} />
            <Route path="matches" element={<MatchesPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="saved" element={<SavedPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="score" element={<ScorePage />} />
            <Route path="semester-switch" element={<SemesterSwitchPage />} />
            <Route path="impact" element={<ImpactPage />} />
            <Route path="admin" element={<RequireVerifiedStudent requireAdmin><AdminPage /></RequireVerifiedStudent>} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
