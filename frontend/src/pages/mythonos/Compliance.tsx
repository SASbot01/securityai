import React from 'react';
import { FileCheck, Download, Shield } from 'lucide-react';

const FRAMEWORKS = [
  { id: 'eu_ai_act', name: 'EU AI Act', desc: 'Reglamento (UE) 2024/1689 — Article 9, 10, 14, 15, 50, 55' },
  { id: 'iso_42001', name: 'ISO/IEC 42001:2023', desc: 'AI Management System' },
  { id: 'nist_ai_rmf', name: 'NIST AI RMF 1.0', desc: 'Risk Management Framework + Generative AI Profile' },
  { id: 'owasp_llm', name: 'OWASP LLM Top 10 (2025)', desc: 'Prompt Injection · Insecure Output · Training Data Poisoning · ...' },
  { id: 'owasp_agentic', name: 'OWASP Agentic AI Top 10', desc: 'Tool poisoning · Permission escalation · Memory injection · ...' },
  { id: 'mitre_atlas', name: 'MITRE ATLAS', desc: 'Adversarial Threat Landscape for AI Systems' },
  { id: 'soc2', name: 'SOC 2 Type II', desc: 'Extensión AI controls' },
];

const Compliance: React.FC = () => {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-white flex items-center gap-3">
          <FileCheck className="w-7 h-7 text-primary-400" /> Compliance
        </h1>
        <p className="text-slate-400 mt-1">
          Mapeo bidireccional findings ↔ controles. Genera evidencia auditable en PDF, CSV o JSON.
        </p>
      </header>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {FRAMEWORKS.map(f => (
          <div key={f.id} className="rounded-mxl border border-canvas-border bg-canvas-elevated p-5">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="text-white font-medium">{f.name}</h3>
                <p className="text-slate-400 text-sm mt-1 leading-relaxed">{f.desc}</p>
              </div>
              <Shield className="w-5 h-5 text-primary-400 flex-shrink-0" />
            </div>
            <div className="mt-4 flex items-center justify-between text-xs">
              <span className="text-slate-500">Coverage: <span className="text-slate-300 font-mono">—</span></span>
              <button className="text-primary-300 hover:text-primary-200 inline-flex items-center gap-1">
                <Download className="w-3 h-3" /> Report
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Compliance;
