import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AdminProvider } from "@/contexts/AdminContext";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";

import { LoginPage } from "@/pages/auth/LoginPage";
import { DashboardPage } from "@/pages/dashboard/DashboardPage";
import { ClientsPage } from "@/pages/clients/ClientsPage";
import { ClientDetailPage } from "@/pages/clients/ClientDetailPage";
import { ArtisansPage } from "@/pages/artisans/ArtisansPage";
import { ArtisanDetailPage } from "@/pages/artisans/ArtisanDetailPage";
import { CertificationPage } from "@/pages/certification/CertificationPage";
import { ReportsPage } from "@/pages/reports/ReportsPage";
import { DisputesPage } from "@/pages/disputes/DisputesPage";
import { SupportPage } from "@/pages/support/SupportPage";
import { CategoriesPage } from "@/pages/categories/CategoriesPage";
import { NotificationsPage } from "@/pages/notifications/NotificationsPage";
import { AdminsPage } from "@/pages/admins/AdminsPage";
import { AuditPage } from "@/pages/audit/AuditPage";
import { StatisticsPage } from "@/pages/statistics/StatisticsPage";
import { GeographyPage } from "@/pages/geography/GeographyPage";
import { BookingsPage } from "@/pages/bookings/BookingsPage";
import { InterventionDetailPage } from "@/pages/bookings/InterventionDetailPage";
import { CommunicationsPage } from "@/pages/communications/CommunicationsPage";
import { QualityPage } from "@/pages/quality/QualityPage";

export function App() {
  return (
    <AdminProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route path="/dashboard" element={
            <ProtectedRoute><DashboardPage /></ProtectedRoute>
          } />

          <Route path="/clients" element={
            <ProtectedRoute permission="users.read"><ClientsPage /></ProtectedRoute>
          } />
          <Route path="/clients/:id" element={
            <ProtectedRoute permission="users.read"><ClientDetailPage /></ProtectedRoute>
          } />

          <Route path="/artisans" element={
            <ProtectedRoute permission="artisans.read"><ArtisansPage /></ProtectedRoute>
          } />
          <Route path="/artisans/:id" element={
            <ProtectedRoute permission="artisans.read"><ArtisanDetailPage /></ProtectedRoute>
          } />

          <Route path="/certification" element={
            <ProtectedRoute permission="artisans.verify"><CertificationPage /></ProtectedRoute>
          } />

          <Route path="/reports" element={
            <ProtectedRoute permission="reports.manage"><ReportsPage /></ProtectedRoute>
          } />

          <Route path="/disputes" element={
            <ProtectedRoute permission="disputes.manage"><DisputesPage /></ProtectedRoute>
          } />

          <Route path="/support" element={
            <ProtectedRoute permission="disputes.manage"><SupportPage /></ProtectedRoute>
          } />

          <Route path="/categories" element={
            <ProtectedRoute permission="categories.manage"><CategoriesPage /></ProtectedRoute>
          } />

          <Route path="/notifications" element={
            <ProtectedRoute><NotificationsPage /></ProtectedRoute>
          } />

          <Route path="/admins" element={
            <ProtectedRoute permission="admins.manage"><AdminsPage /></ProtectedRoute>
          } />

          <Route path="/audit" element={
            <ProtectedRoute permission="audit.read"><AuditPage /></ProtectedRoute>
          } />

          <Route path="/statistics" element={
            <ProtectedRoute permission="analytics.read"><StatisticsPage /></ProtectedRoute>
          } />

          <Route path="/geography" element={
            <ProtectedRoute permission="categories.manage"><GeographyPage /></ProtectedRoute>
          } />

          <Route path="/bookings" element={
            <ProtectedRoute permission="bookings.read"><BookingsPage /></ProtectedRoute>
          } />
          <Route path="/bookings/:id" element={
            <ProtectedRoute permission="bookings.read"><InterventionDetailPage /></ProtectedRoute>
          } />

          <Route path="/communications" element={
            <ProtectedRoute permission="reports.manage"><CommunicationsPage /></ProtectedRoute>
          } />

          <Route path="/quality" element={
            <ProtectedRoute permission="reports.manage"><QualityPage /></ProtectedRoute>
          } />

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AdminProvider>
  );
}
