import React, { useState } from 'react';
import { Outlet, Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Search, Hammer, Shield, FileCheck,
  Plug, CreditCard, Users, KeyRound, Settings as SettingsIcon,
  HardDrive, Building2, FileText, LogOut, Menu, X, Sparkles,
} from 'lucide-react';

type NavItem = { name: string; path: string; icon: React.ComponentType<{ className?: string }>; permission?: string };

const Layout: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isSuperAdmin = user?.role === 'superadmin';

  const filterPerm = (items: NavItem[]) =>
    items.filter(i => !i.permission || hasPermission(i.permission));

  const productNav: NavItem[] = [
    { name: 'Dashboard',  path: '/',           icon: LayoutDashboard },
    { name: 'Discover',   path: '/discover',   icon: Search },
    { name: 'Forge',      path: '/forge',      icon: Hammer },
    { name: 'Guard',      path: '/guard',      icon: Shield },
    { name: 'Compliance', path: '/compliance', icon: FileCheck },
  ];

  const crossNav: NavItem[] = filterPerm([
    { name: 'Integrations', path: '/integrations', icon: Plug,       permission: 'integrations:read' },
    { name: 'Billing',      path: '/billing',      icon: CreditCard, permission: 'billing:read' },
  ]);

  const adminNav: NavItem[] = filterPerm([
    { name: 'Users',    path: '/admin/users',    icon: Users,       permission: 'users:read' },
    { name: 'Roles',    path: '/admin/roles',    icon: KeyRound,    permission: 'roles:read' },
    { name: 'Settings', path: '/admin/settings', icon: SettingsIcon },
    { name: 'Backups',  path: '/admin/backups',  icon: HardDrive }, // PRESERVED — módulo de backups
  ]);

  const superAdminNav: NavItem[] = [
    { name: 'Overview',   path: '/superadmin',            icon: LayoutDashboard },
    { name: 'Companies',  path: '/superadmin/companies',  icon: Building2 },
    { name: 'Onboarding', path: '/superadmin/onboarding', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-canvas text-slate-100 font-sans flex">
      {/* ── Sidebar ── */}
      <aside
        className={`
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          fixed inset-y-0 left-0 z-40 w-64
          lg:relative lg:translate-x-0
          transition-transform duration-200
          bg-canvas-elevated border-r border-canvas-border
          flex flex-col
        `}
      >
        {/* Logo */}
        <div className="px-5 py-5 border-b border-canvas-border">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-glow-violet">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-white font-semibold text-lg leading-none">Mythonos</div>
              <div className="text-primary-300/70 text-[10px] tracking-[0.18em] uppercase mt-0.5">AI Security</div>
            </div>
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {!isSuperAdmin && (
            <>
              <NavSection label="Products" items={productNav} onPick={() => setMobileOpen(false)} />
              <NavSection label="Workspace" items={crossNav} onPick={() => setMobileOpen(false)} />
              <NavSection label="Admin" items={adminNav} onPick={() => setMobileOpen(false)} />
            </>
          )}
          {isSuperAdmin && (
            <NavSection label="Super Admin" items={superAdminNav} onPick={() => setMobileOpen(false)} />
          )}
        </nav>

        {/* User footer */}
        <div className="px-3 py-3 border-t border-canvas-border">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-primary-700 text-white flex items-center justify-center text-sm font-semibold">
              {user?.fullName?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-slate-200 text-sm truncate">{user?.fullName || user?.email}</div>
              <div className="text-slate-500 text-xs truncate">{user?.role}</div>
            </div>
            <button
              onClick={logout}
              className="text-slate-400 hover:text-white p-1.5 rounded hover:bg-canvas-raised"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-canvas-border bg-canvas-elevated">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-semibold">Mythonos</span>
          </Link>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 text-slate-300 hover:text-white"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </div>
  );
};

const NavSection: React.FC<{ label: string; items: NavItem[]; onPick: () => void }> = ({ label, items, onPick }) => {
  if (items.length === 0) return null;
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500 px-3 mb-2">{label}</div>
      <ul className="space-y-0.5">
        {items.map(item => (
          <li key={item.path}>
            <NavLink
              to={item.path}
              end={item.path === '/'}
              onClick={onPick}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition
                 ${isActive
                   ? 'bg-primary-700/40 text-white border-l-2 border-primary-500'
                   : 'text-slate-400 hover:bg-canvas-raised hover:text-slate-100'}`
              }
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Layout;
