import React from 'react';
import { Shield, Activity, AlertCircle, Settings as SettingsIcon, Plus } from 'lucide-react';

const Guard: React.FC = () => {
  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-3">
            <Shield className="w-7 h-7 text-primary-400" /> Guard
          </h1>
          <p className="text-slate-400 mt-1">
            Observabilidad y protección runtime de agentes/MCP en producción. Probe Go +
            Policy engine OPA.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="rounded-mxl bg-canvas-elevated hover:bg-canvas-raised border border-canvas-border px-4 py-2 text-slate-200 text-sm font-medium inline-flex items-center gap-2">
            <SettingsIcon className="w-4 h-4" /> Policies
          </button>
          <button className="rounded-mxl bg-primary-600 hover:bg-primary-500 px-4 py-2 text-white text-sm font-medium shadow-glow-violet inline-flex items-center gap-2">
            <Plus className="w-4 h-4" /> Register agent
          </button>
        </div>
      </header>

      <div className="grid md:grid-cols-4 gap-4">
        <StatCard label="Active agents" value="0" />
        <StatCard label="Traces/min" value="0" />
        <StatCard label="Policy denials (24h)" value="0" />
        <StatCard label="Open incidents" value="0" accent="danger" />
      </div>

      <div className="rounded-mxl border border-canvas-border bg-canvas-elevated p-6">
        <h3 className="text-white font-medium flex items-center gap-2">
          <Activity className="w-5 h-5 text-primary-400" /> Live traces
        </h3>
        <div className="mt-6 text-center py-12">
          <AlertCircle className="w-10 h-10 text-slate-500 mx-auto mb-3" />
          <p className="text-slate-400 text-sm">No traces yet. Deploy a Probe to start.</p>
          <code className="block mt-4 text-xs font-mono text-primary-300 bg-canvas-raised p-3 rounded mx-auto max-w-2xl text-left">
            $ docker run -d \
            <br />&nbsp;&nbsp;-e MYTHONOS_API_KEY=... \
            <br />&nbsp;&nbsp;-e MYTHONOS_AGENT_ID=... \
            <br />&nbsp;&nbsp;-e PROBE_UPSTREAM=https://api.openai.com \
            <br />&nbsp;&nbsp;-p 8443:8443 ghcr.io/mythonos/probe:latest
          </code>
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string; accent?: 'danger' | 'success' | 'warn' }> = ({ label, value, accent }) => {
  const color =
    accent === 'danger' ? 'text-accent-danger' :
    accent === 'success' ? 'text-accent-success' :
    accent === 'warn' ? 'text-accent-warn' :
    'text-primary-300';
  return (
    <div className="rounded-mxl border border-canvas-border bg-canvas-elevated p-5">
      <p className="text-slate-400 text-xs uppercase tracking-wide">{label}</p>
      <p className={`text-3xl font-semibold mt-2 ${color}`}>{value}</p>
    </div>
  );
};

export default Guard;
