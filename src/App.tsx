import { Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { SiteShell } from "./components";
import {
  AdminPage, DashboardPage, ImpactPage, LandingPage, ListingDetailPage,
  ListingFormPage, LoginPage, MarketplacePage, MatchesPage, NotFoundPage,
  NotificationsPage, ProfilePage, RegisterPage, RequestsPage, SavedPage,
  ScorePage, SemesterSwitchPage, VerificationPage, WantBoardPage, WantFormPage,
} from "./pages";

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
      <Routes>
        <Route element={<SiteShell />}>
          <Route index element={<LandingPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="verify" element={<VerificationPage />} />
          <Route path="marketplace" element={<MarketplacePage />} />
          <Route path="listing/:id" element={<ListingDetailPage />} />
          <Route path="listings/new" element={<ListingFormPage />} />
          <Route path="listings/:id/edit" element={<ListingFormPage />} />
          <Route path="want-board" element={<WantBoardPage />} />
          <Route path="want-board/new" element={<WantFormPage />} />
          <Route path="matches" element={<MatchesPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="requests" element={<RequestsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="score" element={<ScorePage />} />
          <Route path="semester-switch" element={<SemesterSwitchPage />} />
          <Route path="impact" element={<ImpactPage />} />
          <Route path="admin" element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
