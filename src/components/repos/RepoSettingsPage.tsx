import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  GitBranch,
  FileCode,
  ExternalLink,
  Play,
  Pause,
  Key,
  Plus,
  Trash2,
  Lock,
  Globe,
  Bot,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import type { Repo, EnvVar, GeminiTextModel } from '../../types';
import { api } from '../../services/api';
import Skeleton from '../common/Skeleton';
import TypedConfirmDialog from '../settings/TypedConfirmDialog';
import './RepoSettingsPage.css';

export const RepoSettingsPage: React.FC = () => {
  const params = useParams<{ id?: string; owner?: string; repo?: string }>();
  const navigate = useNavigate();

  const targetIdentifier = params.owner && params.repo
    ? `${params.owner}/${params.repo}`
    : params.id || '';

  const [repo, setRepo] = useState<Repo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Form states
  const [watchedBranches, setWatchedBranches] = useState('');
  const [workflowFile, setWorkflowFile] = useState('');
  const [onlyWatchedBranches, setOnlyWatchedBranches] = useState(true);
  const [autoFixMode, setAutoFixMode] = useState<'auto_pr' | 'draft_pr' | 'triage_only'>('auto_pr');
  const [testCommand, setTestCommand] = useState('');
  const [aiModel, setAiModel] = useState<string>('gemini-3.8-flash');
  const [availableModels, setAvailableModels] = useState<GeminiTextModel[]>([]);
  const [prPrefix, setPrPrefix] = useState('soigne/fix-');
  const [autoLabels, setAutoLabels] = useState('soigne-verified, automated-fix');

  // Secrets state
  const [secrets, setSecrets] = useState<EnvVar[]>([]);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  // Dialog state
  const [showDisconnectDialog, setShowDisconnectDialog] = useState(false);

  const loadRepo = useCallback(async () => {
    setIsLoading(true);
    try {
      const rawTarget = targetIdentifier || 'repo_auth';
      let data = await api.repos.getById(rawTarget);
      if (!data) {
        // Fallback: search all repos by id, name, or fullName
        const all = await api.repos.getAll();
        const found =
          all.find(
            (r) =>
              r.id === rawTarget ||
              r.fullName.toLowerCase() === rawTarget.toLowerCase() ||
              r.name.toLowerCase() === rawTarget.toLowerCase()
          ) ||
          all.find((r) => r.monitored) ||
          all[0];
        if (found) {
          data = await api.repos.getById(found.id);
        }
      }
      if (data) {
        setRepo(data);
        setWatchedBranches(data.watchedBranches || 'main, master, release/*');
        setWorkflowFile(data.workflowFile || '.github/workflows/ci.yml');
        setOnlyWatchedBranches(data.onlyWatchedBranches !== false);
        setAutoFixMode(data.autoFixMode || 'auto_pr');
        setTestCommand(data.testCommand || (data.language === 'TypeScript' ? 'npm test' : 'pytest'));
        setAiModel(data.aiModel || 'gemini-3.8-flash');
        setPrPrefix(data.prPrefix || 'soigne/fix-');
        setAutoLabels(data.autoLabels || 'soigne-verified, automated-fix');
        setSecrets(data.envVars || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, [targetIdentifier]);

  useEffect(() => {
    loadRepo();
    api.settings.getAvailableModels().then((res) => {
      if (res.models && res.models.length > 0) {
        setAvailableModels(res.models);
      }
    }).catch(() => {});
  }, [loadRepo]);

  const triggerSavedFeedback = (msg = 'Changes saved') => {
    setSaveStatus(msg);
    setTimeout(() => {
      setSaveStatus(null);
    }, 2200);
  };

  const handleSaveField = async (updates: Partial<Repo>) => {
    if (!repo) return;
    const updated = await api.repos.updateRepo(repo.id, updates);
    setRepo(updated);
    triggerSavedFeedback();
  };

  const handleToggleMonitoring = async () => {
    if (!repo) return;
    const nextState = !repo.monitored;
    try {
      const updated = await api.repos.toggleMonitoring(repo.id, nextState);
      setRepo(updated);
      triggerSavedFeedback(nextState ? 'Monitoring activated' : 'Monitoring paused');
    } catch (err: any) {
      alert(err.message || 'Cannot update monitoring.');
    }
  };

  const handleAddSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !newKey.trim() || !newValue.trim()) return;
    const cleanKey = newKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const newSecret: EnvVar = {
      id: `sec_${Date.now()}`,
      key: cleanKey,
      value: newValue.trim(),
      isSecret: true,
    };
    const updatedSecrets = [...secrets, newSecret];
    setSecrets(updatedSecrets);
    setNewKey('');
    setNewValue('');
    await handleSaveField({ envVars: updatedSecrets });
  };

  const handleRemoveSecret = async (secretId: string) => {
    if (!repo) return;
    const updated = secrets.filter((s) => s.id !== secretId);
    setSecrets(updated);
    await handleSaveField({ envVars: updated });
  };

  const handleDisconnectConfirm = async () => {
    if (!repo) return;
    setShowDisconnectDialog(false);
    await api.repos.disconnectRepo(repo.id);
    navigate('/repos');
  };

  if (isLoading) {
    return (
      <div className="repo-settings-viewport">
        <Skeleton width={180} height={20} />
        <Skeleton width="100%" height={80} borderRadius={12} />
        <Skeleton width="100%" height={240} borderRadius={12} />
      </div>
    );
  }

  if (!repo) {
    return (
      <div className="repo-settings-viewport">
        <div className="repo-not-found-box">
          <h2>Repository Not Found</h2>
          <p>The requested repository could not be located in your connected repositories.</p>
          <Link to="/repos" className="btn-back-link">
            <ArrowLeft size={15} /> Back to Repositories
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="repo-settings-viewport">
      {/* 1. Breadcrumbs & Top Navigation */}
      <div className="repo-settings-topbar">
        <Link to="/repos" className="repo-breadcrumb-link">
          <ArrowLeft size={15} />
          <span>Back to Repositories</span>
        </Link>

        {saveStatus && (
          <div className="save-indicator-badge">
            <CheckCircle2 size={13} />
            <span>{saveStatus}</span>
          </div>
        )}
      </div>

      {/* 2. Repository Identity Header Card */}
      <header className="repo-header-panel">
        <div className="repo-identity-cluster">
          <div className="repo-type-icon-box" title={repo.isPrivate ? 'Private Repository' : 'Public Repository'}>
            {repo.isPrivate ? <Lock size={18} /> : <Globe size={18} />}
          </div>
          <div>
            <div className="repo-title-row">
              <h1 className="repo-title-heading">{repo.fullName}</h1>
              <span className="repo-lang-tag">{repo.language}</span>
              {repo.monitored ? (
                <span className="repo-status-chip is-active">
                  <span className="chip-dot-green" /> Monitored
                </span>
              ) : (
                <span className="repo-status-chip is-paused">
                  <span className="chip-dot-gray" /> Paused
                </span>
              )}
            </div>
            <p className="repo-subtitle-desc">
              Dedicated repository configuration, automated CI/CD branch rules, and sandbox environment secrets.
            </p>
          </div>
        </div>

        <div className="repo-header-actions">
          <a
            href={`https://github.com/${repo.fullName}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-github-view"
            title="Open on GitHub"
          >
            <span>GitHub</span>
            <ExternalLink size={13} />
          </a>

          <button
            type="button"
            className={`btn-toggle-monitoring ${repo.monitored ? 'is-active' : 'is-paused'}`}
            onClick={handleToggleMonitoring}
          >
            {repo.monitored ? (
              <>
                <Pause size={13} />
                <span>Pause Monitoring</span>
              </>
            ) : (
              <>
                <Play size={13} fill="currentColor" />
                <span>Resume Monitoring</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* 3. Section: Branches & Workflow File */}
      <section className="repo-config-card" aria-labelledby="heading-branches">
        <div className="card-header-bar">
          <div className="card-header-title-group">
            <GitBranch size={17} className="card-header-icon" />
            <div>
              <h2 id="heading-branches" className="card-title">Watched Branches & Workflow</h2>
              <p className="card-desc">Define which branches trigger automated investigations upon CI workflow failure.</p>
            </div>
          </div>
        </div>

        <div className="card-body-form">
          <div className="form-field-group">
            <label htmlFor="repo-watched-branches" className="form-label">
              Watched branches for this repository
            </label>
            <input
              id="repo-watched-branches"
              type="text"
              className="form-text-input"
              value={watchedBranches}
              onChange={(e) => setWatchedBranches(e.target.value)}
              onBlur={() => handleSaveField({ watchedBranches })}
              placeholder="main, master, release/*, staging"
            />
            <span className="form-hint-text">
              Comma-separated branch names or wildcard globs (e.g. <code>main, release/*</code>).
            </span>
          </div>

          <div className="form-field-group">
            <label htmlFor="repo-workflow-file" className="form-label">
              Primary CI/CD Workflow File Path
            </label>
            <input
              id="repo-workflow-file"
              type="text"
              className="form-text-input font-mono"
              value={workflowFile}
              onChange={(e) => setWorkflowFile(e.target.value)}
              onBlur={() => handleSaveField({ workflowFile })}
              placeholder=".github/workflows/ci.yml"
            />
            <span className="form-hint-text">
              Path inside the repository where failure webhooks are received.
            </span>
          </div>

          <div className="form-toggle-row">
            <div className="toggle-text-col">
              <label htmlFor="toggle-only-watched" className="toggle-label-text">
                Only trigger healing on watched branches
              </label>
              <span className="toggle-sub-text">
                Ephemeral developer PR branches and feature spikes will be ignored unless explicitly watched.
              </span>
            </div>
            <button
              type="button"
              id="toggle-only-watched"
              role="switch"
              aria-checked={onlyWatchedBranches}
              className={`modern-toggle-switch ${onlyWatchedBranches ? 'is-on' : 'is-off'}`}
              onClick={() => {
                const nextVal = !onlyWatchedBranches;
                setOnlyWatchedBranches(nextVal);
                handleSaveField({ onlyWatchedBranches: nextVal });
              }}
            >
              <span className="toggle-knob" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. Section: Autonomous Healing Strategy */}
      <section className="repo-config-card" aria-labelledby="heading-strategy">
        <div className="card-header-bar">
          <div className="card-header-title-group">
            <Bot size={17} className="card-header-icon" />
            <div>
              <h2 id="heading-strategy" className="card-title">Autonomous Healing &amp; Fix Strategy</h2>
              <p className="card-desc">Configure how Soigné isolates regressions and verifies patches before opening PRs.</p>
            </div>
          </div>
        </div>

        <div className="card-body-form">
          <div className="form-field-group">
            <label className="form-label">Fix Automation Mode</label>
            <div className="strategy-radio-grid">
              <div
                className={`strategy-option-card ${autoFixMode === 'auto_pr' ? 'is-selected' : ''}`}
                onClick={() => {
                  setAutoFixMode('auto_pr');
                  handleSaveField({ autoFixMode: 'auto_pr' });
                }}
              >
                <div className="strategy-option-header">
                  <div className="strategy-radio-dot" />
                  <strong className="strategy-title">Autonomous Pull Request</strong>
                  <span className="strategy-badge-recommended">Recommended</span>
                </div>
                <p className="strategy-desc">
                  Isolate regression in Docker sandbox, apply AI patch, verify test passes, and open ready-to-merge PR on GitHub.
                </p>
              </div>

              <div
                className={`strategy-option-card ${autoFixMode === 'draft_pr' ? 'is-selected' : ''}`}
                onClick={() => {
                  setAutoFixMode('draft_pr');
                  handleSaveField({ autoFixMode: 'draft_pr' });
                }}
              >
                <div className="strategy-option-header">
                  <div className="strategy-radio-dot" />
                  <strong className="strategy-title">Draft PR Only</strong>
                </div>
                <p className="strategy-desc">
                  Opens verified pull request as a GitHub Draft requiring manual human engineer approval before merge review.
                </p>
              </div>

              <div
                className={`strategy-option-card ${autoFixMode === 'triage_only' ? 'is-selected' : ''}`}
                onClick={() => {
                  setAutoFixMode('triage_only');
                  handleSaveField({ autoFixMode: 'triage_only' });
                }}
              >
                <div className="strategy-option-header">
                  <div className="strategy-radio-dot" />
                  <strong className="strategy-title">Triage Comment Only</strong>
                </div>
                <p className="strategy-desc">
                  Extracts stack trace and diagnoses root cause as an issue comment with suggested diff without opening PRs.
                </p>
              </div>
            </div>
          </div>

          <div className="form-field-group">
            <label htmlFor="repo-test-cmd" className="form-label">
              Sandbox Test Command Override
            </label>
            <input
              id="repo-test-cmd"
              type="text"
              className="form-text-input font-mono"
              value={testCommand}
              onChange={(e) => setTestCommand(e.target.value)}
              onBlur={() => handleSaveField({ testCommand })}
              placeholder="npm test -- --bail"
            />
            <span className="form-hint-text">
              Command executed inside the isolated Docker sandbox to verify that the patch fixes failing tests.
            </span>
          </div>

          <div className="form-field-group">
            <label htmlFor="repo-ai-model" className="form-label">
              Gemini Reasoning Model Engine (BYOK)
            </label>
            <select
              id="repo-ai-model"
              className="form-text-input font-mono"
              value={aiModel}
              onChange={(e) => {
                const chosen = e.target.value;
                setAiModel(chosen);
                handleSaveField({ aiModel: chosen });
              }}
            >
              {availableModels.length === 0 ? (
                <>
                  <option value="gemini-3.8-flash">gemini-3.8-flash (Recommended)</option>
                  <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                  <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview</option>
                  <option value="gemini-flash-latest">gemini-flash-latest</option>
                  <option value="gemini-pro-latest">gemini-pro-latest</option>
                </>
              ) : (
                availableModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName || m.id} ({m.id}) {m.id.includes('3.8-flash') ? '— Recommended' : ''}
                  </option>
                ))
              )}
            </select>
            <span className="form-hint-text">
              Select any model enabled on your Google Gemini API key. Your chosen model is used directly without code modification.
            </span>
          </div>
        </div>
      </section>

      {/* 5. Section: Repository Sandbox Environment Secrets */}
      <section className="repo-config-card" aria-labelledby="heading-secrets">
        <div className="card-header-bar">
          <div className="card-header-title-group">
            <Key size={17} className="card-header-icon" />
            <div>
              <h2 id="heading-secrets" className="card-title">Repository Environment Secrets</h2>
              <p className="card-desc">
                Secrets injected into isolated Docker containers when verifying test suites for this repository.
              </p>
            </div>
          </div>
        </div>

        <div className="card-body-form">
          {/* Add Secret Form */}
          <form className="add-secret-inline-form" onSubmit={handleAddSecret}>
            <input
              type="text"
              className="secret-key-input font-mono"
              placeholder="VARIABLE_KEY (e.g. AUTH_JWT_SECRET)"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              aria-label="Secret variable key"
            />
            <input
              type="password"
              className="secret-val-input font-mono"
              placeholder="Value"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              aria-label="Secret variable value"
            />
            <button
              type="submit"
              className="btn-submit-secret"
              disabled={!newKey.trim() || !newValue.trim()}
            >
              <Plus size={14} />
              <span>Add Secret</span>
            </button>
          </form>

          {/* Secrets List */}
          <div className="secrets-list-table">
            {secrets.length === 0 ? (
              <div className="empty-secrets-hint">
                No repository-specific secrets configured. Standard sandbox environment variables will be inherited.
              </div>
            ) : (
              secrets.map((sec) => (
                <div key={sec.id} className="secret-table-row">
                  <div className="secret-cell-key">
                    <Key size={13} className="secret-icon" />
                    <span className="secret-name-label">{sec.key}</span>
                  </div>
                  <div className="secret-cell-val font-mono">
                    {sec.isSecret ? '••••••••••••••••' : sec.value}
                  </div>
                  <div className="secret-cell-action">
                    <button
                      type="button"
                      className="btn-delete-secret"
                      onClick={() => handleRemoveSecret(sec.id)}
                      title={`Delete ${sec.key}`}
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 6. Section: Pull Request Preferences */}
      <section className="repo-config-card" aria-labelledby="heading-prs">
        <div className="card-header-bar">
          <div className="card-header-title-group">
            <FileCode size={17} className="card-header-icon" />
            <div>
              <h2 id="heading-prs" className="card-title">Pull Request Metadata &amp; Branching</h2>
              <p className="card-desc">Conventions applied when Soigné creates healing pull requests.</p>
            </div>
          </div>
        </div>

        <div className="card-body-form">
          <div className="form-field-group">
            <label htmlFor="repo-pr-prefix" className="form-label">
              Automated Branch Prefix
            </label>
            <input
              id="repo-pr-prefix"
              type="text"
              className="form-text-input font-mono"
              value={prPrefix}
              onChange={(e) => setPrPrefix(e.target.value)}
              onBlur={() => handleSaveField({ prPrefix })}
              placeholder="soigne/fix-"
            />
            <span className="form-hint-text">
              Example generated branch: <code>{prPrefix}auth-token-refresh</code>
            </span>
          </div>

          <div className="form-field-group">
            <label htmlFor="repo-auto-labels" className="form-label">
              Automated GitHub Pull Request Labels
            </label>
            <input
              id="repo-auto-labels"
              type="text"
              className="form-text-input"
              value={autoLabels}
              onChange={(e) => setAutoLabels(e.target.value)}
              onBlur={() => handleSaveField({ autoLabels })}
              placeholder="soigne-verified, automated-fix"
            />
            <span className="form-hint-text">Comma-separated GitHub labels automatically attached to healing PRs.</span>
          </div>
        </div>
      </section>

      {/* 7. Section: Repository Danger Zone */}
      <section className="repo-danger-card" aria-labelledby="heading-repo-danger">
        <div className="danger-card-header">
          <AlertTriangle size={18} className="danger-warning-icon" />
          <div>
            <h2 id="heading-repo-danger" className="danger-heading">Repository Danger Zone</h2>
            <p className="danger-subtext">Stop watching this repository or erase all associated healing history.</p>
          </div>
        </div>

        <div className="danger-action-row">
          <div>
            <strong className="danger-action-title">Disconnect Repository</strong>
            <p className="danger-action-detail">
              Soigné will revoke webhook listeners and stop monitoring failing CI builds on {repo.fullName}.
            </p>
          </div>
          <button
            type="button"
            className="btn-danger-disconnect"
            onClick={() => setShowDisconnectDialog(true)}
          >
            Disconnect {repo.name}
          </button>
        </div>
      </section>

      {/* Typed Confirmation Modal for Disconnecting */}
      <TypedConfirmDialog
        isOpen={showDisconnectDialog}
        title={`Disconnect ${repo.fullName}?`}
        description="This will stop CI monitoring and archive automated runs for this repository."
        requiredWord={repo.name.toUpperCase()}
        confirmLabel="Disconnect Repository"
        onConfirm={handleDisconnectConfirm}
        onCancel={() => setShowDisconnectDialog(false)}
      />
    </div>
  );
};

export default RepoSettingsPage;
