import React from 'react';
import { Link } from 'react-router-dom';
import { Search, Hammer, Shield, FileCheck, TrendingUp } from 'lucide-react';

const MythonosDashboard: React.FC = () => {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-white">Mythonos</h1>
        <p className="text-slate-400 mt-1">AI Security Posture · Discover · Forge · Guard</p>
      </header>

      <div className="rounded-mxl bg-gradient-to-br from-primary-800/40 to-canvas-elevated border border-primary-700/40 p-6 shadow-glow-violet">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-primary-200 text-xs uppercase tracking-wide">Mythonos AI Security Score</p>
            <p className="text-5xl font-semibold text-white mt-2 font-mono">—/100</p>
            <p className="text-slate-400 text-sm mt-1">Pendiente: registrar al menos un agente o lanzar primera scan.</p>
          </div>
          <TrendingUp className="w-12 h-12 text-primary-300" />
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <ProductCard
          to="/discover"
          icon={<Search className="w-5 h-5" />}
          name="Discover"
          desc="Inventario shadow AI"
          cta="Run scan"
        />
        <ProductCard
          to="/forge"
          icon={<Hammer className="w-5 h-5" />}
          name="Forge"
          desc="Red team continuo"
          cta="Launch campaign"
        />
        <ProductCard
          to="/guard"
          icon={<Shield className="w-5 h-5" />}
          name="Guard"
          desc="Runtime protection"
          cta="Deploy Probe"
        />
        <ProductCard
          to="/compliance"
          icon={<FileCheck className="w-5 h-5" />}
          name="Compliance"
          desc="EU AI Act · ISO 42001"
          cta="Generate report"
        />
      </div>

      <div className="rounded-mxl border border-canvas-border bg-canvas-elevated p-6">
        <h3 className="text-white font-medium">Top risks</h3>
        <p className="text-slate-400 text-sm mt-2">Sin findings aún. Conecta tu primer modelo o repo desde Integrations.</p>
      </div>
    </div>
  );
};

const ProductCard: React.FC<{ to: string; icon: React.ReactNode; name: string; desc: string; cta: string }> = ({ to, icon, name, desc, cta }) => (
  <Link
    to={to}
    className="rounded-mxl border border-canvas-border bg-canvas-elevated p-5 hover:border-primary-600 hover:shadow-glow-violet transition group"
  >
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-primary-900/50 text-primary-300 flex items-center justify-center group-hover:bg-primary-700/50 transition">
        {icon}
      </div>
      <div>
        <h3 className="text-white font-medium">{name}</h3>
        <p className="text-slate-400 text-xs">{desc}</p>
      </div>
    </div>
    <p className="text-primary-300 text-sm mt-4 group-hover:text-primary-200">{cta} →</p>
  </Link>
);

export default MythonosDashboard;
