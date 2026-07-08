import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import AssessPage from './pages/AssessPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import FundersPage from './pages/FundersPage.jsx';
import { LayoutDashboard, History, Settings, Globe } from 'lucide-react';

const navItems = [
  { to: '/assess', label: 'Assess', icon: LayoutDashboard },
  { to: '/funders', label: 'Funders', icon: Globe },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <NavLink to="/assess" className="flex items-center gap-3">
            <img
              src="/peas-logo.png"
              alt="PEAS — Promoting Equality in African Schools"
              className="h-9 w-auto"
            />
            <span className="hidden sm:flex items-center gap-3">
              <span className="h-6 w-px bg-gray-200" aria-hidden="true" />
              <span className="text-peas-dark font-semibold tracking-tight text-lg">
                Fit Assessor
              </span>
            </span>
          </NavLink>
          <nav className="flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-peas-green text-white'
                      : 'text-gray-600 hover:text-peas-dark hover:bg-peas-pale'
                  }`
                }
              >
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8">
        <Routes>
          <Route path="/" element={<Navigate to="/assess" replace />} />
          <Route path="/assess" element={<AssessPage />} />
          <Route path="/funders" element={<FundersPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/:partnerId" element={<SettingsPage />} />
        </Routes>
      </main>

      <footer className="border-t border-gray-200 text-center text-xs text-gray-400 py-3">
        PEAS · Promoting Equality in African Schools · Fit Assessor Prototype
      </footer>
    </div>
  );
}
