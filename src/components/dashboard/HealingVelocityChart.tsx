import React, { useState, useMemo } from 'react';
import { CheckCircle2, TrendingUp, Clock } from 'lucide-react';
import type { Run } from '../../types';
import './HealingVelocityChart.css';

interface DayPoint {
  id: string;
  day: string;
  date: string;
  x: number;
  intercepted: number;
  healed: number;
}

interface HealingVelocityChartProps {
  runs?: Run[];
}

export const HealingVelocityChart: React.FC<HealingVelocityChartProps> = ({ runs = [] }) => {
  const [activePoint, setActivePoint] = useState<DayPoint | null>(null);

  // Compute 7 days dynamically ending today
  const timelinePoints: DayPoint[] = useMemo(() => {
    const points: DayPoint[] = [];
    const now = new Date();

    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getTime() - (6 - i) * 86400000);
      const isoDate = d.toISOString().split('T')[0];
      const day = d.toLocaleDateString('en-US', { weekday: 'short' });
      const date = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });

      const dayRuns = runs.filter((r) => r.createdAt && r.createdAt.split('T')[0] === isoDate);
      const intercepted = dayRuns.length;
      const healed = dayRuns.filter((r) => r.status === 'PR opened' || r.status === 'Merged').length;

      points.push({
        id: `p${i + 1}`,
        day,
        date,
        x: 40 + i * 80,
        intercepted,
        healed,
      });
    }

    return points;
  }, [runs]);

  const totalIntercepted = useMemo(() => {
    return timelinePoints.reduce((sum, p) => sum + p.intercepted, 0);
  }, [timelinePoints]);

  const totalHealed = useMemo(() => {
    return timelinePoints.reduce((sum, p) => sum + p.healed, 0);
  }, [timelinePoints]);

  const passRatePercent = totalIntercepted > 0 ? Math.round((totalHealed / totalIntercepted) * 100) : 0;

  // Average resolution duration
  const avgDurationText = useMemo(() => {
    const runsWithDuration = runs.filter((r) => r.duration && r.duration !== 'running...' && r.duration !== 're-running...');
    if (runsWithDuration.length === 0) return '—';
    const totalSecs = runsWithDuration.reduce((acc, r) => {
      const parsed = parseInt(r.duration || '0', 10);
      return acc + (isNaN(parsed) ? 0 : parsed);
    }, 0);
    const avgSec = Math.round(totalSecs / runsWithDuration.length);
    return `${avgSec}s turnaround`;
  }, [runs]);

  // Max value for scaling Y coordinates
  const maxVal = Math.max(4, ...timelinePoints.map((p) => Math.max(p.intercepted, p.healed)));
  const getY = (val: number) => 125 - (val / maxVal) * 95;

  const interceptedCoords = timelinePoints.map((p) => ({ x: p.x, y: getY(p.intercepted) }));
  const healedCoords = timelinePoints.map((p) => ({ x: p.x, y: getY(p.healed) }));

  // Catmull-Rom or smooth cubic Bezier path generator
  const createSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cp1x = p0.x + (p1.x - p0.x) / 2;
      const cp1y = p0.y;
      const cp2x = p0.x + (p1.x - p0.x) / 2;
      const cp2y = p1.y;
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const interceptedLinePath = createSmoothPath(interceptedCoords);
  const healedLinePath = createSmoothPath(healedCoords);

  // Closed area paths for gradient fills
  const interceptedAreaPath = interceptedCoords.length > 0
    ? `${interceptedLinePath} L ${interceptedCoords[interceptedCoords.length - 1].x} 135 L ${interceptedCoords[0].x} 135 Z`
    : '';
  const healedAreaPath = healedCoords.length > 0
    ? `${healedLinePath} L ${healedCoords[healedCoords.length - 1].x} 135 L ${healedCoords[0].x} 135 Z`
    : '';

  return (
    <div className="timeline-chart-card">
      <div className="timeline-card-header">
        <div className="timeline-title-group">
          <div className="timeline-icon-wrap">
            <TrendingUp size={16} />
          </div>
          <div>
            <h3 className="timeline-card-title">7-Day CI Self-Healing Timeline</h3>
            <p className="timeline-card-desc">Continuous telemetry: failures intercepted vs patches verified in sandbox</p>
          </div>
        </div>

        <div className="timeline-legend">
          <div className="legend-item">
            <span className="legend-bullet bullet-intercepted" />
            <span className="legend-label">Intercepted Failures ({totalIntercepted})</span>
          </div>
          <div className="legend-item">
            <span className="legend-bullet bullet-healed" />
            <span className="legend-label">Verified &amp; Healed PRs ({totalHealed})</span>
          </div>
        </div>
      </div>

      {/* SVG Interactive Timeline Wave */}
      <div className="timeline-svg-container">
        <svg
          viewBox="0 0 560 145"
          className="timeline-svg-canvas"
          preserveAspectRatio="none"
          role="img"
          aria-label="7-Day CI Self-Healing Timeline Chart"
        >
          <defs>
            <linearGradient id="gradIntercepted" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
            </linearGradient>

            <linearGradient id="gradHealed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>

            <filter id="glowLine" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#6366f1" floodOpacity="0.2" />
            </filter>
          </defs>

          {/* Horizontal Reference Lines */}
          <line x1="20" y1="30" x2="540" y2="30" stroke="#f1f5f9" strokeDasharray="3 3" strokeWidth="1" />
          <line x1="20" y1="75" x2="540" y2="75" stroke="#f1f5f9" strokeDasharray="3 3" strokeWidth="1" />
          <line x1="20" y1="125" x2="540" y2="125" stroke="#e2e8f0" strokeWidth="1" />

          {/* Area Fills */}
          {interceptedAreaPath && <path d={interceptedAreaPath} fill="url(#gradIntercepted)" />}
          {healedAreaPath && <path d={healedAreaPath} fill="url(#gradHealed)" />}

          {/* Stroke Lines */}
          {interceptedLinePath && (
            <path
              d={interceptedLinePath}
              fill="none"
              stroke="#6366f1"
              strokeWidth="2.5"
              strokeLinecap="round"
              filter="url(#glowLine)"
            />
          )}
          {healedLinePath && (
            <path
              d={healedLinePath}
              fill="none"
              stroke="#10b981"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}

          {/* Interactive Hover Vertical Guide */}
          {activePoint && (
            <line
              x1={activePoint.x}
              y1="15"
              x2={activePoint.x}
              y2="125"
              stroke="#0f172a"
              strokeDasharray="2 2"
              strokeWidth="1.2"
              opacity="0.6"
            />
          )}

          {/* Circular Milestone Nodes */}
          {timelinePoints.map((p) => {
            const yIntercepted = getY(p.intercepted);
            const yHealed = getY(p.healed);
            const isHovered = activePoint?.id === p.id;

            return (
              <g key={p.id}>
                <circle
                  cx={p.x}
                  cy={yIntercepted}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#ffffff"
                  stroke="#6366f1"
                  strokeWidth={isHovered ? 3 : 2}
                  className="timeline-node"
                />
                <circle
                  cx={p.x}
                  cy={yHealed}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#ffffff"
                  stroke="#10b981"
                  strokeWidth={isHovered ? 3 : 2}
                  className="timeline-node"
                />
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip Card */}
        {activePoint && (
          <div
            className="timeline-floating-tooltip"
            style={{ left: `${(activePoint.x / 560) * 100}%` }}
          >
            <span className="tooltip-date-badge">{activePoint.date}</span>
            <div className="tooltip-line">
              <span className="tooltip-dot bullet-intercepted" />
              <span>{activePoint.intercepted} Intercepted</span>
            </div>
            <div className="tooltip-line">
              <span className="tooltip-dot bullet-healed" />
              <span>{activePoint.healed} Patches Verified</span>
            </div>
          </div>
        )}

        {/* X-Axis Timeline Days Bar */}
        <div className="timeline-days-axis">
          {timelinePoints.map((p) => {
            const isHovered = activePoint?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`axis-day-btn ${isHovered ? 'is-active' : ''}`}
                onMouseEnter={() => setActivePoint(p)}
                onMouseLeave={() => setActivePoint(null)}
                onFocus={() => setActivePoint(p)}
                onBlur={() => setActivePoint(null)}
              >
                <span className="day-name">{p.day}</span>
                <span className="day-subdate">{p.date.split(' ')[1]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Metrics Strip */}
      <div className="timeline-footer-bar">
        <div className="footer-metric-pill">
          <Clock size={13} className="pill-icon text-indigo" />
          <span>Average Resolution: <strong>{avgDurationText}</strong></span>
        </div>
        <div className="footer-metric-pill">
          <CheckCircle2 size={13} className="pill-icon text-emerald" />
          <span>Verification Pass Rate: <strong>{passRatePercent}% ({totalHealed} of {totalIntercepted})</strong></span>
        </div>
      </div>
    </div>
  );
};

export default HealingVelocityChart;
