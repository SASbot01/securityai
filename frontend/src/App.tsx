import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Landing from './pages/Landing';
import OnboardingWizard from './pages/OnboardingWizard';
import OnboardingRequests from './pages/OnboardingRequests';

// Mythonos product pages
import MythonosDashboard from './pages/mythonos/Dashboard';
import Discover from './pages/mythonos/Discover';
import Forge from './pages/mythonos/Forge';
import Guard from './pages/mythonos/Guard';
import Compliance from './pages/mythonos/Compliance';

// Preserved infrastructure / admin
import Infrastructure from './pages/Infrastructure';        // ⚠️ contiene BackupTab (módulo backups en producción)
import Integrations from './pages/Integrations';
import Billing from './pages/Billing';
import Settings from './pages/Settings';
import Users from './pages/Users';
import RoleManagement from './pages/RoleManagement';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import Companies from './pages/Companies';
import CompanyDetail from './pages/CompanyDetail';

import Layout from './components/Layout';
import NotificationToast from './components/NotificationToast';
import { useAuth } from './context/AuthContext';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-canvas text-slate-300">
        Loading...
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const App: React.FC = () => {
  return (
    <>
      <NotificationToast />
      <Routes>
        {/* Public */}
        <Route path="/login" element={<Login />} />
        <Route path="/landing" element={<Landing />} />
        <Route path="/onboarding" element={<OnboardingWizard />} />

        {/* Authenticated app */}
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<MythonosDashboard />} />

          {/* Mythonos products */}
          <Route path="discover/*" element={<Discover />} />
          <Route path="forge/*" element={<Forge />} />
          <Route path="guard/*" element={<Guard />} />
          <Route path="compliance" element={<Compliance />} />

          {/* Cross-product */}
          <Route path="integrations" element={<Integrations />} />
          <Route path="billing" element={<Billing />} />

          {/* Admin */}
          <Route path="admin/users" element={<Users />} />
          <Route path="admin/roles" element={<RoleManagement />} />
          <Route path="admin/settings" element={<Settings />} />
          {/* PRESERVED — módulo de backups en producción interna.
              Ver docs-internal/MYTHONOS_LEGACY_BACKUPS.md */}
          <Route path="admin/backups" element={<Infrastructure />} />

          {/* SuperAdmin */}
          <Route path="superadmin" element={<SuperAdminDashboard />} />
          <Route path="superadmin/companies" element={<Companies />} />
          <Route path="superadmin/company/:id" element={<CompanyDetail />} />
          <Route path="superadmin/onboarding" element={<OnboardingRequests />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
};

export default App;
