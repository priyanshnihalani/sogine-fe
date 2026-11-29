import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { Run, DashboardStats, TokenUsage, Repo } from '../../types';
import { api } from '../../services/api';
import useRunPolling from '../../hooks/useRunPolling';
import { useGlobalSSE } from '../../hooks/useSSE';
import StatCard from './StatCard';
import UsageCard from './UsageCard';
import RunRow from './RunRow';
import Skeleton from '../common/Skeleton';
import PageHeader from '../common/PageHeader';
import HealingVelocityChart from './HealingVelocityChart';
import LatestPrSpotlight from './LatestPrSpotlight';
import RepoHealthWidget from './RepoHealthWidget';
import SandboxFleetWidget from './SandboxFleetWidget';
import RootCauseWidget from './RootCauseWidget';
import './DashboardPage.css';

type StatusFilter = 'all' | 'in_progress' | 'pr_opened' | 'merged' | 'failed';

export const DashboardPage: React.FC = () => {
  const { selectedRepo } = useAuth();

  const [runs, setRuns] = useState<Run[]>([]);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [tokenUsage, setTokenUsage] = useState<TokenUsage | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async (isPolling = false) => {
    if (!isPolling) setError(null);
    try {
      const [runsData, statsData, usageData, reposData] = await Promise.all([
        api.runs.getAll({ repo: selectedRepo }),
        api.runs.getStats(),
        api.usage.getTokenUsage({ preset: 'today' }, selectedRepo),
        api.repos.getAll(),
      ]);
      setRuns(runsData);
      setStats(statsData);
      setTokenUsage(usageData);
      setRepos(reposData);
    } catch {
      if (!isPolling) {
        setError('Failed to load dashboard activity. Please check your connection.');
      }
    } finally {
      if (!isPolling) setIsLoading(false);
    }
  }, [selectedRepo]);

  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  // 1. Instant SSE Stream: Updates immediately when a run is detected or changed
  useGlobalSSE((_event) => {
    fetchDashboardData(true);
  });

  // 2. Backup Polling: Relaxes from 5s to 30s as a fallback in case network drops
  useRunPolling(() => {
    fetchDashboardData(true);
  }, 30000);

  // Compute status counts for the segmented filter tabs
  const filterCounts = useMemo(() => {
    const inProgressCount = runs.filter(
      (r) =>
        r.status === 'Detected' ||
        r.status === 'Investigating' ||
        r.status === 'Patching' ||
        r.status === 'Verifying'
    ).length;
    const prOpenedCount = runs.filter((r) => r.status === 'PR opened').length;
    const mergedCount = runs.filter((r) => r.status === 'Merged').length;
    const failedCount = runs.filter((r) => r.status === 'Failed to fix').length;

    return {
      all: runs.length,
      in_progress: inProgressCount,
      pr_opened: prOpenedCount,
      merged: mergedCount,
      failed: failedCount,
    };
  }, [runs]);

  // Find latest verified PR for Spotlight
  const latestVerifiedPr = useMemo(() => {
    return runs.find((r) => (r.status === 'PR opened' || r.status === 'Merged') && r.patch) || null;
  }, [runs]);

  // Filter runs based on segmented control
  const filteredRuns = runs.filter((run) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'in_progress') {
      return (
        run.status === 'Detected' ||
        run.status === 'Investigating' ||
        run.status === 'Patching' ||
        run.status === 'Verifying'
      );
    }
    if (statusFilter === 'pr_opened') return run.status === 'PR opened';
    if (statusFilter === 'merged') return run.status === 'Merged';
    if (statusFilter === 'failed') return run.status === 'Failed to fix';
    return true;
  });

  return (
    <div className="dashboard-view-wrapper">
      {/* 1. Page Header */}
      <PageHeader
        title="Dashboard"
        description="Autonomous CI/CD failure investigation, sandbox regression isolation, and verified patches."
      />

      {/* 2. Autonomous CI Daemon Status Banner */}
      <section className="agent-status-banner" aria-label="Autonomous agent status">
        <div className="agent-banner-left">
          <div className="agent-robot-frame">
            <img
              src="/github_login_teddy_assets/bottom-agents/mini-robot-coding.png"
              alt="Soigné Autonomous Daemon Robot"
              className="agent-robot-img"
            />
          </div>
          <div className="agent-banner-text">
            <div className="agent-badge-row">
              <span className="agent-status-pill">
                <span className="agent-pulse-dot" aria-hidden="true" />
                <span>Autonomous CI Daemon Active</span>
              </span>
              <span className="agent-version-tag">Docker Sandbox v2.4</span>
            </div>
            <h2 className="agent-banner-title">
              Monitoring builds across {selectedRepo === 'all' ? 'all repositories' : selectedRepo}
            </h2>
            <p className="agent-banner-desc">
              When a workflow fails, Soigné extracts the error log, isolates the regression in a Docker sandbox, verifies the patch, and opens a clean pull request for review.
            </p>
          </div>
        </div>

        <div className="agent-banner-telemetry">
          <div className="telemetry-item">
            <span className="telemetry-label">Monitored Repos</span>
            <span className="telemetry-val">{repos.filter((r) => r.monitored).length} Active</span>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Sandbox Engine</span>
            <span className="telemetry-val">Docker v2.4 <span className="telemetry-sub">(ready)</span></span>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Webhook Listener</span>
            <span className="telemetry-val">Armed &amp; Listening</span>
          </div>
        </div>
      </section>

      {/* 3. Status Strip (Tokens left today, Failures · 30d, Fixes verified, Merge rate) */}
      <section className="status-strip" aria-label="System status overview">
        {isLoading && !stats ? (
          <div className="stat-cards-skeleton">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="stat-card-skeleton-box">
                <Skeleton width={60} height={32} />
                <Skeleton width={110} height={12} />
              </div>
            ))}
          </div>
        ) : (
          <div className="stat-cards-grid">
            {/* 1. Tokens left today */}
            <UsageCard usage={tokenUsage} />

            {/* 2. Failures · 30d */}
            <StatCard
              label="Failures · 30d"
              value={stats?.failuresDetected30d ?? runs.length}
            />

            {/* 3. Fixes verified */}
            <StatCard
              label="Fixes verified"
              value={stats?.fixesVerified ?? 0}
            />

            {/* 4. Merge rate */}
            <StatCard
              label="Merge rate"
              value={stats?.mergeRate ?? 0}
              suffix="%"
            />
          </div>
        )}
      </section>

      {/* 4. Visual Intelligence & Operations Grid (2-Column SaaS Layout) */}
      <section className="dashboard-intel-grid" aria-label="Autonomous operations & healing intelligence">
        {/* Left Column: Velocity Chart + Latest Verified PR Spotlight */}
        <div className="intel-col-main">
          <HealingVelocityChart runs={runs} />
          <LatestPrSpotlight run={latestVerifiedPr} />
        </div>

        {/* Right Column: Repos Health Watch + Sandbox Fleet + Root Cause */}
        <div className="intel-col-side">
          <RepoHealthWidget repos={repos} />
          <SandboxFleetWidget repos={repos} />
          <RootCauseWidget runs={runs} />
        </div>
      </section>

      {/* 5. Error Banner */}
      {error && (
        <div className="dashboard-error-box" role="alert">
          <span className="error-text">{error}</span>
          <button
            type="button"
            className="error-retry-btn"
            onClick={() => fetchDashboardData(false)}
          >
            Retry
          </button>
        </div>
      )}

      {/* 6. Live Activity List */}
      <section className="activity-section" aria-label="Live CI/CD healing activity">
        <div className="activity-header-bar">
          <div className="activity-title-group">
            <h2 className="activity-title">Live activity</h2>
            <span
              className="live-indicator-pill"
              title="Updates every 5 seconds"
              tabIndex={0}
              aria-label="Live updates every 5 seconds"
            >
              <span className="live-dot" aria-hidden="true" />
              <span>Live</span>
            </span>
          </div>

          {/* Segmented Status Control with Dynamic Counts */}
          <div className="status-segmented-control" role="tablist" aria-label="Filter runs by status">
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'all'}
              className={`segment-btn ${statusFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              <span>All</span>
              <span className="seg-count">{filterCounts.all}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'in_progress'}
              className={`segment-btn ${statusFilter === 'in_progress' ? 'is-active' : ''}`}
              onClick={() => setStatusFilter('in_progress')}
            >
              <span>In progress</span>
              <span className="seg-count">{filterCounts.in_progress}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'pr_opened'}
              className={`segment-btn ${statusFilter === 'pr_opened' ? 'is-active' : ''}`}
              onClick={() => setStatusFilter('pr_opened')}
            >
              <span>PR opened</span>
              <span className="seg-count">{filterCounts.pr_opened}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'merged'}
              className={`segment-btn ${statusFilter === 'merged' ? 'is-active' : ''}`}
              onClick={() => setStatusFilter('merged')}
            >
              <span>Merged</span>
              <span className="seg-count">{filterCounts.merged}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'failed'}
              className={`segment-btn ${statusFilter === 'failed' ? 'is-active' : ''}`}
              onClick={() => setStatusFilter('failed')}
            >
              <span>Failed</span>
              <span className="seg-count">{filterCounts.failed}</span>
            </button>
          </div>
        </div>

        {/* Activity Rows Card */}
        <div className="activity-card">
          {isLoading ? (
            <div className="activity-skeleton-list">
              {[1, 2, 3].map((n) => (
                <div key={n} className="activity-skeleton-row">
                  <div className="skeleton-main-block">
                    <Skeleton width={140} height={14} />
                    <Skeleton width="80%" height={16} />
                  </div>
                  <Skeleton width={90} height={22} borderRadius={9999} />
                </div>
              ))}
            </div>
          ) : filteredRuns.length === 0 ? (
            <div className="dashboard-empty-state" role="status">
              <img
                src="/github_login_teddy_assets/main-bears/bear-repo-eating.png"
                alt=""
                className="empty-state-bear-img"
                aria-hidden="true"
              />
              <h3 className="empty-state-title">
                {statusFilter === 'all' ? 'All builds green.' : 'No runs match this filter.'}
              </h3>
              <p className="empty-state-subtitle">
                {statusFilter === 'all'
                  ? 'Soigné is actively listening for failing CI workflows. When a build breaks, investigation triggers automatically.'
                  : 'There are currently no CI runs with this status.'}
              </p>
            </div>
          ) : (
            <div className="activity-list" role="feed" aria-label="CI healing run activity feed">
              {filteredRuns.map((run) => (
                <RunRow key={run.id} run={run} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default DashboardPage;
