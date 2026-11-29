import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  GitPullRequest,
  FolderGit2,
  Zap,
  Settings,
  LogOut,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getInitials } from '../../utils/tokenUtils';
import './FloatingSidebar.css';

export const FloatingSidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const currentPath = location.pathname;

  const isDashboard = currentPath === '/dashboard';
  const isPrs = currentPath === '/prs' || currentPath.startsWith('/prs/');
  const isRepos = currentPath === '/repos' || currentPath.startsWith('/repos/') || currentPath.startsWith('/repo-settings');
  const isUsage = currentPath === '/usage';
  const isSettings = currentPath === '/settings';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const initials = getInitials(user?.name, user?.login);

  return (
    <aside className="soigne-sidebar-dock" aria-label="Soigné CI/CD Navigation">
      {/* 1. Brand Logo with Online Status */}
      <div className="sidebar-brand-section">
        <Link to="/dashboard" className="sidebar-brand-btn" aria-label="Soigné Home" title="Soigné CI/CD Daemon">
          <img
            src="/GitHeal_AI_Health_Logo.png"
            alt="Soigné Logo"
            className="sidebar-brand-img"
          />
          <span className="daemon-live-indicator" title="Autonomous CI Daemon Listening" />
        </Link>
        <div className="sidebar-hairline" />
      </div>

      {/* 2. Core Soigné Product Navigation */}
      <nav className="sidebar-nav-group" aria-label="Soigné Core Workflows">
        {/* Dashboard */}
        <Link
          to="/dashboard"
          className={`dock-nav-item ${isDashboard ? 'is-active' : ''}`}
          aria-label="Dashboard Overview"
        >
          <LayoutDashboard size={20} strokeWidth={isDashboard ? 2.2 : 1.8} />
          <span className="dock-tooltip">
            <span className="tooltip-title">Dashboard</span>
            <span className="tooltip-desc">CI failure feed & live triage</span>
          </span>
        </Link>

        {/* Healed PRs (Dedicated Route: /prs) */}
        <Link
          to="/prs"
          className={`dock-nav-item ${isPrs ? 'is-active' : ''}`}
          aria-label="Healed Pull Requests"
        >
          <div className="dock-icon-with-badge">
            <GitPullRequest size={20} strokeWidth={isPrs ? 2.2 : 1.8} />
            <span className="live-healing-dot" title="Verified pull requests" />
          </div>
          <span className="dock-tooltip">
            <span className="tooltip-title">Healed PRs</span>
            <span className="tooltip-desc">Verified sandbox patches</span>
          </span>
        </Link>

        {/* Repositories (Dedicated Route: /repos) */}
        <Link
          to="/repos"
          className={`dock-nav-item ${isRepos ? 'is-active' : ''}`}
          aria-label="Monitored Repositories"
        >
          <FolderGit2 size={20} strokeWidth={isRepos ? 2.2 : 1.8} />
          <span className="dock-tooltip">
            <span className="tooltip-title">Repositories</span>
            <span className="tooltip-desc">Watched branches & rules</span>
          </span>
        </Link>

        {/* Token Usage & Quota */}
        <Link
          to="/usage"
          className={`dock-nav-item ${isUsage ? 'is-active' : ''}`}
          aria-label="AI Token Usage & Limits"
        >
          <Zap size={20} strokeWidth={isUsage ? 2.2 : 1.8} />
          <span className="dock-tooltip">
            <span className="tooltip-title">Token Usage</span>
            <span className="tooltip-desc">Gemini BYOK analytics</span>
          </span>
        </Link>

        {/* Universal Settings */}
        <Link
          to="/settings"
          className={`dock-nav-item ${isSettings ? 'is-active' : ''}`}
          aria-label="Universal Settings"
        >
          <Settings size={20} strokeWidth={isSettings ? 2.2 : 1.8} />
          <span className="dock-tooltip">
            <span className="tooltip-title">Settings</span>
            <span className="tooltip-desc">Universal alerts & config</span>
          </span>
        </Link>
      </nav>

      {/* 3. Center Slider Track */}
      <div className="sidebar-track-rail" aria-hidden="true">
        <div className="track-rail-line" />
        <div className="track-rail-dot" />
      </div>

      {/* 4. Bottom Controls: User Avatar & Actions */}
      <div className="sidebar-bottom-group" ref={userMenuRef}>
        <button
          type="button"
          className={`dock-avatar-btn ${userMenuOpen ? 'is-open' : ''}`}
          onClick={() => setUserMenuOpen(!userMenuOpen)}
          aria-label="User Account Menu"
          aria-expanded={userMenuOpen}
        >
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.login || 'User'} className="dock-avatar-img" />
          ) : (
            <span className="dock-avatar-initials">{initials}</span>
          )}
        </button>

        {/* Flyout Popover Menu for User Account */}
        {userMenuOpen && (
          <div className="dock-user-popover" role="menu">
            <div className="popover-user-header">
              <span className="popover-user-name">{user?.name || user?.login}</span>
              <span className="popover-user-login">@{user?.login}</span>
              <span className="popover-plan-badge">
                <ShieldCheck size={12} />
                Developer Pro
              </span>
            </div>

            <div className="popover-menu-list">
              <Link
                to="/prs"
                className="popover-menu-item"
                onClick={() => setUserMenuOpen(false)}
                role="menuitem"
              >
                <span>Healed Pull Requests</span>
                <ChevronRight size={14} className="popover-item-caret" />
              </Link>

              <Link
                to="/repos"
                className="popover-menu-item"
                onClick={() => setUserMenuOpen(false)}
                role="menuitem"
              >
                <span>Repositories</span>
                <ChevronRight size={14} className="popover-item-caret" />
              </Link>

              <Link
                to="/usage"
                className="popover-menu-item"
                onClick={() => setUserMenuOpen(false)}
                role="menuitem"
              >
                <span>Token Quota & Usage</span>
                <ChevronRight size={14} className="popover-item-caret" />
              </Link>

              <Link
                to="/settings"
                className="popover-menu-item"
                onClick={() => setUserMenuOpen(false)}
                role="menuitem"
              >
                <span>Universal Settings</span>
                <ChevronRight size={14} className="popover-item-caret" />
              </Link>

              <button
                type="button"
                className="popover-menu-item logout-item"
                onClick={handleLogout}
                role="menuitem"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default FloatingSidebar;
