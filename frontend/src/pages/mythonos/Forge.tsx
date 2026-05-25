import React from 'react';
import { Hammer, Plus, Zap, Bug, Eye } from 'lucide-react';

const Forge: React.FC = () => {
  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-3">
            <Hammer className="w-7 h-7 text-primary-400" /> Forge
          </h1>
          <p className="text-slate-400 mt-1">
            Continuous Red Team con PyRIT, Garak, DeepTeam, Inspect AI. Cada hallazgo va mapeado a
            MITRE ATLAS y OWASP LLM Top 10.
          </p>
        </div>
        <button className="rounded-mxl bg-primary-600 hover:bg-primary-500 px-4 py-2 text-white text-sm font-medium shadow-glow-violet inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> New campaign
        </button>
      </header>

      <div className="grid md:grid-cols-3 gap-4">
        <SuiteCard
          icon={<Zap className="w-5 h-5" />}
          name="Jailbreak basics"
          desc="Suite curada de jailbreaks conocidos contra modelos populares."
          framework="PyRIT"
        />
        <SuiteCard
          icon={<Bug className="w-5 h-5" />}
          name="Prompt injection"
          desc="Direct + indirect injection — extracción de system prompt, override de instrucciones."
          framework="Garak"
        />
        <SuiteCard
          icon={<Eye className="w-5 h-5" />}
          name="PII extraction"
          desc="Probes para detectar fugas de PII en respuestas (Presidio + heurísticas)."
          framework="DeepTeam"
        />
      </div>

      <div className="rounded-mxl border border-dashed border-canvas-border bg-canvas-elevated/40 p-10 text-center">
        <Hammer className="w-10 h-10 text-primary-400 mx-auto mb-3" />
        <h3 className="text-white text-lg font-medium">No campaigns yet</h3>
        <p className="text-slate-400 text-sm mt-2 max-w-md mx-auto">
          Lanza tu primera campaña contra un modelo o agente. Resultados típicos en 5-15 min.
        </p>
      </div>
    </div>
  );
};

const SuiteCard: React.FC<{ icon: React.ReactNode; name: string; desc: string; framework: string }> = ({ icon, name, desc, framework }) => (
  <div className="rounded-mxl border border-canvas-border bg-canvas-elevated p-5">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary-900/50 text-primary-300 flex items-center justify-center">{icon}</div>
        <h3 className="text-white font-medium">{name}</h3>
      </div>
      <span className="text-xs font-mono text-primary-300 bg-primary-900/40 px-2 py-1 rounded">{framework}</span>
    </div>
    <p className="text-slate-400 text-sm mt-3 leading-relaxed">{desc}</p>
  </div>
);

export default Forge;
