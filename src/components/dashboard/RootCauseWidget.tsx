import React, { useMemo } from 'react';
import { Cpu } from 'lucide-react';
import type { Run } from '../../types';
import './RootCauseWidget.css';

interface RootCauseCategory {
  label: string;
  percentage: number;
  count: number;
  colorClass: string;
}

interface RootCauseWidgetProps {
  runs?: Run[];
}

export const RootCauseWidget: React.FC<RootCauseWidgetProps> = ({ runs = [] }) => {
  const categories = useMemo<RootCauseCategory[]>(() => {
    if (!runs || runs.length === 0) return [];

    let syntaxCount = 0;
    let depCount = 0;
    let assertionCount = 0;
    let otherCount = 0;

    for (const r of runs) {
      const text = `${r.rootCause || ''} ${r.failureReason || ''} ${r.commitMessage || ''}`.toLowerCase();
      if (text.includes('syntax') || text.includes('type') || text.includes('unexpected') || text.includes('token')) {
        syntaxCount++;
      } else if (text.includes('module') || text.includes('package') || text.includes('depend') || text.includes('import')) {
        depCount++;
      } else if (text.includes('assert') || text.includes('expect') || text.includes('test') || text.includes('failed')) {
        assertionCount++;
      } else {
        otherCount++;
      }
    }

    const total = runs.length;
    const cats: RootCauseCategory[] = [];

    if (syntaxCount > 0) {
      cats.push({
        label: 'Syntax & Type Regressions',
        percentage: Math.round((syntaxCount / total) * 100),
        count: syntaxCount,
        colorClass: 'bar-indigo',
      });
    }
    if (assertionCount > 0) {
      cats.push({
        label: 'Test & Assertion Failures',
        percentage: Math.round((assertionCount / total) * 100),
        count: assertionCount,
        colorClass: 'bar-emerald',
      });
    }
    if (depCount > 0) {
      cats.push({
        label: 'Dependency & Module Issues',
        percentage: Math.round((depCount / total) * 100),
        count: depCount,
        colorClass: 'bar-slate',
      });
    }
    if (otherCount > 0) {
      cats.push({
        label: 'Runtime & Build Exceptions',
        percentage: Math.round((otherCount / total) * 100),
        count: otherCount,
        colorClass: 'bar-slate',
      });
    }

    return cats;
  }, [runs]);

  return (
    <div className="rootcause-widget-card">
      <div className="rootcause-header">
        <div className="rootcause-title-wrap">
          <Cpu size={16} className="rootcause-icon" />
          <h4 className="rootcause-title">AI Root-Cause Distribution</h4>
        </div>
        <span className="rootcause-sub-badge">Last 30 Days</span>
      </div>

      {categories.length === 0 ? (
        <div className="rootcause-empty-state" style={{ padding: '12px 0', fontSize: '12px', color: 'var(--gh-text-muted, #64748b)' }}>
          No root-cause telemetry yet. AI categorizations will appear here as CI failures are investigated.
        </div>
      ) : (
        <div className="rootcause-bars-list">
          {categories.map((cat) => (
            <div key={cat.label} className="rootcause-item">
              <div className="rootcause-label-row">
                <span className="rootcause-cat-name">{cat.label}</span>
                <span className="rootcause-cat-percent">{cat.percentage}%</span>
              </div>
              <div className="rootcause-track" aria-hidden="true">
                <div
                  className={`rootcause-fill ${cat.colorClass}`}
                  style={{ width: `${cat.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default RootCauseWidget;
