import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderGit2,
  GitBranch,
  CheckCircle2,
  XCircle,
  Plus,
  Play,
  Pause,
  Trash2,
  Search,
  ExternalLink,
  Lock,
  Globe,
  Settings,
  X,
} from 'lucide-react';
import type { Repo } from '../../types';
import { api } from '../../services/api';
import PageHeader from '../common/PageHeader';
import './RepositoriesPage.css';

export const RepositoriesPage: React.FC = () => {
  const [allRepos, setAllRepos] = useState<Repo[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<string | null>(null);

  const loadRepos = async () => {
    setIsLoading(true);
    try {
      const repos = await api.repos.getAll();
      setAllRepos(repos);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRepos();
  }, []);

  const monitoredRepos = allRepos.filter((r) => r.monitored);
  const availableRepos = allRepos.filter((r) => !r.monitored);

  const filteredAvailable = availableRepos.filter(
    (r) =>
      r.name.toLowerCase().includes(dropdownSearch.toLowerCase()) ||
      r.fullName.toLowerCase().includes(dropdownSearch.toLowerCase()) ||
      r.language.toLowerCase().includes(dropdownSearch.toLowerCase())
  );

  const filteredMonitored = monitoredRepos.filter(
    (r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.language.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleToggleMonitoring = async (repo: Repo) => {
    const nextState = !repo.monitored;
    try {
      await api.repos.toggleMonitoring(repo.id, nextState);
      setAllRepos((prev) =>
        prev.map((r) => (r.id === repo.id ? { ...r, monitored: nextState } : r))
      );
    } catch (err: any) {
      alert(err.message || 'Cannot update repository monitoring.');
    }
  };

  const handleConnectRepo = async (repoId: string) => {
    try {
      await api.repos.connectRepos([repoId]);
      setShowAddMenu(false);
      await loadRepos();
    } catch (err: any) {
      alert(err.message || 'Cannot connect repository.');
    }
  };

  const handleDisconnectRepo = async (repoId: string) => {
    await api.repos.disconnectRepo(repoId);
    setConfirmDisconnectId(null);
    await loadRepos();
  };

  return (
    <div className="repos-page-viewport">
      <PageHeader
        title="Repositories"
        description="Connected GitHub repositories actively monitored by Soigné for CI/CD failures and automated PR fixes."
        action={
          <div className="repo-add-wrap">
            <button
              type="button"
              className="btn-add-repo-primary"
              onClick={() => setShowAddMenu(!showAddMenu)}
              aria-expanded={showAddMenu}
            >
              <Plus size={16} />
              <span>Connect Repository</span>
            </button>

            {showAddMenu && (
              <div className="repo-add-dropdown" role="menu">
                <div className="dropdown-head">
                  <span className="head-title">GitHub Repositories</span>
                  <span className="head-badge">
                    {dropdownSearch ? `${filteredAvailable.length} of ${availableRepos.length}` : `${availableRepos.length} available`}
                  </span>
                </div>

                <div className="dropdown-search-box">
                  <Search size={14} className="dropdown-search-icon" />
                  <input
                    type="text"
                    className="dropdown-search-input"
                    placeholder="Search repositories..."
                    value={dropdownSearch}
                    onChange={(e) => setDropdownSearch(e.target.value)}
                    autoFocus
                  />
                  {dropdownSearch && (
                    <button
                      type="button"
                      className="dropdown-search-clear"
                      onClick={() => setDropdownSearch('')}
                      aria-label="Clear search"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <div className="dropdown-items-list">
                  {filteredAvailable.length === 0 ? (
                    <div className="dropdown-empty-msg">
                      {dropdownSearch ? `No repositories matching "${dropdownSearch}"` : 'All available repositories are connected.'}
                    </div>
                  ) : (
                    filteredAvailable.map((repo) => (
                      <button
                        key={repo.id}
                        type="button"
                        className="dropdown-repo-btn"
                        onClick={() => handleConnectRepo(repo.id)}
                      >
                        <div className="repo-btn-info">
                          <strong className="repo-btn-name" title={repo.fullName}>{repo.fullName}</strong>
                          <span className="repo-btn-meta">
                            {repo.language} {repo.hasWorkflows ? '• CI Workflow detected' : ''}
                          </span>
                        </div>
                        <span className="btn-connect-tag">+ Connect</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        }
      />

      {/* 1. Metrics Overview Grid */}
      <div className="repo-metrics-grid">
        <div className="repo-metric-pill">
          <span className="metric-title">Monitored Repos</span>
          <span className="metric-val">{monitoredRepos.length}</span>
          <span className="metric-desc">Webhook listener active</span>
        </div>
        <div className="repo-metric-pill">
          <span className="metric-title">CI Workflows</span>
          <span className="metric-val">
            {monitoredRepos.filter((r) => r.hasWorkflows).length}
          </span>
          <span className="metric-desc">Actions configuration loaded</span>
        </div>
        <div className="repo-metric-pill">
          <span className="metric-title">Autonomous Status</span>
          <div className="status-badge-inline">
            <span className="status-dot-pulse" />
            <span className="status-text-live">Online &amp; Armed</span>
          </div>
          <span className="metric-desc">Triage &amp; sandbox engine ready</span>
        </div>
      </div>

      {/* 2. Search Toolbar */}
      <div className="repo-search-toolbar">
        <div className="repo-search-input-wrap">
          <Search size={15} className="repo-search-icon" />
          <input
            type="text"
            className="repo-search-input"
            placeholder="Search repositories by name or language..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* 3. Modern Repository Cards List */}
      <div className="repo-cards-stack">
        {isLoading ? (
          <div className="repo-empty-card">Loading repositories...</div>
        ) : filteredMonitored.length === 0 ? (
          <div className="repo-empty-card">
            <FolderGit2 size={36} className="empty-card-icon" />
            <h3 className="empty-card-title">No monitored repositories</h3>
            <p className="empty-card-desc">
              Connect a repository from your GitHub App installation to start listening for broken builds.
            </p>
            <button
              type="button"
              className="btn-add-repo-primary"
              onClick={() => setShowAddMenu(true)}
            >
              <Plus size={16} />
              <span>Connect First Repository</span>
            </button>
          </div>
        ) : (
          filteredMonitored.map((repo) => (
            <article key={repo.id} className="repo-modern-card">
              <div className="repo-card-top-row">
                <div className="repo-identity">
                  <div className="repo-type-icon" title={repo.isPrivate ? 'Private' : 'Public'}>
                    {repo.isPrivate ? <Lock size={15} /> : <Globe size={15} />}
                  </div>
                  <Link to={`/repos/${repo.id}/settings`} className="repo-name-link" title="Open repository settings">
                    <h2 className="repo-name-text">{repo.fullName}</h2>
                  </Link>
                  <span className="repo-language-pill">{repo.language}</span>
                </div>

                {/* Active / Paused Switch + Settings Link */}
                <div className="repo-header-controls">
                  <Link
                    to={`/repos/${repo.id}/settings`}
                    className="btn-repo-settings-chip"
                    title={`Configure ${repo.name} settings`}
                  >
                    <Settings size={12} />
                    <span>Settings</span>
                  </Link>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={repo.monitored}
                    className={`btn-monitoring-switch ${repo.monitored ? 'is-active' : 'is-paused'}`}
                    onClick={() => handleToggleMonitoring(repo)}
                    title={repo.monitored ? 'Pause CI monitoring' : 'Resume CI monitoring'}
                  >
                    {repo.monitored ? <Play size={11} fill="currentColor" /> : <Pause size={11} />}
                    <span>{repo.monitored ? 'Monitoring Active' : 'Monitoring Paused'}</span>
                  </button>
                </div>
              </div>

              {/* Middle Metadata Strip */}
              <div className="repo-metadata-strip">
                <div className="meta-box">
                  <span className="meta-box-label">CI Workflow File</span>
                  <span className="meta-box-value font-mono">
                    {repo.workflowFile || '.github/workflows/ci.yml'}
                  </span>
                </div>

                <div className="meta-box">
                  <span className="meta-box-label">Watched Branches</span>
                  <span className="meta-box-value font-mono">
                    <GitBranch size={12} className="meta-icon" />
                    main, release/*
                  </span>
                </div>

                <div className="meta-box">
                  <span className="meta-box-label">Last CI Status</span>
                  <div className="meta-box-value">
                    {repo.lastCiStatus === 'success' && (
                      <span className="status-badge-pill is-passing">
                        <CheckCircle2 size={13} />
                        Passing
                      </span>
                    )}
                    {repo.lastCiStatus === 'failure' && (
                      <span className="status-badge-pill is-failing">
                        <XCircle size={13} />
                        Failed (Triage Armed)
                      </span>
                    )}
                    {repo.lastCiStatus === 'none' && (
                      <span className="status-badge-pill is-neutral">No runs yet</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Actions Row */}
              <div className="repo-card-bottom-row">
                <div className="bottom-links-group">
                  <Link
                    to={`/repos/${repo.id}/settings`}
                    className="link-repo-configure"
                  >
                    <Settings size={12} />
                    <span>Configure Repository</span>
                  </Link>

                  <a
                    href={`https://github.com/${repo.fullName}/actions`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-github-actions"
                  >
                    <span>View GitHub Actions</span>
                    <ExternalLink size={12} />
                  </a>
                </div>

                {confirmDisconnectId === repo.id ? (
                  <div className="disconnect-confirm-bubble">
                    <span className="confirm-msg">Stop watching {repo.name}?</span>
                    <button
                      type="button"
                      className="btn-confirm-remove"
                      onClick={() => handleDisconnectRepo(repo.id)}
                    >
                      Yes, Disconnect
                    </button>
                    <button
                      type="button"
                      className="btn-cancel-remove"
                      onClick={() => setConfirmDisconnectId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-trigger-disconnect"
                    onClick={() => setConfirmDisconnectId(repo.id)}
                  >
                    <Trash2 size={13} />
                    <span>Disconnect</span>
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};

export default RepositoriesPage;
