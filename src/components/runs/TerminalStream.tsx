import React, { useState, useEffect, useRef } from 'react';
import { Terminal, Copy, Check, Radio } from 'lucide-react';
import type { TerminalLogEntry } from '../../types';
import './TerminalStream.css';

interface TerminalStreamProps {
  logs: TerminalLogEntry[];
  isRunning: boolean;
  runId?: string;
}

export const TerminalStream: React.FC<TerminalStreamProps> = ({
  logs,
  isRunning,
  runId,
}) => {
  const [copied, setCopied] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const bodyRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new logs if user hasn't toggled it off
  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  const handleCopy = async () => {
    try {
      const plainText = logs
        .map((entry) => `[${formatTime(entry.timestamp)}] [${entry.level.toUpperCase()}] ${entry.line}`)
        .join('\n');
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  function formatTime(isoString: string): string {
    try {
      const d = new Date(isoString);
      return d.toTimeString().split(' ')[0] ?? isoString;
    } catch {
      return isoString;
    }
  }

  return (
    <div className="terminal-stream-container" role="region" aria-label="Autonomous Execution Terminal">
      {/* Header bar */}
      <div className="terminal-header">
        <div className="terminal-header-left">
          <div className="terminal-dots">
            <span className="terminal-dot dot-red" />
            <span className="terminal-dot dot-yellow" />
            <span className="terminal-dot dot-green" />
          </div>

          <div className="terminal-title-group">
            <Terminal size={15} className="terminal-title-icon" />
            <span>Autonomous Execution Terminal</span>
            {runId && <span style={{ color: '#8b949e', fontSize: '11px' }}>({runId.slice(0, 8)})</span>}
          </div>

          {isRunning ? (
            <span className="terminal-badge-live">
              <span className="terminal-live-pulse" />
              Live SSE
            </span>
          ) : (
            <span className="terminal-badge-done">Completed</span>
          )}
        </div>

        <div className="terminal-header-right">
          <label className="terminal-autoscroll-toggle">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            <span>Auto-scroll</span>
          </label>

          <button
            type="button"
            className="terminal-btn-action"
            onClick={handleCopy}
            title="Copy entire console output"
          >
            {copied ? <Check size={13} style={{ color: '#34d399' }} /> : <Copy size={13} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Terminal log stream body */}
      <div className="terminal-body" ref={bodyRef}>
        {logs.length === 0 ? (
          <div className="terminal-empty-state">
            <Radio size={24} style={{ color: '#30363d' }} />
            <span>Waiting for execution telemetry from backend...</span>
          </div>
        ) : (
          logs.map((entry, idx) => (
            <div key={`${entry.timestamp}-${idx}`} className={`terminal-line terminal-line-${entry.level}`}>
              <span className="terminal-timestamp">{formatTime(entry.timestamp)}</span>
              <span className={`terminal-tag tag-${entry.level}`}>{entry.level}</span>
              <span className="terminal-text">{entry.line}</span>
            </div>
          ))
        )}

        {isRunning && (
          <div className="terminal-cursor-line">
            <span className="terminal-timestamp"></span>
            <span className="terminal-cursor" />
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
};

export default TerminalStream;
