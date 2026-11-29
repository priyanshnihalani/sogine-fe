import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Plus, ArrowRight, Check, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Repo, UserSettings, GeminiTextModel } from '../../types';
import { api } from '../../services/api';
import Skeleton from '../common/Skeleton';
import PageHeader from '../common/PageHeader';
import TypedConfirmDialog from './TypedConfirmDialog';
import ThemeCustomizer from './ThemeCustomizer';
import './SettingsPage.css';

export const SettingsPage: React.FC = () => {
  const { logout, refreshSession } = useAuth();
  const navigate = useNavigate();

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [availableRepos, setAvailableRepos] = useState<Repo[]>([]);
  const [showAddRepoDropdown, setShowAddRepoDropdown] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // BYOK and Gemini Models state
  const [models, setModels] = useState<GeminiTextModel[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');

  // Confirm remove popover state
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Dialog states
  const [dialogAction, setDialogAction] = useState<'disconnect' | 'delete' | null>(null);

  const loadModels = async (key?: string) => {
    setIsLoadingModels(true);
    setModelsError(null);
    try {
      const data = await api.settings.getAvailableModels(key);
      setModels(data.models || []);
    } catch (err: any) {
      setModelsError(err.message || 'Failed to fetch models from Google');
      setModels([]);
    } finally {
      setIsLoadingModels(false);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [allRepos, userSettings] = await Promise.all([
        api.repos.getAll(),
        api.settings.get(),
      ]);
      setRepos(allRepos.filter((r) => r.monitored));
      setAvailableRepos(allRepos.filter((r) => !r.monitored && r.hasWorkflows));
      setSettings(userSettings);
      setApiKeyInput(userSettings.geminiApiKey || '');
      loadModels();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const triggerSavedFeedback = () => {
    setSaveStatus('Saved');
    setTimeout(() => {
      setSaveStatus(null);
    }, 2500);
  };

  const handleToggleSetting = async (key: keyof UserSettings) => {
    if (!settings) return;
    const newVal = !settings[key];
    const updated = await api.settings.update({ [key]: newVal });
    setSettings(updated);
    triggerSavedFeedback();
  };

  const handleThresholdPercentChange = async (val: 80 | 90 | 100) => {
    if (!settings) return;
    const updated = await api.settings.update({ pauseThresholdPercent: val });
    setSettings(updated);
    triggerSavedFeedback();
  };

  const handleBranchesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSettings((prev) => (prev ? { ...prev, watchedBranches: val } : null));
  };

  const handleBranchesBlur = async () => {
    if (!settings) return;
    await api.settings.update({ watchedBranches: settings.watchedBranches });
    triggerSavedFeedback();
  };

  const handleApiKeyBlur = async () => {
    if (!settings) return;
    const trimmed = apiKeyInput.trim();
    // Guard: If unchanged masked key, do not send
    if (trimmed.includes('••••')) {
      return;
    }
    const updated = await api.settings.update({ geminiApiKey: trimmed || null });
    setSettings(updated);
    setApiKeyInput(updated.geminiApiKey || '');
    triggerSavedFeedback();
    loadModels();
  };

  const handleModelChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const chosenModel = e.target.value;
    if (!settings) return;
    const updated = await api.settings.update({ geminiModel: chosenModel });
    setSettings(updated);
    triggerSavedFeedback();
  };

  const selectedModelObj = models.find((m) => m.id === (settings?.geminiModel || 'gemini-3.8-flash'));

  const handleRemoveRepo = async (repoId: string) => {
    setConfirmRemoveId(null);
    await api.repos.disconnectRepo(repoId);
    await refreshSession();
    await loadData();
    triggerSavedFeedback();
  };

  const hasKeyAndModel = Boolean(
    (settings?.geminiApiKey && settings.geminiApiKey.trim() !== '') &&
    (settings?.geminiModel && settings.geminiModel.trim() !== '')
  );

  const handleAddRepo = async (repoId: string) => {
    if (!hasKeyAndModel) {
      alert('Cannot select repository: Please configure your Google Gemini API Key and select a model in the AI Engine section below first.');
      document.getElementById('input-gemini-key')?.focus();
      return;
    }
    try {
      await api.repos.connectRepos([repoId]);
      setShowAddRepoDropdown(false);
      await refreshSession();
      await loadData();
      triggerSavedFeedback();
    } catch (err: any) {
      alert(err.message || 'Cannot add repository.');
    }
  };

  const handleDisconnectConfirm = async () => {
    setDialogAction(null);
    await logout();
    navigate('/login');
  };

  const handleDeleteDataConfirm = async () => {
    setDialogAction(null);
    await api.settings.deleteAllData();
    await logout();
    navigate('/login');
  };

  if (isLoading || !settings) {
    return (
      <div className="settings-viewport">
        <div className="settings-container">
          <Skeleton width={180} height={28} />
          <Skeleton width="100%" height={200} borderRadius={16} />
          <Skeleton width="100%" height={160} borderRadius={16} />
        </div>
      </div>
    );
  }

  return (
    <div className="settings-viewport">
      <div className="settings-container">
        {/* Header with Inline Save Feedback */}
        <PageHeader
          title="Settings"
          description="Manage repository connections, appearance themes, agent notifications, and behavior."
          action={
            saveStatus ? (
              <div className="save-feedback-pill" role="status" aria-live="polite" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Check size={14} />
                <span>{saveStatus}</span>
              </div>
            ) : undefined
          }
        />

        {/* Section: Antigravity-Style Theme & Appearance Customizer */}
        <ThemeCustomizer />

        {/* Section 1: Connected Repositories */}
        <section className="settings-section-card" aria-labelledby="heading-repos">
          <div className="section-card-header">
            <div>
              <h2 id="heading-repos" className="section-title">Connected repositories</h2>
              <p className="section-desc">GitHeal watches these repositories for failing CI workflows.</p>
            </div>

            {availableRepos.length > 0 && (
              <div className="add-repo-menu-wrap">
                <button
                  type="button"
                  className="btn-add-repo"
                  onClick={() => {
                    if (!hasKeyAndModel) {
                      alert('Please configure your Google Gemini API Key and Model in the AI Engine section below before adding repositories.');
                      document.getElementById('input-gemini-key')?.focus();
                      return;
                    }
                    setShowAddRepoDropdown(!showAddRepoDropdown);
                  }}
                  aria-expanded={showAddRepoDropdown}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    opacity: hasKeyAndModel ? 1 : 0.6,
                    cursor: hasKeyAndModel ? 'pointer' : 'not-allowed',
                  }}
                  title={hasKeyAndModel ? 'Add repository' : 'Configure Gemini API Key & Model first'}
                >
                  <Plus size={15} />
                  <span>Add repository</span>
                </button>

                {showAddRepoDropdown && (
                  <div className="add-repo-dropdown" role="menu">
                    {availableRepos.map((ar) => (
                      <button
                        key={ar.id}
                        type="button"
                        className="add-repo-item"
                        onClick={() => handleAddRepo(ar.id)}
                        role="menuitem"
                      >
                        <span className="ar-name">{ar.fullName}</span>
                        <span className="ar-lang">{ar.language}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {!hasKeyAndModel && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                borderRadius: '8px',
                padding: '10px 14px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '13px',
                color: '#EF4444',
              }}
              role="alert"
            >
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>
                <strong>Configuration required:</strong> Please configure your Google Gemini API Key and select a model in the <strong>AI Engine &amp; BYOK</strong> section below before connecting repositories.
              </span>
            </div>
          )}

          <div className="connected-repo-list">
            {repos.length === 0 ? (
              <p className="empty-repos-text">No repositories connected. Click &ldquo;Add repository&rdquo; to begin monitoring.</p>
            ) : (
              repos.map((r) => (
                <div key={r.id} className="settings-repo-row-grid">
                  <div className="repo-grid-name">
                    <strong className="settings-repo-name">{r.fullName}</strong>
                  </div>

                  <div className="repo-grid-lang">
                    <span className="repo-lang-badge">{r.language}</span>
                  </div>

                  <div className="repo-grid-workflow">
                    {r.workflowFile ? (
                      <span className="repo-wf-path" title="Detected CI workflow">{r.workflowFile}</span>
                    ) : (
                      <span className="repo-wf-path text-muted">No workflow file</span>
                    )}
                  </div>

                  <div className="repo-grid-actions">
                    {confirmRemoveId === r.id ? (
                      <div className="remove-confirm-popover" role="dialog" aria-label={`Confirm removing ${r.fullName}`}>
                        <span className="confirm-text">Disconnect?</span>
                        <button
                          type="button"
                          className="btn-confirm-yes"
                          onClick={() => handleRemoveRepo(r.id)}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          className="btn-confirm-cancel"
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-remove-repo"
                        onClick={() => setConfirmRemoveId(r.id)}
                        aria-label={`Remove ${r.fullName} from GitHeal monitoring`}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section: AI Engine & BYOK (Bring Your Own Key) */}
        <section className="settings-section-card" aria-labelledby="heading-byok">
          <div className="section-card-header">
            <div>
              <h2 id="heading-byok" className="section-title">AI Engine &amp; BYOK</h2>
              <p className="section-desc">Connect your custom Google Gemini API key and select your preferred reasoning model.</p>
            </div>
            {isLoadingModels && (
              <span className="field-hint" style={{ fontStyle: 'italic' }}>Fetching models from Google...</span>
            )}
          </div>

          <div className="settings-form-group">
            {/* API Key Field */}
            <div className="field-group">
              <label htmlFor="input-gemini-key" className="field-label">
                Google Gemini API Key (BYOK)
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  id="input-gemini-key"
                  type={showApiKey ? 'text' : 'password'}
                  className="text-input-field"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  onBlur={handleApiKeyBlur}
                  placeholder="Leave empty to use server default (AQ...)"
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="btn-remove-repo"
                  style={{ width: 'auto', padding: '0 12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => setShowApiKey(!showApiKey)}
                  aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                >
                  {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>{showApiKey ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <span className="field-hint">
                {settings.geminiApiKey
                  ? 'Using your custom Gemini API key. Clear and click outside to revert to server default.'
                  : 'Currently using the server default GEMINI_API_KEY. Enter your key to bring your own quota.'}
              </span>
            </div>

            {/* Model Selector Field */}
            <div className="field-group">
              <label htmlFor="select-gemini-model" className="field-label">
                Active Gemini Model
              </label>
              {modelsError ? (
                <div style={{ color: '#EF4444', fontSize: '13px', marginTop: '4px' }}>
                  {modelsError} — Please check API key validity.
                </div>
              ) : (
                <select
                  id="select-gemini-model"
                  className="text-input-field"
                  value={settings.geminiModel || 'gemini-3.8-flash'}
                  onChange={handleModelChange}
                  disabled={isLoadingModels || models.length === 0}
                >
                  {models.length === 0 ? (
                    <option value="gemini-3.8-flash">gemini-3.8-flash (Default)</option>
                  ) : (
                    models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName || m.id} {m.id.includes('3.8-flash') ? '(Recommended)' : ''}
                      </option>
                    ))
                  )}
                </select>
              )}
              {selectedModelObj?.description && (
                <span className="field-hint" style={{ marginTop: '6px', display: 'block' }}>
                  {selectedModelObj.description}
                  {selectedModelObj.inputTokenLimit ? ` • Max Context: ${(selectedModelObj.inputTokenLimit / 1000).toFixed(0)}k tokens` : ''}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Usage & Limits (Stage C) */}
        <section className="settings-section-card" aria-labelledby="heading-usage">
          <div className="section-card-header">
            <div>
              <h2 id="heading-usage" className="section-title">Usage &amp; limits</h2>
              <p className="section-desc">Track and control your daily AI token quota consumption.</p>
            </div>
            <Link to="/usage" className="link-view-usage" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>View full usage</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="settings-toggle-group">
            <div className="plan-limit-box">
              <div className="plan-limit-info">
                <span className="plan-limit-title">Daily AI token limit</span>
                <select
                  className="threshold-select"
                  style={{ marginTop: '4px' }}
                  value={settings.dailyTokenLimit || 500000}
                  onChange={async (e) => {
                    const val = Number(e.target.value);
                    const updated = await api.settings.update({ dailyTokenLimit: val });
                    setSettings(updated);
                    triggerSavedFeedback();
                  }}
                  aria-label="Daily AI token limit"
                >
                  <option value={250000}>250,000 tokens / day</option>
                  <option value={500000}>500,000 tokens / day (Standard)</option>
                  <option value={1000000}>1,000,000 tokens / day (High Quota)</option>
                  <option value={2000000}>2,000,000 tokens / day (Enterprise)</option>
                </select>
              </div>
              <span className="plan-badge">Configurable</span>
            </div>

            <div className="toggle-row">
              <div className="toggle-label-wrap">
                <label htmlFor="toggle-pause" className="toggle-title">
                  Pause new runs when daily usage reaches threshold
                </label>
                <div className="threshold-row">
                  <span className="toggle-help">Queue incoming failures when usage reaches:</span>
                  <select
                    className="threshold-select"
                    value={settings.pauseThresholdPercent || 90}
                    onChange={(e) => handleThresholdPercentChange(Number(e.target.value) as 80 | 90 | 100)}
                    disabled={!settings.pauseOnThresholdEnabled}
                    aria-label="Threshold percentage"
                  >
                    <option value={80}>80%</option>
                    <option value={90}>90%</option>
                    <option value={100}>100%</option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                id="toggle-pause"
                role="switch"
                aria-checked={settings.pauseOnThresholdEnabled || false}
                className={`switch-toggle ${settings.pauseOnThresholdEnabled ? 'is-on' : 'is-off'}`}
                onClick={() => handleToggleSetting('pauseOnThresholdEnabled')}
              >
                <span className="switch-slider" />
              </button>
            </div>

            <div className="toggle-row">
              <div className="toggle-label-wrap">
                <label htmlFor="toggle-token-email" className="toggle-title">
                  Email me when I reach 80% of my daily tokens
                </label>
                <span className="toggle-help">Receive a notification alert when approaching daily quota.</span>
              </div>
              <button
                type="button"
                id="toggle-token-email"
                role="switch"
                aria-checked={settings.emailOnTokenThreshold !== false}
                className={`switch-toggle ${settings.emailOnTokenThreshold !== false ? 'is-on' : 'is-off'}`}
                onClick={() => handleToggleSetting('emailOnTokenThreshold')}
              >
                <span className="switch-slider" />
              </button>
            </div>
          </div>
        </section>

        {/* Section 3: Notifications ("alerts you", not "your engineering team") */}
        <section className="settings-section-card" aria-labelledby="heading-notifications">
          <div className="section-card-header">
            <div>
              <h2 id="heading-notifications" className="section-title">Notifications</h2>
              <p className="section-desc">Choose when GitHeal alerts you.</p>
            </div>
          </div>

          <div className="settings-toggle-group">
            <div className="toggle-row">
              <div className="toggle-label-wrap">
                <label htmlFor="toggle-pr" className="toggle-title">Email when a pull request is opened</label>
                <span className="toggle-help">Receive an email with the sandbox test report and PR link.</span>
              </div>
              <button
                type="button"
                id="toggle-pr"
                role="switch"
                aria-checked={settings.emailOnPrOpened}
                className={`switch-toggle ${settings.emailOnPrOpened ? 'is-on' : 'is-off'}`}
                onClick={() => handleToggleSetting('emailOnPrOpened')}
              >
                <span className="switch-slider" />
              </button>
            </div>

            <div className="toggle-row">
              <div className="toggle-label-wrap">
                <label htmlFor="toggle-fail" className="toggle-title">Email when an automated fix fails</label>
                <span className="toggle-help">Receive alerts when human investigation is recommended.</span>
              </div>
              <button
                type="button"
                id="toggle-fail"
                role="switch"
                aria-checked={settings.emailOnFixFailed}
                className={`switch-toggle ${settings.emailOnFixFailed ? 'is-on' : 'is-off'}`}
                onClick={() => handleToggleSetting('emailOnFixFailed')}
              >
                <span className="switch-slider" />
              </button>
            </div>
          </div>
        </section>

        {/* Section 4: Behavior */}
        <section className="settings-section-card" aria-labelledby="heading-behavior">
          <div className="section-card-header">
            <div>
              <h2 id="heading-behavior" className="section-title">Behavior</h2>
              <p className="section-desc">Control which branches trigger automated investigations.</p>
            </div>
          </div>

          <div className="settings-form-group">
            <div className="field-group">
              <label htmlFor="input-branches" className="field-label">
                Watched branches
              </label>
              <input
                id="input-branches"
                type="text"
                className="text-input-field"
                value={settings.watchedBranches}
                onChange={handleBranchesChange}
                onBlur={handleBranchesBlur}
                placeholder="main, master, release/*"
              />
              <span className="field-hint">Comma-separated branch names or wildcard glob patterns.</span>
            </div>

            <div className="toggle-row">
              <div className="toggle-label-wrap">
                <label htmlFor="toggle-only-watched" className="toggle-title">
                  Only open PRs for failures on watched branches
                </label>
                <span className="toggle-help">Ignore ephemeral build failures on unmonitored feature branches.</span>
              </div>
              <button
                type="button"
                id="toggle-only-watched"
                role="switch"
                aria-checked={settings.onlyWatchedBranches}
                className={`switch-toggle ${settings.onlyWatchedBranches ? 'is-on' : 'is-off'}`}
                onClick={() => handleToggleSetting('onlyWatchedBranches')}
              >
                <span className="switch-slider" />
              </button>
            </div>
          </div>
        </section>

        {/* Section 5: Danger Zone */}
        <section className="danger-zone-card" aria-labelledby="heading-danger">
          <div className="danger-card-header">
            <h2 id="heading-danger" className="danger-title">Danger Zone</h2>
            <p className="danger-desc">Actions here have permanent effect on your account integration.</p>
          </div>

          <div className="danger-actions-list">
            <div className="danger-row">
              <div>
                <strong className="danger-action-name">Disconnect GitHub</strong>
                <p className="danger-action-desc">Revoke GitHeal webhook integrations and return to login.</p>
              </div>
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => setDialogAction('disconnect')}
              >
                Disconnect GitHub
              </button>
            </div>

            <div className="danger-row">
              <div>
                <strong className="danger-action-name">Delete my data</strong>
                <p className="danger-action-desc">Permanently erase all run histories, sandbox logs, and stored credentials.</p>
              </div>
              <button
                type="button"
                className="btn-danger-solid"
                onClick={() => setDialogAction('delete')}
              >
                Delete my data
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Typed Confirmation for Disconnecting GitHub */}
      <TypedConfirmDialog
        isOpen={dialogAction === 'disconnect'}
        title="Disconnect GitHub OAuth integration?"
        description="This will revoke GitHeal access to your repositories and pause automated CI/CD healing."
        requiredWord="DISCONNECT"
        confirmLabel="Disconnect"
        onConfirm={handleDisconnectConfirm}
        onCancel={() => setDialogAction(null)}
      />

      {/* Typed Confirmation for Deleting Data */}
      <TypedConfirmDialog
        isOpen={dialogAction === 'delete'}
        title="Permanently erase all GitHeal data?"
        description="This action is irreversible. All cached runs, sandbox reports, and configurations will be permanently deleted."
        requiredWord="DELETE"
        confirmLabel="Permanently Delete Data"
        onConfirm={handleDeleteDataConfirm}
        onCancel={() => setDialogAction(null)}
      />
    </div>
  );
};

export default SettingsPage;
