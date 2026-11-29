import React from 'react';
import { Link } from 'react-router-dom';
import {
  GitBranch,
  CheckCircle2,
  ExternalLink,
  ArrowRight,
  Clock,
  Layers,
  ShieldCheck,
  GitPullRequest,
} from 'lucide-react';
import type { Run } from '../../types';
import './LatestPrSpotlight.css';

interface LatestPrSpotlightProps {
  run: Run | null;
}

export const LatestPrSpotlight: React.FC<LatestPrSpotlightProps> = ({ run }) => {
  if (!run) {
    return (
      <div className="pr-spotlight-card pr-spotlight-empty">
        <div className="spotlight-top-badge-row">
          <div className="spotlight-badge-left">
            <span className="spotlight-verified-chip" style={{ background: '#f8fafc', borderColor: '#e2e8f0', color: '#64748b' }}>
              <GitPullRequest size={13} style={{ color: '#94a3b8' }} />
              <span>Verified Pull Requests</span>
            </span>
            <span className="sandbox-node-tag">Docker Sandbox Armed</span>
          </div>
        </div>

        <div className="spotlight-content-body">
          <h4 className="spotlight-title">No pull requests opened yet</h4>
          <p className="spotlight-rootcause" style={{ color: '#64748b' }}>
            Standing by on connected repositories. When a CI failure is intercepted and verified in the Docker sandbox, the generated pull request and diff telemetry will be highlighted here.
          </p>
        </div>
      </div>
    );
  }

  const turnaroundText = run.duration ? `${run.duration} turnaround` : 'running...';
  const prLabel = run.prNumber ? `PR #${run.prNumber}` : 'PR';

  return (
    <div className="pr-spotlight-card">
      <div className="spotlight-top-badge-row">
        <div className="spotlight-badge-left">
          <span className="spotlight-verified-chip">
            <CheckCircle2 size={13} className="chip-icon-emerald" />
            <span>Latest Verified Pull Request</span>
          </span>
          <span className="sandbox-node-tag">Docker Sandbox Verified</span>
        </div>

        <div className="spotlight-time-tag">
          <Clock size={12} />
          <span>{turnaroundText}</span>
        </div>
      </div>

      <div className="spotlight-content-body">
        <h4 className="spotlight-title">{run.commitMessage || 'CI build failure fix'}</h4>
        <p className="spotlight-rootcause">
          <strong>Root Cause:</strong> {run.rootCause || 'Investigating regression'}
        </p>

        {/* Metadata Badges */}
        <div className="spotlight-meta-row">
          <span className="meta-pill repo-pill">
            <Layers size={12} />
            <span>{run.repo}</span>
          </span>

          <span className="meta-pill branch-pill font-mono">
            <GitBranch size={12} />
            <span>{run.branch}</span>
          </span>

          <span className="meta-pill hash-pill font-mono">
            {run.commitHash}
          </span>

          {run.patch && (
            <span className="meta-pill diff-pill">
              <span className="diff-plus">+{run.patch.additions}</span>
              <span className="diff-slash">/</span>
              <span className="diff-minus">-{run.patch.deletions} lines</span>
            </span>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="spotlight-action-row">
        {run.prUrl ? (
          <a
            href={run.prUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-spotlight-gh"
          >
            <span>Review {prLabel} on GitHub</span>
            <ExternalLink size={12} />
          </a>
        ) : (
          <span className="spotlight-pr-pending">
            <ShieldCheck size={13} />
            <span>{prLabel} opened on GitHub</span>
          </span>
        )}

        <Link to={`/runs/${run.id}`} className="btn-spotlight-inspect">
          <span>Inspect Sandbox Run</span>
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
};

export default LatestPrSpotlight;
