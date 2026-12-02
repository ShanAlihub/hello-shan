import { useCallback, useEffect, useState } from 'react';
import { HashRouter, Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { claimInboundReferral } from './lib/store';
import { FloatingMic } from './components/FloatingMic';
import {
  DashboardIcon,
  GiftIcon,
  HomeIcon,
  SettingsIcon,
  ShieldIcon,
} from './components/Icons';
import { Logo } from './components/Logo';
import { Splash } from './components/Splash';
import { AdminLogin } from './pages/AdminLogin';
import { AdminPanel } from './pages/AdminPanel';
import { Dashboard } from './pages/Dashboard';
import { Home } from './pages/Home';
import { Loop } from './pages/Loop';
import { Pricing } from './pages/Pricing';
import { Settings } from './pages/Settings';
import { UserLogin } from './pages/UserLogin';

const SPLASH_SEEN_KEY = 'hello_shan_splash_seen';

function hasSeenSplash(): boolean {
  try {
    return window.sessionStorage.getItem(SPLASH_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSplashSeen(): void {
  try {
    window.sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

function TopNav() {
  const navClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? 'nav-icon-btn active' : 'nav-icon-btn';

  return (
    <header className="top-nav">
      <Link to="/" className="brand-link">
        <Logo size="small" />
        <span>Hello Shan</span>
      </Link>

      <nav className="nav-actions" aria-label="Main navigation">
        <NavLink to="/" end className={navClass} aria-label="Home" title="Home">
          <HomeIcon size={19} />
        </NavLink>
        <NavLink
          to="/dashboard"
          className={navClass}
          aria-label="Dashboard"
          title="Dashboard"
        >
          <DashboardIcon size={19} />
        </NavLink>
        <NavLink
          to="/loop"
          className={({ isActive }) =>
            isActive ? 'nav-pill-btn active' : 'nav-pill-btn'
          }
          title="Invite & Earn"
        >
          <GiftIcon size={15} />
          <span className="nav-pill-label-full">Invite &amp; Earn</span>
          <span className="nav-pill-label-short">Earn</span>
        </NavLink>
        <NavLink
          to="/settings"
          className={navClass}
          aria-label="Settings"
          title="Settings"
        >
          <SettingsIcon size={19} />
        </NavLink>
        <NavLink
          to="/admin"
          className={navClass}
          aria-label="Admin"
          title="Admin"
        >
          <ShieldIcon size={19} />
        </NavLink>
      </nav>
    </header>
  );
}

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => !hasSeenSplash());

  useEffect(() => {
    claimInboundReferral(window.location.hash);
  }, []);

  const handleDismissSplash = useCallback(() => {
    markSplashSeen();
    setShowSplash(false);
  }, []);

  if (showSplash) {
    return <Splash onStart={handleDismissSplash} />;
  }

  return (
    <HashRouter>
      <div className="app-backdrop">
        <div className="app-shell">
          <TopNav />
          <main className="page-content">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/loop" element={<Loop />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/login" element={<UserLogin />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminPanel />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <FloatingMic />
        </div>
      </div>
    </HashRouter>
  );
}

export default App;
