import React from 'react';
import { Server, Terminal } from 'lucide-react';
import type { Repo } from '../../types';
import './SandboxFleetWidget.css';

interface SandboxFleetWidgetProps {
  repos?: Repo[];
}

export const SandboxFleetWidget: React.FC<SandboxFleetWidgetProps> = ({ repos = [] }) => {
  const monitored = repos.filter((r) => r.monitored);

  const nodes = monitored.length > 0
    ? monitored.map((r, idx) => ({
        id: `node-${r.id}`,
        name: `Sandbox Worker ${idx + 1}`,
        runtime: `${r.language || 'Node.js 22'} / Docker Alpine`,
        status: 'active' as const,
        currentTask: `Armed for ${r.name} webhook events`,
      }))
    : [
        {
          id: 'sbx-idle',
          name: 'Docker Sandbox Engine',
          runtime: 'Docker Engine (Local)',
          status: 'idle' as const,
          currentTask: 'Standing by — Connect a repository to arm runners',
        },
      ];

  const activeCount = monitored.length;

  return (
    <div className="sandbox-fleet-widget-card">
      <div className="fleet-widget-header">
        <div className="fleet-title-wrap">
          <Server size={16} className="fleet-icon" />
          <h4 className="fleet-title">Docker Sandbox Fleet</h4>
        </div>
        <span className="fleet-status-pill">
          <span className="fleet-pulse-dot" />
          <span>{activeCount > 0 ? `${activeCount} Worker${activeCount > 1 ? 's' : ''} Armed` : 'Engine Ready'}</span>
        </span>
      </div>

      <div className="fleet-nodes-list">
        {nodes.map((node) => (
          <div key={node.id} className="fleet-node-item">
            <div className="node-icon-frame">
              <Terminal size={13} />
            </div>

            <div className="node-info-col">
              <div className="node-headline">
                <span className="node-name">{node.name}</span>
                <span className="node-runtime font-mono">{node.runtime}</span>
              </div>
              <span className="node-task-desc">{node.currentTask}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SandboxFleetWidget;
