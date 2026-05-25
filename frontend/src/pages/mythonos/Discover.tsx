import React from 'react';
import { Search, Plus, Cloud, GitBranch, Database, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const Discover: React.FC = () => {
  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-3">
            <Search className="w-7 h-7 text-primary-400" /> Discover
          </h1>
          <p className="text-slate-400 mt-1">
            Inventario de shadow AI: modelos, agentes, datasets, API keys y prompts en uso.
          </p>
        </div>
        <button className="rounded-mxl bg-primary-600 hover:bg-primary-500 px-4 py-2 text-white text-sm font-medium shadow-glow-violet inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> New scan
        </button>
      </header>

      <div className="grid md:grid-cols-3 gap-4">
        <ScannerCard
          icon={<Cloud className="w-5 h-5" />}
          name="Cloud scan"
          desc="AWS Bedrock + SageMaker, Azure OpenAI + AI Foundry, Vertex AI, GCP Model Garden."
        />
        <ScannerCard
          icon={<GitBranch className="w-5 h-5" />}
          name="Code scan"
          desc="GitHub, GitLab, Bitbucket — detecta SDKs openai, anthropic, langchain, llamaindex y secretos."
        />
        <ScannerCard
          icon={<Database className="w-5 h-5" />}
          name="SaaS scan"
          desc="Microsoft 365 Copilot, Slack AI, Notion AI, Atlassian Intelligence, Google Duet."
        />
      </div>

      <EmptyState />
    </div>
  );
};

const ScannerCard: React.FC<{ icon: React.ReactNode; name: string; desc: string }> = ({ icon, name, desc }) => (
  <div className="rounded-mxl border border-canvas-border bg-canvas-elevated p-5 hover:border-primary-700 transition">
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-primary-900/50 text-primary-300 flex items-center justify-center">{icon}</div>
      <h3 className="text-white font-medium">{name}</h3>
    </div>
    <p className="text-slate-400 text-sm mt-3 leading-relaxed">{desc}</p>
  </div>
);

const EmptyState: React.FC = () => (
  <div className="rounded-mxl border border-dashed border-canvas-border bg-canvas-elevated/40 p-10 text-center">
    <Sparkles className="w-10 h-10 text-primary-400 mx-auto mb-3" />
    <h3 className="text-white text-lg font-medium">Run your first scan</h3>
    <p className="text-slate-400 text-sm mt-2 max-w-md mx-auto">
      Conecta un proveedor cloud o un repo y descubrirás todo el AI desplegado en tu organización.
    </p>
    <Link
      to="/integrations"
      className="mt-4 inline-block text-primary-300 hover:text-primary-200 text-sm underline underline-offset-4"
    >
      Configurar primer connector →
    </Link>
  </div>
);

export default Discover;
