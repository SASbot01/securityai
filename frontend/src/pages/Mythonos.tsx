// Mythonos — pentester con IA, versión simple para humanos.
//
// Diseño guiado por: lenguaje natural, no jerga, formulario en pasos,
// botón grande de acción, drawer con actividad traducida.
//
// API: /mythonos-api/* — sin cambios respecto a la versión técnica.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles, Globe, Server, Plug, Play, Square, RefreshCw, ChevronRight,
  ShieldCheck, AlertTriangle, CheckCircle2, Clock, Activity,
  Bug, Eye, Search, Swords, X, Settings as SettingsIcon, ChevronDown,
  PlusCircle, ListChecks, Home, Loader2, Trash2, CheckSquare,
  FileText, Mail, Map, ShieldAlert, Zap, XCircle, Copy,
} from 'lucide-react';

// ── Tipos ──
type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical';
type Confidence = 'low' | 'medium' | 'high';
type ScanStatus = 'queued' | 'running' | 'completed' | 'failed' | 'stopped';
type Intensity = 'passive' | 'active' | 'aggressive';
type TargetType = 'web' | 'api' | 'network';

interface Target {
  type: TargetType;
  url?: string;
  hosts?: string[];
}

interface Engagement {
  authorized: boolean;
  client?: string;
  intensity: Intensity;
  inScope: string;
  outOfScope: string;
  auth?: {
    loginUrl?: string;
    username?: string;
    password?: string;
    cookie?: string;
    token?: string;
  } | null;
  technologies?: string;
  notes?: string;
}

interface Scan {
  id: string;
  name: string;
  target: Target;
  engagement: Engagement;
  objective: string;
  model: string;
  status: ScanStatus;
  createdAt: string;
  updatedAt: string;
  iterations: number;
  usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheCreationTokens: number };
  findingsCount: number;
  error: string | null;
  summary?: string;
}

interface Finding {
  id: string;
  scanId: string;
  title: string;
  severity: Severity;
  cwe: string | null;
  location: string | null;
  description: string;
  reproduction: string;
  poc: string;
  confidence: Confidence;
  createdAt: string;
}

interface ModelInfo {
  id: string;
  label: string;
  family: string;
  contextWindow: number;
  maxOutputTokens: number;
  available: boolean;
  description: string;
}

interface AgentEvent {
  ts: string;
  type: string;
  iteration?: number;
  text?: string;
  name?: string;
  input?: unknown;
  preview?: string;
  isError?: boolean;
  error?: string;
  summary?: string;
}

// ── Helpers de presentación ──
const SEV_LABEL: Record<Severity, string> = {
  critical: 'Crítica',
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
  info: 'Informativa',
};

const SEV_COLOR: Record<Severity, string> = {
  critical: 'bg-red-600 text-white border-red-600',
  high:     'bg-red-500/15 text-red-300 border-red-500/40',
  medium:   'bg-amber-500/15 text-amber-300 border-amber-500/40',
  low:      'bg-blue-500/15 text-blue-300 border-blue-500/40',
  info:     'bg-slate-700/40 text-slate-300 border-slate-600',
};

const STATUS_LABEL: Record<ScanStatus, string> = {
  queued: 'En cola',
  running: 'Trabajando',
  completed: 'Terminado',
  failed: 'Con error',
  stopped: 'Detenido',
};

const STATUS_COLOR: Record<ScanStatus, string> = {
  queued: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  running: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  completed: 'text-blue-300 bg-blue-500/10 border-blue-500/30',
  failed: 'text-red-300 bg-red-500/10 border-red-500/30',
  stopped: 'text-slate-300 bg-slate-600/10 border-slate-600/40',
};

const StatusIcon: React.FC<{ s: ScanStatus; className?: string }> = ({ s, className = 'w-4 h-4' }) => {
  if (s === 'running') return <Loader2 className={`${className} animate-spin`} />;
  if (s === 'queued') return <Clock className={className} />;
  if (s === 'completed') return <CheckCircle2 className={className} />;
  if (s === 'failed') return <AlertTriangle className={className} />;
  return <Square className={className} />;
};

// "hace 2 minutos" en español
const timeAgo = (iso: string) => {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'hace unos segundos';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  return `hace ${Math.floor(diff / 86400)} d`;
};

// Traduce un evento técnico del agente a una línea natural en español.
function describeEvent(e: AgentEvent): { icon: string; text: string; tone: string } {
  if (e.type === 'agent_start')
    return { icon: '🚀', text: 'Iniciando análisis...', tone: 'text-purple-300' };
  if (e.type === 'agent_text' && e.text)
    return { icon: '💭', text: e.text.length > 200 ? e.text.slice(0, 200) + '…' : e.text, tone: 'text-slate-400 italic' };
  if (e.type === 'tool_use') {
    const name = e.name || '';
    const cmd = (e.input as { command?: string })?.command || '';
    if (name === 'run_shell') {
      const tool = cmd.split(/\s+/)[0] || 'comando';
      const friendly: Record<string, string> = {
        nmap: 'Escaneando puertos con nmap',
        nikto: 'Buscando vulnerabilidades web con nikto',
        whatweb: 'Identificando tecnologías del sitio',
        sqlmap: 'Probando inyección SQL',
        gobuster: 'Buscando rutas y archivos ocultos',
        ffuf: 'Fuzzing de parámetros',
        nuclei: 'Ejecutando plantillas de vulnerabilidades (nuclei)',
        curl: 'Haciendo petición HTTP',
        dig: 'Consultando DNS',
        host: 'Resolviendo DNS',
        openssl: 'Inspeccionando TLS/SSL',
        hydra: 'Probando credenciales',
      };
      return { icon: '🔧', text: friendly[tool] || `Ejecutando ${tool}`, tone: 'text-purple-300' };
    }
    if (name === 'list_dir') return { icon: '📁', text: 'Explorando directorio', tone: 'text-purple-300' };
    if (name === 'read_file') return { icon: '📄', text: 'Leyendo archivo', tone: 'text-purple-300' };
    if (name === 'write_file') return { icon: '✍️', text: 'Guardando notas', tone: 'text-purple-300' };
    if (name === 'report_finding') {
      const sev = (e.input as { severity?: string })?.severity || '';
      return { icon: '🐛', text: `Reportando vulnerabilidad ${sev}`, tone: 'text-red-300 font-semibold' };
    }
    if (name === 'finish_scan') return { icon: '🏁', text: 'Cerrando análisis', tone: 'text-blue-300' };
    return { icon: '🔧', text: `Acción: ${name}`, tone: 'text-purple-300' };
  }
  if (e.type === 'tool_result') {
    if (e.isError) return { icon: '⚠️', text: 'La acción dio un error, ajustando...', tone: 'text-amber-400' };
    return { icon: '✅', text: 'Resultado obtenido', tone: 'text-emerald-400' };
  }
  if (e.type === 'agent_done')
    return { icon: '🏁', text: 'Análisis finalizado', tone: 'text-blue-300 font-semibold' };
  if (e.type === 'agent_error')
    return { icon: '❌', text: `Error: ${e.error || 'desconocido'}`, tone: 'text-red-400' };
  if (e.type === 'end_turn') return { icon: '⏸️', text: 'Pausa breve', tone: 'text-slate-500' };
  return { icon: '·', text: e.type, tone: 'text-slate-500' };
}

const inputCls = 'w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-base focus:border-purple-500 focus:outline-none placeholder-slate-500';
const cardCls = 'bg-slate-900/60 border border-slate-800 rounded-2xl p-5';
const labelCls = 'block text-sm text-slate-300 mb-2';

const api = (path: string, opts?: RequestInit) =>
  fetch(`/mythonos-api${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...opts?.headers },
  });

// ── Componente principal ──
type Tab = 'home' | 'new' | 'scans' | 'findings' | 'learnings' | 'reports' | 'settings';

interface Learning {
  id: string;
  scope: 'global' | 'tech';
  technology: string | null;
  learning_type: 'technique' | 'fingerprint' | 'false_positive' | 'failure' | 'playbook';
  pattern: string;
  rationale: string | null;
  payload: string | null;
  cwe: string | null;
  confidence: number;
  status: 'pending' | 'approved' | 'rejected';
  source_scan_ids: string[];
  times_applied: number;
  approved_by?: string | null;
  rejected_by?: string | null;
  rejection_reason?: string | null;
  created_at: string;
  updated_at: string;
}

const Mythonos: React.FC = () => {
  const [tab, setTab] = useState<Tab>('home');
  const [scans, setScans] = useState<Scan[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [activeModel, setActiveModel] = useState<string>('');
  const [health, setHealth] = useState<{ ok: boolean; hasApiKey: boolean; activeModel: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedScan, setSelectedScan] = useState<Scan | null>(null);
  const [scanEvents, setScanEvents] = useState<AgentEvent[]>([]);
  const [scanFindings, setScanFindings] = useState<Finding[]>([]);
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [scansRes, findingsRes, modelsRes, healthRes] = await Promise.all([
        api('/scans'), api('/findings'), api('/models'), api('/health'),
      ]);
      if (scansRes.ok) setScans(await scansRes.json());
      if (findingsRes.ok) setFindings(await findingsRes.json());
      if (modelsRes.ok) {
        const m = await modelsRes.json();
        setModels(m.models || []);
        setActiveModel(m.active || '');
      }
      if (healthRes.ok) setHealth(await healthRes.json());
    } catch (err) {
      console.error('[mythonos] error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const id = setInterval(fetchAll, 5000);
    return () => clearInterval(id);
  }, [fetchAll]);

  // Live tail del análisis abierto
  useEffect(() => {
    if (!selectedScan) return;
    let alive = true;
    const tick = async () => {
      const [eRes, fRes, sRes] = await Promise.all([
        api(`/scans/${selectedScan.id}/events?limit=300`),
        api(`/scans/${selectedScan.id}/findings`),
        api(`/scans/${selectedScan.id}`),
      ]);
      if (!alive) return;
      if (eRes.ok) setScanEvents(await eRes.json());
      if (fRes.ok) setScanFindings(await fRes.json());
      if (sRes.ok) setSelectedScan(await sRes.json());
    };
    tick();
    const id = setInterval(tick, 2500);
    return () => { alive = false; clearInterval(id); };
  }, [selectedScan?.id]);

  const stats = useMemo(() => {
    const running = scans.filter(s => s.status === 'running' || s.status === 'queued').length;
    const completed = scans.filter(s => s.status === 'completed').length;
    const bySev = findings.reduce<Record<string, number>>((a, f) => {
      a[f.severity] = (a[f.severity] || 0) + 1;
      return a;
    }, {});
    return {
      running,
      completed,
      total: scans.length,
      totalFindings: findings.length,
      criticalCount: (bySev.critical || 0) + (bySev.high || 0),
      bySev,
    };
  }, [scans, findings]);

  const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home',     label: 'Inicio',           icon: Home },
    { id: 'new',      label: 'Nuevo análisis',   icon: PlusCircle },
    { id: 'scans',    label: 'Mis análisis',     icon: ListChecks },
    { id: 'findings', label: 'Vulnerabilidades', icon: Bug },
    { id: 'learnings', label: 'Aprendizajes',    icon: Sparkles },
    { id: 'reports',  label: 'Informes de clientes', icon: FileText },
    { id: 'settings', label: 'Ajustes',          icon: SettingsIcon },
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-black text-slate-100 px-6 py-8">
      {/* ── Cabecera ── */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-purple-900/30">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Mythonos</h1>
              <p className="text-slate-400 mt-0.5">
                Tu pentester con inteligencia artificial. Analiza webs, APIs y redes mientras tu equipo revisa los resultados.
              </p>
              {health && !health.hasApiKey && (
                <div className="mt-2 text-xs text-red-300 bg-red-950/40 border border-red-900/60 rounded-lg px-3 py-1.5 inline-block">
                  ⚠ Falta configurar la clave del modelo (ANTHROPIC_API_KEY)
                </div>
              )}
            </div>
          </div>
          <button
            onClick={fetchAll}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>

        {/* ── Tabs ── */}
        <div className="mt-8 flex gap-1 border-b border-slate-800 overflow-x-auto">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'border-purple-500 text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Contenido ── */}
      <div className="max-w-6xl mx-auto">
        {tab === 'home' && (
          <HomeTab
            stats={stats}
            scans={scans}
            findings={findings}
            onOpen={setSelectedScan}
            onOpenFinding={setSelectedFinding}
            onDeleteScan={async (id) => {
              await api(`/scans/${id}`, { method: 'DELETE' });
              setScans(prev => prev.filter(s => s.id !== id));
              setFindings(prev => prev.filter(f => f.scanId !== id));
              if (selectedScan?.id === id) setSelectedScan(null);
            }}
            onDeleteFinding={async (id) => {
              await api(`/findings/${id}`, { method: 'DELETE' });
              setFindings(prev => prev.filter(f => f.id !== id));
              if (selectedFinding?.id === id) setSelectedFinding(null);
            }}
            goNew={() => setTab('new')}
          />
        )}
        {tab === 'new' && (
          <NewScanTab
            models={models}
            activeModel={activeModel}
            onCreated={(s) => { setScans([s, ...scans]); setTab('scans'); setSelectedScan(s); }}
          />
        )}
        {tab === 'scans' && (
          <ScansTab
            scans={scans}
            onOpen={setSelectedScan}
            onDelete={async (id) => {
              await api(`/scans/${id}`, { method: 'DELETE' });
              setScans(prev => prev.filter(s => s.id !== id));
              setFindings(prev => prev.filter(f => f.scanId !== id));
              if (selectedScan?.id === id) setSelectedScan(null);
            }}
            goNew={() => setTab('new')}
          />
        )}
        {tab === 'findings' && (
          <FindingsTab
            findings={findings}
            onOpen={setSelectedFinding}
            onDelete={async (id) => {
              await api(`/findings/${id}`, { method: 'DELETE' });
              setFindings(prev => prev.filter(f => f.id !== id));
              if (selectedFinding?.id === id) setSelectedFinding(null);
            }}
          />
        )}
        {tab === 'learnings' && <LearningsTab scans={scans} />}
        {tab === 'reports' && <ClientReportsTab />}
        {tab === 'settings' && <SettingsTab health={health} models={models} activeModel={activeModel} />}
      </div>

      {/* ── Drawer del análisis ── */}
      {selectedScan && (
        <ScanDrawer
          scan={selectedScan}
          events={scanEvents}
          findings={scanFindings}
          onClose={() => { setSelectedScan(null); setScanEvents([]); setScanFindings([]); }}
          onStop={async () => { await api(`/scans/${selectedScan.id}/stop`, { method: 'POST' }); }}
          onOpenFinding={setSelectedFinding}
        />
      )}

      {/* ── Modal de vulnerabilidad ── */}
      {selectedFinding && (
        <FindingModal finding={selectedFinding} onClose={() => setSelectedFinding(null)} />
      )}
    </div>
  );
};

// ── Inicio ──
const BigStat: React.FC<{ icon: React.ComponentType<{ className?: string }>; label: string; value: number; tone: string }> = ({ icon: Icon, label, value, tone }) => (
  <div className={cardCls}>
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tone}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <div className="text-3xl font-bold">{value}</div>
        <div className="text-xs text-slate-400 uppercase tracking-wide">{label}</div>
      </div>
    </div>
  </div>
);

const HomeTab: React.FC<{
  stats: any; scans: Scan[]; findings: Finding[];
  onOpen: (s: Scan) => void; onOpenFinding: (f: Finding) => void; goNew: () => void;
  onDeleteScan?: (id: string) => void; onDeleteFinding?: (id: string) => void;
}> = ({ stats, scans, findings, onOpen, onOpenFinding, goNew, onDeleteScan, onDeleteFinding }) => (
  <div className="space-y-6">
    {/* Llamada a la acción */}
    {scans.length === 0 ? (
      <div className="bg-gradient-to-br from-purple-900/40 to-fuchsia-900/20 border border-purple-800/40 rounded-2xl p-8 text-center">
        <Sparkles className="w-12 h-12 text-purple-400 mx-auto mb-3" />
        <h2 className="text-2xl font-bold mb-2">Empieza tu primer análisis</h2>
        <p className="text-slate-400 mb-5 max-w-md mx-auto">
          Pega una URL, confirma que tienes permiso para analizarla, y deja que Mythonos haga el trabajo.
          Tu equipo revisa los resultados.
        </p>
        <button onClick={goNew} className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 rounded-xl font-semibold">
          <PlusCircle className="w-5 h-5" /> Nuevo análisis
        </button>
      </div>
    ) : (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <BigStat icon={Activity} label="Trabajando ahora" value={stats.running} tone="bg-emerald-500/15 text-emerald-300" />
        <BigStat icon={CheckCircle2} label="Terminados" value={stats.completed} tone="bg-blue-500/15 text-blue-300" />
        <BigStat icon={AlertTriangle} label="Críticas / Altas" value={stats.criticalCount} tone="bg-red-500/15 text-red-300" />
        <BigStat icon={Bug} label="Total vulnerabilidades" value={stats.totalFindings} tone="bg-purple-500/15 text-purple-300" />
      </div>
    )}

    {/* Análisis recientes */}
    {scans.length > 0 && (
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Análisis recientes</h2>
          <button onClick={goNew} className="flex items-center gap-1 text-sm text-purple-400 hover:text-purple-300">
            <PlusCircle className="w-4 h-4" /> Nuevo
          </button>
        </div>
        <div className="space-y-3">
          {scans.slice(0, 5).map(s => (
            <ScanCard key={s.id} scan={s} onOpen={() => onOpen(s)} onDelete={onDeleteScan ? () => onDeleteScan(s.id) : undefined} />
          ))}
        </div>
      </div>
    )}

    {/* Vulnerabilidades recientes */}
    {findings.length > 0 && (
      <div>
        <h2 className="text-lg font-semibold mb-3">Últimas vulnerabilidades encontradas</h2>
        <div className="space-y-2">
          {findings.slice(0, 5).map(f => (
            <FindingRow key={f.id} finding={f} onClick={() => onOpenFinding(f)} onDelete={onDeleteFinding ? () => onDeleteFinding(f.id) : undefined} />
          ))}
        </div>
      </div>
    )}
  </div>
);

// ── Tarjeta de análisis ──
const ScanCard: React.FC<{ scan: Scan; onOpen: () => void; onDelete?: () => void }> = ({ scan, onOpen, onDelete }) => {
  const url = scan.target.url || (scan.target.hosts && scan.target.hosts[0]) || '—';
  return (
    <div
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(); }}
      className="w-full text-left bg-slate-900/60 hover:bg-slate-900 border border-slate-800 hover:border-purple-500/40 rounded-2xl p-5 transition-colors cursor-pointer"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center shrink-0">
            {scan.target.type === 'web' ? <Globe className="w-5 h-5 text-purple-300" />
              : scan.target.type === 'api' ? <Plug className="w-5 h-5 text-purple-300" />
              : <Server className="w-5 h-5 text-purple-300" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold truncate">{scan.name}</div>
            <div className="text-xs text-slate-500 truncate">{url} · {timeAgo(scan.createdAt)}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {scan.findingsCount > 0 && (
            <div className="flex items-center gap-1 text-sm text-red-300">
              <Bug className="w-4 h-4" /> {scan.findingsCount}
            </div>
          )}
          <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border ${STATUS_COLOR[scan.status]}`}>
            <StatusIcon s={scan.status} className="w-3 h-3" /> {STATUS_LABEL[scan.status]}
          </span>
          {onDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(`¿Eliminar el análisis "${scan.name}"? Se borrarán también sus vulnerabilidades y el historial de eventos.`)) onDelete();
              }}
              title="Eliminar análisis"
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <ChevronRight className="w-4 h-4 text-slate-600" />
        </div>
      </div>
    </div>
  );
};

// ── Fila de vulnerabilidad (compact) ──
const FindingRow: React.FC<{ finding: Finding; onClick: () => void; onDelete?: () => void }> = ({ finding, onClick, onDelete }) => (
  <div
    onClick={onClick}
    role="button"
    tabIndex={0}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick(); }}
    className="w-full flex items-center gap-3 p-4 bg-slate-900/60 hover:bg-slate-900 border border-slate-800 hover:border-purple-500/40 rounded-xl text-left transition-colors cursor-pointer"
  >
    <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${SEV_COLOR[finding.severity]}`}>
      {SEV_LABEL[finding.severity]}
    </span>
    <div className="flex-1 min-w-0">
      <div className="font-medium truncate">{finding.title}</div>
      {finding.location && <div className="text-xs text-slate-500 truncate">{finding.location}</div>}
    </div>
    <div className="text-xs text-slate-500 shrink-0">{timeAgo(finding.createdAt)}</div>
    {onDelete && (
      <button
        onClick={(e) => {
          e.stopPropagation();
          if (confirm(`¿Eliminar la vulnerabilidad "${finding.title}"?`)) onDelete();
        }}
        title="Eliminar vulnerabilidad"
        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    )}
    <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
  </div>
);

// ── Nuevo análisis ──
const NewScanTab: React.FC<{ models: ModelInfo[]; activeModel: string; onCreated: (s: Scan) => void }> = ({ models, activeModel, onCreated }) => {
  const [form, setForm] = useState({
    name: '',
    type: 'web' as TargetType,
    url: '',
    intensity: 'active' as Intensity,
    authorized: false,
    // avanzadas:
    client: '',
    hosts: '',
    inScope: '',
    outOfScope: '',
    hasAuth: false,
    loginUrl: '',
    username: '',
    password: '',
    cookie: '',
    token: '',
    technologies: '',
    notes: '',
    objective: 'Pentest completo siguiendo OWASP Top 10. Validar cada hallazgo con prueba real.',
    model: activeModel,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => { setForm(f => ({ ...f, model: activeModel })); }, [activeModel]);

  const submit = async () => {
    setError(null);
    if (!form.authorized) {
      setError('Necesitas confirmar que tienes permiso del dueño del sistema antes de empezar.');
      return;
    }
    if (!form.url.trim() && !form.hosts.trim()) {
      setError('Indica al menos una dirección (URL o IP).');
      return;
    }
    setSubmitting(true);
    try {
      const target: Target = { type: form.type };
      if (form.url.trim()) target.url = form.url.trim();
      const hostList = form.hosts.split(/[\s,;\n]+/).map(h => h.trim()).filter(Boolean);
      if (hostList.length) target.hosts = hostList;

      const auth = form.hasAuth
        ? {
            loginUrl: form.loginUrl || undefined,
            username: form.username || undefined,
            password: form.password || undefined,
            cookie: form.cookie || undefined,
            token: form.token || undefined,
          }
        : null;

      const engagement: Engagement = {
        authorized: form.authorized,
        client: form.client || undefined,
        intensity: form.intensity,
        inScope: form.inScope,
        outOfScope: form.outOfScope,
        auth,
        technologies: form.technologies,
        notes: form.notes,
      };

      const res = await api('/scans', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name || `Análisis ${new Date().toLocaleDateString()}`,
          target, engagement,
          objective: form.objective,
          model: form.model,
        }),
      });
      if (!res.ok) {
        setError((await res.json()).error || `Error ${res.status}`);
        return;
      }
      onCreated(await res.json());
    } catch (e) {
      setError(String(e));
    } finally {
      setSubmitting(false);
    }
  };

  const intensityOptions: { id: Intensity; icon: React.ComponentType<{ className?: string }>; title: string; desc: string; tone: string }[] = [
    { id: 'passive',    icon: Eye,    title: 'Solo mirar',   desc: 'Inspección pasiva. No deja huella en el sistema.', tone: 'border-emerald-500/40 bg-emerald-500/5 text-emerald-300' },
    { id: 'active',     icon: Search, title: 'Buscar',       desc: 'Escaneo estándar. Encuentra la mayoría de problemas.', tone: 'border-amber-500/40 bg-amber-500/5 text-amber-300' },
    { id: 'aggressive', icon: Swords, title: 'Atacar',       desc: 'Incluye explotación real. Solo con permiso explícito.', tone: 'border-red-500/40 bg-red-500/5 text-red-300' },
  ];

  const targetOptions: { id: TargetType; icon: React.ComponentType<{ className?: string }>; title: string; desc: string }[] = [
    { id: 'web',     icon: Globe,  title: 'Web',  desc: 'Una página o aplicación web' },
    { id: 'api',     icon: Plug,   title: 'API',  desc: 'Un servicio o endpoint REST/GraphQL' },
    { id: 'network', icon: Server, title: 'Red',  desc: 'Un servidor, IP o rango de red' },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      {/* Paso 1: nombre */}
      <div className={cardCls}>
        <div className="flex items-center gap-2 mb-4">
          <span className="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center text-sm font-bold">1</span>
          <h3 className="text-base font-semibold">¿Qué vas a analizar?</h3>
        </div>
        <div className="space-y-4">
          <div>
            <label className={labelCls}>Ponle un nombre</label>
            <input className={inputCls} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Por ejemplo: Análisis de acme.com" />
          </div>
          <div>
            <label className={labelCls}>¿Qué tipo es?</label>
            <div className="grid grid-cols-3 gap-3">
              {targetOptions.map(o => (
                <button
                  key={o.id}
                  onClick={() => setForm({ ...form, type: o.id })}
                  className={`p-4 rounded-xl border text-left transition-colors ${form.type === o.id ? 'border-purple-500 bg-purple-500/10 text-purple-200' : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'}`}
                >
                  <o.icon className="w-5 h-5 mb-2" />
                  <div className="font-semibold text-sm">{o.title}</div>
                  <div className="text-xs opacity-70 mt-0.5">{o.desc}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>Dirección a analizar</label>
            <input
              className={inputCls}
              value={form.url}
              onChange={e => setForm({ ...form, url: e.target.value })}
              placeholder={form.type === 'network' ? '192.168.1.100' : 'https://www.acme.com'}
            />
            <p className="text-xs text-slate-500 mt-2">
              Solo el dominio principal o IP. Las páginas internas las descubre el agente.
            </p>
          </div>
        </div>
      </div>

      {/* Paso 2: cómo trabajar */}
      <div className={cardCls}>
        <div className="flex items-center gap-2 mb-4">
          <span className="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center text-sm font-bold">2</span>
          <h3 className="text-base font-semibold">¿Cómo quieres que trabaje?</h3>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {intensityOptions.map(o => (
            <button
              key={o.id}
              onClick={() => setForm({ ...form, intensity: o.id })}
              className={`p-4 rounded-xl border text-left transition-colors ${form.intensity === o.id ? o.tone : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'}`}
            >
              <o.icon className="w-5 h-5 mb-2" />
              <div className="font-semibold text-sm">{o.title}</div>
              <div className="text-xs opacity-80 mt-0.5">{o.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Paso 3: permiso */}
      <div className={cardCls}>
        <div className="flex items-center gap-2 mb-4">
          <span className="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center text-sm font-bold">3</span>
          <h3 className="text-base font-semibold">Confirma que tienes permiso</h3>
        </div>
        <label className="flex items-start gap-3 p-4 bg-red-950/20 border border-red-900/40 rounded-xl cursor-pointer hover:bg-red-950/30">
          <input
            type="checkbox"
            checked={form.authorized}
            onChange={e => setForm({ ...form, authorized: e.target.checked })}
            className="mt-1 w-5 h-5"
          />
          <div className="text-sm">
            <div className="font-semibold text-slate-100">
              Tengo autorización por escrito del dueño del sistema para analizarlo
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Sin esto, Mythonos no ejecuta ninguna acción. La confirmación queda guardada como evidencia legal.
            </div>
          </div>
        </label>
      </div>

      {/* Opciones avanzadas (colapsable) */}
      <div className={cardCls}>
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="w-full flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <SettingsIcon className="w-4 h-4 text-slate-500" />
            <span className="text-sm font-medium text-slate-300">Opciones avanzadas</span>
            <span className="text-xs text-slate-500">(opcional)</span>
          </div>
          <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
        </button>

        {showAdvanced && (
          <div className="mt-5 space-y-5 pt-5 border-t border-slate-800">
            <div>
              <label className={labelCls}>Cliente (opcional)</label>
              <input className={inputCls} value={form.client} onChange={e => setForm({ ...form, client: e.target.value })} placeholder="Empresa cliente" />
            </div>

            <div>
              <label className={labelCls}>Direcciones adicionales</label>
              <textarea
                className={inputCls}
                rows={2}
                value={form.hosts}
                onChange={e => setForm({ ...form, hosts: e.target.value })}
                placeholder="api.acme.com, 10.0.0.5"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Qué SÍ revisar</label>
                <textarea
                  className={inputCls}
                  rows={3}
                  value={form.inScope}
                  onChange={e => setForm({ ...form, inScope: e.target.value })}
                  placeholder="*.acme.com, formulario de login"
                />
              </div>
              <div>
                <label className={labelCls}>Qué NO tocar</label>
                <textarea
                  className={inputCls}
                  rows={3}
                  value={form.outOfScope}
                  onChange={e => setForm({ ...form, outOfScope: e.target.value })}
                  placeholder="admin.acme.com, infra compartida"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.hasAuth} onChange={e => setForm({ ...form, hasAuth: e.target.checked })} />
                <span>El sistema requiere usuario y contraseña</span>
              </label>
              {form.hasAuth && (
                <div className="mt-3 space-y-3 pl-6 border-l-2 border-slate-800">
                  <input className={inputCls} placeholder="URL de login" value={form.loginUrl} onChange={e => setForm({ ...form, loginUrl: e.target.value })} />
                  <div className="grid grid-cols-2 gap-3">
                    <input className={inputCls} placeholder="Usuario" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} />
                    <input className={inputCls} type="password" placeholder="Contraseña" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
                  </div>
                  <input className={inputCls} placeholder="Cookie de sesión (opcional)" value={form.cookie} onChange={e => setForm({ ...form, cookie: e.target.value })} />
                  <input className={inputCls} placeholder="Bearer token (opcional)" value={form.token} onChange={e => setForm({ ...form, token: e.target.value })} />
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>Tecnologías que usa el sistema</label>
              <textarea
                className={inputCls}
                rows={2}
                value={form.technologies}
                onChange={e => setForm({ ...form, technologies: e.target.value })}
                placeholder="React, Spring Boot, PostgreSQL..."
              />
            </div>

            <div>
              <label className={labelCls}>Notas para el agente</label>
              <textarea
                className={inputCls}
                rows={3}
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                placeholder="Cosas en las que quieres que se enfoque especialmente..."
              />
            </div>

            <div>
              <label className={labelCls}>Cerebro a usar</label>
              <select className={inputCls} value={form.model} onChange={e => setForm({ ...form, model: e.target.value })}>
                {models.map(m => (
                  <option key={m.id} value={m.id} disabled={!m.available}>
                    {m.label} {m.available ? '' : '(aún no disponible)'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="text-sm text-red-300 bg-red-950/40 border border-red-900 rounded-xl p-4 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
        </div>
      )}

      <button
        onClick={submit}
        disabled={submitting}
        className="w-full py-4 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 rounded-xl text-white font-semibold text-base flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-purple-900/30"
      >
        {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
        {submitting ? 'Iniciando análisis...' : 'Empezar análisis'}
      </button>
    </div>
  );
};

// ── Lista de análisis ──
const ScansTab: React.FC<{ scans: Scan[]; onOpen: (s: Scan) => void; goNew: () => void; onDelete?: (id: string) => void }> = ({ scans, onOpen, goNew, onDelete }) => {
  if (scans.length === 0) {
    return (
      <div className="text-center py-16">
        <ListChecks className="w-12 h-12 text-slate-700 mx-auto mb-3" />
        <p className="text-slate-400 mb-4">Aún no has hecho ningún análisis.</p>
        <button onClick={goNew} className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 rounded-xl text-white font-medium">
          <PlusCircle className="w-4 h-4" /> Crear el primero
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {scans.map(s => (
        <ScanCard key={s.id} scan={s} onOpen={() => onOpen(s)} onDelete={onDelete ? () => onDelete(s.id) : undefined} />
      ))}
    </div>
  );
};

// ── Vulnerabilidades ──
const FindingsTab: React.FC<{ findings: Finding[]; onOpen: (f: Finding) => void; onDelete?: (id: string) => void }> = ({ findings, onOpen, onDelete }) => {
  if (findings.length === 0) {
    return (
      <div className="text-center py-16">
        <ShieldCheck className="w-12 h-12 text-emerald-500/40 mx-auto mb-3" />
        <p className="text-slate-400">No hay vulnerabilidades reportadas todavía.</p>
        <p className="text-xs text-slate-600 mt-1">Aparecerán aquí cuando un análisis encuentre algo.</p>
      </div>
    );
  }

  // Agrupar por severidad
  const order: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];
  const groups = order.map(sev => ({ sev, items: findings.filter(f => f.severity === sev) })).filter(g => g.items.length > 0);

  return (
    <div className="space-y-6">
      {groups.map(g => (
        <div key={g.sev}>
          <div className="flex items-center gap-2 mb-3">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${SEV_COLOR[g.sev]}`}>
              {SEV_LABEL[g.sev]}
            </span>
            <span className="text-xs text-slate-500">{g.items.length} {g.items.length === 1 ? 'vulnerabilidad' : 'vulnerabilidades'}</span>
          </div>
          <div className="space-y-2">
            {g.items.map(f => (
              <FindingRow key={f.id} finding={f} onClick={() => onOpen(f)} onDelete={onDelete ? () => onDelete(f.id) : undefined} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Aprendizajes ──
const LEARNING_TYPE_META: Record<string, { label: string; color: string }> = {
  technique:        { label: 'Técnica',     color: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' },
  fingerprint:      { label: 'Fingerprint', color: 'text-blue-300 bg-blue-500/10 border-blue-500/30' },
  false_positive:   { label: 'FP evitable', color: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  failure:          { label: 'Fallo',       color: 'text-red-300 bg-red-500/10 border-red-500/30' },
  playbook:         { label: 'Playbook',    color: 'text-purple-300 bg-purple-500/10 border-purple-500/30' },
};

const LearningsTab: React.FC<{ scans: Scan[] }> = ({ scans }) => {
  const [items, setItems] = useState<Learning[]>([]);
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const r = await api(`/learnings?status=${status}`);
      if (r.ok) setItems(await r.json());
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, rejected: 0 };
    items.forEach(i => { if (i.status in c) (c as any)[i.status]++; });
    return c;
  }, [items]);

  async function extractFromScan(scanId: string) {
    setExtracting(scanId);
    try {
      const r = await api(`/scans/${scanId}/extract-learnings`, { method: 'POST' });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'error');
      alert(`${data.extracted || 0} aprendizajes extraídos. Revisa Pendientes.`);
      setStatus('pending');
      load();
    } catch (e: any) { alert(`Error: ${e.message}`); } finally { setExtracting(null); }
  }

  async function approve(id: string) {
    await api(`/learnings/${id}/approve`, { method: 'POST', body: JSON.stringify({}) });
    load();
  }
  async function reject(id: string) {
    const reason = prompt('Motivo (opcional):') || '';
    await api(`/learnings/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) });
    load();
  }
  async function remove(id: string) {
    if (!confirm('¿Eliminar este aprendizaje?')) return;
    await api(`/learnings/${id}`, { method: 'DELETE' });
    load();
  }
  async function bulkAction(action: 'approve' | 'reject' | 'delete') {
    if (!selected.size) return;
    if (action === 'delete' && !confirm(`¿Eliminar ${selected.size} aprendizajes?`)) return;
    const body: any = { ids: Array.from(selected), action };
    if (action === 'reject') body.reason = prompt('Motivo (opcional):') || '';
    await api(`/learnings/bulk`, { method: 'POST', body: JSON.stringify(body) });
    setSelected(new Set());
    load();
  }

  const completedScans = scans.filter(s => s.status === 'completed' || s.status === 'failed' || s.status === 'stopped');

  return (
    <div className="space-y-4">
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className={cardCls}>
          <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">Pendientes</div>
          <div className="text-2xl font-bold text-amber-300">{counts.pending}</div>
        </div>
        <div className={cardCls}>
          <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">Aprobados</div>
          <div className="text-2xl font-bold text-emerald-300">{counts.approved}</div>
        </div>
        <div className={cardCls}>
          <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">Rechazados</div>
          <div className="text-2xl font-bold text-red-300">{counts.rejected}</div>
        </div>
      </div>

      {/* Extract from scan */}
      {completedScans.length > 0 && (
        <div className={cardCls}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-300">Extraer aprendizajes de un scan</div>
              <div className="text-xs text-slate-500 mt-0.5">La IA lee los eventos del scan y propone patrones para futuros engagements.</div>
            </div>
            <select
              disabled={!!extracting}
              onChange={(e) => { if (e.target.value) extractFromScan(e.target.value); e.target.value = ''; }}
              className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-slate-200"
              defaultValue=""
            >
              <option value="">{extracting ? 'Extrayendo...' : 'Elegir scan...'}</option>
              {completedScans.slice(0, 30).map(s => (
                <option key={s.id} value={s.id}>{s.name} · {timeAgo(s.createdAt)}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Status filter */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['pending', 'approved', 'rejected', 'all'] as const).map(s => (
          <button key={s} onClick={() => { setStatus(s); setSelected(new Set()); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              status === s ? 'bg-purple-600 border-purple-600 text-white' : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-600'
            }`}>
            {s === 'pending' ? 'Pendientes' : s === 'approved' ? 'Aprobados' : s === 'rejected' ? 'Rechazados' : 'Todos'}
          </button>
        ))}
        <div className="ml-auto text-xs text-slate-500">{items.length} en la lista</div>
      </div>

      {/* Bulk bar */}
      {status === 'pending' && items.length > 0 && (
        <div className="flex items-center gap-2 p-2 rounded-lg border border-slate-800 bg-slate-900/40">
          <button onClick={() => {
            const ids = items.filter(i => i.status === 'pending').map(i => i.id);
            setSelected(selected.size ? new Set() : new Set(ids));
          }} className="text-xs text-purple-400 flex items-center gap-1">
            {selected.size ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
            {selected.size ? `${selected.size} seleccionados` : 'Seleccionar todos'}
          </button>
          {selected.size > 0 && (
            <>
              <button onClick={() => bulkAction('approve')} className="px-3 py-1 rounded text-xs bg-emerald-600 text-white">Aprobar</button>
              <button onClick={() => bulkAction('reject')} className="px-3 py-1 rounded text-xs bg-red-600 text-white">Rechazar</button>
              <button onClick={() => bulkAction('delete')} className="px-3 py-1 rounded text-xs bg-slate-700 text-slate-300">Eliminar</button>
            </>
          )}
        </div>
      )}

      {err && <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-sm text-red-300">{err}</div>}

      {loading ? (
        <div className="text-center py-16 text-slate-400">Cargando...</div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <Sparkles className="w-12 h-12 text-slate-700 mx-auto mb-3" />
          <p className="text-slate-400">No hay aprendizajes {status === 'pending' ? 'pendientes' : status}.</p>
          <p className="text-xs text-slate-600 mt-1">Tras cada scan la IA extrae automáticamente aprendizajes. También puedes lanzarlo manual arriba.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map(l => {
            const meta = LEARNING_TYPE_META[l.learning_type] || LEARNING_TYPE_META.playbook;
            const isSel = selected.has(l.id);
            return (
              <div key={l.id} className={`p-4 rounded-xl border ${isSel ? 'border-purple-500/50' : 'border-slate-800'} bg-slate-900/60`}>
                <div className="flex items-start gap-3">
                  {l.status === 'pending' && (
                    <button onClick={() => {
                      setSelected(prev => { const n = new Set(prev); n.has(l.id) ? n.delete(l.id) : n.add(l.id); return n; });
                    }} className="mt-0.5 text-slate-500 hover:text-purple-400">
                      {isSel ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                    </button>
                  )}
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold border ${meta.color}`}>{meta.label}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-slate-100 font-medium leading-relaxed">{l.pattern}</div>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 flex-wrap">
                      {l.technology && <span>🔧 {l.technology}</span>}
                      {l.cwe && <span>CWE: {l.cwe}</span>}
                      <span>Confianza: {(l.confidence * 100).toFixed(0)}%</span>
                      <span>Aplicado {l.times_applied}×</span>
                      <span>{timeAgo(l.created_at)}</span>
                    </div>
                    {l.rationale && <div className="text-xs text-slate-400 mt-1 italic">{l.rationale}</div>}
                    {l.payload && <pre className="mt-2 p-2 bg-slate-950 rounded text-[11px] text-emerald-300 overflow-x-auto">{l.payload}</pre>}
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-800 flex items-center gap-2">
                  {l.status === 'pending' && (
                    <>
                      <button onClick={() => approve(l.id)} className="px-3 py-1 rounded text-xs bg-emerald-600/20 text-emerald-300 border border-emerald-600/30">✓ Aprobar</button>
                      <button onClick={() => reject(l.id)} className="px-3 py-1 rounded text-xs bg-red-600/20 text-red-300 border border-red-600/30">✗ Rechazar</button>
                    </>
                  )}
                  {l.status === 'approved' && <span className="text-xs text-emerald-400">✓ Aprobado · se inyecta en scans nuevos</span>}
                  {l.status === 'rejected' && <span className="text-xs text-red-400">✗ Rechazado{l.rejection_reason ? ` — ${l.rejection_reason}` : ''}</span>}
                  <button onClick={() => remove(l.id)} className="ml-auto text-slate-600 hover:text-red-400" title="Eliminar">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ── Ajustes ──
const SettingsTab: React.FC<{ health: any; models: ModelInfo[]; activeModel: string }> = ({ health, models, activeModel }) => {
  const active = models.find(m => m.id === activeModel);
  return (
    <div className="space-y-4 max-w-2xl">
      <div className={cardCls}>
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4">Estado del sistema</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-2 border-b border-slate-800">
            <span className="text-slate-400">Motor de análisis</span>
            <span className={`flex items-center gap-2 text-sm ${health?.ok ? 'text-emerald-400' : 'text-red-400'}`}>
              <span className={`w-2 h-2 rounded-full ${health?.ok ? 'bg-emerald-400' : 'bg-red-400'}`} />
              {health?.ok ? 'Funcionando' : 'Sin conexión'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-800">
            <span className="text-slate-400">Clave del modelo</span>
            <span className={`text-sm ${health?.hasApiKey ? 'text-emerald-400' : 'text-red-400'}`}>
              {health?.hasApiKey ? '✓ Configurada' : '✗ Sin configurar'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-400">Cerebro activo</span>
            <span className="text-sm text-purple-300 font-medium">{active?.label || activeModel}</span>
          </div>
        </div>
      </div>

      <div className={cardCls}>
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4">Cerebros disponibles</h3>
        <div className="space-y-2">
          {models.map(m => (
            <div key={m.id} className={`p-4 rounded-xl border ${m.id === activeModel ? 'border-purple-500/50 bg-purple-500/5' : 'border-slate-800 bg-slate-950'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="font-medium">{m.label}</div>
                  {m.id === activeModel && <span className="text-[10px] uppercase bg-purple-600 px-2 py-0.5 rounded-full text-white">en uso</span>}
                  {!m.available && <span className="text-[10px] uppercase bg-slate-700 px-2 py-0.5 rounded-full">próximamente</span>}
                </div>
              </div>
              <div className="text-xs text-slate-400 mt-1">{m.description}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-4 leading-relaxed">
          Cuando salga Mythos al público, el equipo técnico lo activa cambiando una variable.
          Aparecerá aquí automáticamente.
        </p>
      </div>
    </div>
  );
};

// ── Drawer del análisis ──
const ScanDrawer: React.FC<{
  scan: Scan; events: AgentEvent[]; findings: Finding[];
  onClose: () => void; onStop: () => void; onOpenFinding: (f: Finding) => void;
}> = ({ scan, events, findings, onClose, onStop, onOpenFinding }) => {
  const url = scan.target.url || (scan.target.hosts && scan.target.hosts[0]) || '';

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/70" onClick={onClose} />
      <div className="w-full max-w-2xl bg-slate-950 border-l border-slate-800 overflow-y-auto">
        {/* Cabecera */}
        <div className="sticky top-0 bg-slate-950/95 backdrop-blur border-b border-slate-800 px-6 py-5 z-10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-bold truncate">{scan.name}</h2>
              <div className="text-sm text-slate-400 truncate mt-0.5">{url}</div>
              <div className="flex items-center gap-3 mt-3 flex-wrap">
                <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border ${STATUS_COLOR[scan.status]}`}>
                  <StatusIcon s={scan.status} className="w-3 h-3" /> {STATUS_LABEL[scan.status]}
                </span>
                {scan.findingsCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs text-red-300">
                    <Bug className="w-3 h-3" /> {scan.findingsCount} {scan.findingsCount === 1 ? 'vulnerabilidad' : 'vulnerabilidades'}
                  </span>
                )}
                <span className="text-xs text-slate-500">{timeAgo(scan.createdAt)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(scan.status === 'running' || scan.status === 'queued') && (
                <button onClick={onStop} className="px-3 py-1.5 bg-red-600/20 border border-red-600/40 rounded-lg text-xs text-red-300 hover:bg-red-600/30 flex items-center gap-1">
                  <Square className="w-3 h-3" /> Detener
                </button>
              )}
              <button onClick={onClose} className="p-2 hover:bg-slate-900 rounded-lg"><X className="w-4 h-4" /></button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Estado en lenguaje natural */}
          {scan.status === 'running' && (
            <div className="bg-emerald-500/5 border border-emerald-500/30 rounded-xl p-4 flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-emerald-400 animate-spin shrink-0" />
              <div className="text-sm text-emerald-200">
                Mythonos está trabajando en el análisis. Puedes cerrar esta ventana, el trabajo continúa en segundo plano.
              </div>
            </div>
          )}

          {scan.summary && scan.status === 'completed' && (
            <div className="bg-blue-500/5 border border-blue-500/30 rounded-xl p-4">
              <div className="text-xs uppercase text-blue-300 mb-2 font-semibold">Resumen del análisis</div>
              <div className="text-sm text-slate-200 whitespace-pre-wrap">{scan.summary}</div>
            </div>
          )}

          {scan.error && (
            <div className="bg-red-950/40 border border-red-900/60 rounded-xl p-4">
              <div className="text-xs uppercase text-red-300 mb-1 font-semibold">El análisis tuvo un problema</div>
              <div className="text-sm text-red-200">{scan.error}</div>
            </div>
          )}

          {/* Vulnerabilidades */}
          {findings.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
                <Bug className="w-4 h-4 text-red-400" /> Vulnerabilidades encontradas
              </h3>
              <div className="space-y-2">
                {findings.map(f => <FindingRow key={f.id} finding={f} onClick={() => onOpenFinding(f)} />)}
              </div>
            </div>
          )}

          {/* Actividad del agente */}
          <div>
            <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400" /> Lo que está haciendo el agente
            </h3>
            {events.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-6">Esperando primera acción...</div>
            ) : (
              <div className="space-y-1">
                {events.slice().reverse().map((e, i) => {
                  const d = describeEvent(e);
                  return (
                    <div key={i} className="flex items-start gap-3 text-sm py-1.5">
                      <span className="text-base shrink-0 w-6 text-center">{d.icon}</span>
                      <span className={`${d.tone} flex-1`}>{d.text}</span>
                      <span className="text-[10px] text-slate-600 shrink-0 mt-1">{e.ts?.slice(11, 16)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Modal de vulnerabilidad ──
const FindingModal: React.FC<{ finding: Finding; onClose: () => void }> = ({ finding, onClose }) => (
  <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70" onClick={onClose}>
    <div className="bg-slate-950 border border-slate-800 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
      <div className="sticky top-0 bg-slate-950/95 backdrop-blur border-b border-slate-800 px-6 py-5 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${SEV_COLOR[finding.severity]}`}>
              {SEV_LABEL[finding.severity]}
            </span>
            {finding.cwe && <span className="text-xs text-slate-500">{finding.cwe}</span>}
            <span className="text-xs text-slate-500">Confianza: {finding.confidence === 'high' ? 'alta' : finding.confidence === 'medium' ? 'media' : 'baja'}</span>
          </div>
          <h2 className="text-xl font-bold">{finding.title}</h2>
          {finding.location && <div className="text-sm text-slate-400 mt-1 break-all">{finding.location}</div>}
        </div>
        <button onClick={onClose} className="p-2 hover:bg-slate-900 rounded-lg shrink-0"><X className="w-4 h-4" /></button>
      </div>
      <div className="p-6 space-y-5">
        <Section title="Qué es y por qué importa" content={finding.description} />
        <Section title="Cómo reproducirlo" content={finding.reproduction} mono />
        <Section title="Prueba de concepto" content={finding.poc} mono />
      </div>
    </div>
  </div>
);

const Section: React.FC<{ title: string; content: string; mono?: boolean }> = ({ title, content, mono }) => (
  <div>
    <div className="text-xs uppercase text-slate-500 mb-2 font-semibold tracking-wide">{title}</div>
    <div className={`bg-slate-900 border border-slate-800 rounded-xl p-4 whitespace-pre-wrap ${mono ? 'font-mono text-xs' : 'text-sm text-slate-200'}`}>
      {content || 'Sin información'}
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Informes de clientes — reports consolidados del pentest (no técnicos para
// cliente final + técnicos para archivo interno + demos en vivo).
// ─────────────────────────────────────────────────────────────────────────────

type ReportSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';
type ReportStatus = 'confirmed' | 'false_positive' | 'blocked' | 'info_only';

interface ReportFinding {
  id: number;
  title: string;
  severity: ReportSeverity;
  status: ReportStatus;
  exploitable: 'direct' | 'chained' | 'facilitator' | 'no' | 'unknown';
  impactBusiness: string;
  evidence: string;
  fix: string;
  cvss?: string;
  cwe?: string;
}

interface ClientReport {
  id: string;
  client: string;
  domain: string;
  date: string;
  engagement: string;
  architecture: string[];
  findings: ReportFinding[];
  demos: { id: string; title: string; icon: React.ComponentType<{ className?: string }>; summary: string; script: string; talkTrack: string }[];
  clientMessage: string;
  priority: { when: string; action: string; effort: string }[];
}

const CORITI_REPORT: ClientReport = {
  id: 'coriti-2026-04-13',
  client: 'Coriti',
  domain: 'coriti.com',
  date: '2026-04-13',
  engagement: 'Auditoría de seguridad autorizada · BlackWolf Security',
  architecture: [
    'coriti.com — Angular 17 SSG detrás de Fastly CDN, hosted en Firebase Hosting',
    'app.coriti.com — App Angular (theme Metronic) detrás de Fastly CDN',
    'v2.coriti.com — Panel admin PHP sobre nginx (SiteGround)',
    'api.coriti.com · rest.coriti.com · rest3.coriti.com — PHP 8.2.29 sobre Apache/2.4.65 con OpenSSL/1.0.2k-fips',
    'Analytics custom "Opamy" (api.coriti.com/opamy/)',
  ],
  findings: [
    {
      id: 1,
      title: 'Llave de Google Maps sin restricción',
      severity: 'medium',
      status: 'confirmed',
      exploitable: 'direct',
      impactBusiness: 'Cualquiera copia la llave AIzaSyANJ0tNW4YlMEA5KetpMWaf9a59nJAvRWo desde el JS y la usa como propia. Abuso documentado con Geocoding, Places y Directions. Un atacante puede disparar la factura de Google a decenas de miles de € en un día si no hay cap de billing.',
      evidence: 'curl a Geocoding/Places/Directions desde IP sin referer devolvió status:OK en los 3 APIs. Confirmado sin restricciones.',
      fix: 'Google Cloud Console → Credentials → Application restrictions: HTTP referrers → añadir solo coriti.com/*, *.coriti.com/*. API restrictions: limitar solo a Maps JavaScript API. Tiempo: 2 min.',
      cvss: 'CVSS 3.1: AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:L → 5.3 Medium',
      cwe: 'CWE-287',
    },
    {
      id: 2,
      title: 'CORS wildcard en APIs',
      severity: 'medium',
      status: 'confirmed',
      exploitable: 'chained',
      impactBusiness: 'Los servidores rest/rest3 responden "Access-Control-Allow-Origin: *" con "Allow-Headers: *". Cualquier web en internet puede leer respuestas no-autenticadas del API, lo que filtra datos internos que deberían estar scoped a coriti.com.',
      evidence: 'OPTIONS preflight con Origin:attacker.example devuelve ACAO:* + ACAH:*. Allow-Credentials no estaba activo.',
      fix: 'En Apache: configurar whitelist explícita de orígenes (coriti.com, app.coriti.com). Eliminar wildcard. Reiniciar Apache.',
      cvss: 'CVSS 3.1: AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:N/A:N → 5.0 Medium',
      cwe: 'CWE-942',
    },
    {
      id: 3,
      title: 'PHPSESSID sin Secure/HttpOnly/SameSite',
      severity: 'medium',
      status: 'confirmed',
      exploitable: 'chained',
      impactBusiness: 'Las cookies de sesión no tienen los 3 flags básicos. Si en algún punto aparece un XSS (hoy no probado), la cookie se roba al instante → secuestro de sesión de un cliente logueado.',
      evidence: 'curl -I a rest/rest3 devuelve Set-Cookie: PHPSESSID=... sin Secure, sin HttpOnly, sin SameSite.',
      fix: 'En php.ini: session.cookie_secure=1, session.cookie_httponly=1, session.cookie_samesite=Strict. O bien ini_set() al inicio del framework.',
      cvss: 'CVSS 3.1: AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:N/A:N → 6.5 Medium',
      cwe: 'CWE-614',
    },
    {
      id: 4,
      title: 'SPF softfail + DMARC p=none (email spoofing)',
      severity: 'high',
      status: 'confirmed',
      exploitable: 'direct',
      impactBusiness: 'Un atacante envía emails que parecen de coriti.com y llegan al inbox de clientes (no a spam). Demostrado: email spoofeado enviado vía swaks desde IP externa aceptado por Gmail con SMTP 250 OK. Riesgo directo de phishing suplantando a Coriti.',
      evidence: 'dig TXT coriti.com → "v=spf1 ... ~all". dig TXT _dmarc.coriti.com → "v=DMARC1; p=none; aspf=r; adkim=r". Demo en vivo: email enviado desde 88.18.34.154 a alex.ceo@blackwolfsec.io, aceptado por aspmx.l.google.com con 250 2.0.0 OK.',
      fix: 'Actualizar DNS: cambiar "~all" por "-all" en SPF y "p=none" por "p=reject" en DMARC. Añadir aspf=s, adkim=s (strict alignment). Tiempo: 5 min de DNS + 48h propagación.',
      cvss: 'CVSS 3.1: AV:N/AC:L/PR:N/UI:R/S:C/C:N/I:H/A:N → 7.4 High',
      cwe: 'CWE-290',
    },
    {
      id: 5,
      title: 'Cabeceras de seguridad ausentes',
      severity: 'medium',
      status: 'confirmed',
      exploitable: 'chained',
      impactBusiness: 'Faltan X-Frame-Options, CSP y X-Content-Type-Options en todos los dominios. Permite clickjacking del panel admin (iframe malicioso que engaña a un admin para que haga click en algo sin saberlo). Main site sí tiene HSTS, API subdomains no.',
      evidence: 'curl -I a coriti.com, app.coriti.com, v2.coriti.com, rest.coriti.com — ningún X-Frame-Options, CSP ni X-Content-Type-Options.',
      fix: 'Añadir headers: X-Frame-Options: DENY, Content-Security-Policy: frame-ancestors \'none\', X-Content-Type-Options: nosniff. En Apache .htaccess o nginx conf.',
      cvss: 'CVSS 3.1: AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N → 5.4 Medium',
      cwe: 'CWE-1021',
    },
    {
      id: 6,
      title: 'Server version disclosure (OpenSSL 1.0.2k EOL)',
      severity: 'low',
      status: 'confirmed',
      exploitable: 'facilitator',
      impactBusiness: 'Los servidores responden con "Apache/2.4.65 OpenSSL/1.0.2k-fips PHP/8.2.29" + "X-Powered-By: PHP/8.2.29". OpenSSL 1.0.2k está sin soporte desde 2019. Un atacante sabe exactamente qué CVEs buscar.',
      evidence: 'curl -I https://rest.coriti.com/ revela Server y X-Powered-By completos con versiones.',
      fix: 'En Apache: ServerTokens Prod, ServerSignature Off. Eliminar header X-Powered-By en php.ini con expose_php=Off. Plan de upgrade a OpenSSL 1.1.1+ o 3.0 (requiere ventana de mantenimiento).',
      cvss: 'CVSS 3.1: AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N → 5.3 Medium',
      cwe: 'CWE-200',
    },
    {
      id: 8,
      title: 'HSTS faltante en API subdomains',
      severity: 'low',
      status: 'confirmed',
      exploitable: 'facilitator',
      impactBusiness: 'coriti.com y app.coriti.com tienen HSTS. rest.coriti.com y rest3.coriti.com NO. Permite ataque MITM en WiFi público contra clientes del API móvil.',
      evidence: 'curl -I https://rest.coriti.com/ no tiene Strict-Transport-Security; en https://coriti.com/ sí lo tiene con max-age=31556926.',
      fix: 'Añadir "Strict-Transport-Security: max-age=31536000; includeSubDomains" a la config Apache de rest/rest3.',
      cvss: 'CVSS 3.1: AV:N/AC:H/PR:N/UI:R/S:U/C:L/I:L/A:N → 4.2 Medium',
      cwe: 'CWE-319',
    },
    {
      id: 7,
      title: 'Firebase API key en cliente JS',
      severity: 'info',
      status: 'false_positive',
      exploitable: 'no',
      impactBusiness: 'Reclasificado como no-vulnerabilidad. Las Firebase web API keys son públicas por diseño de Google. Se validó que Firestore y Identity Toolkit están DESHABILITADOS en proyecto coriti-d00ef, así que la llave no expone nada.',
      evidence: 'curl a Firestore devolvió "Cloud Firestore API has not been used". curl a signUp devolvió "CONFIGURATION_NOT_FOUND". No hay backend activo.',
      fix: 'No requiere acción. Documentar que las Firebase web keys no son credenciales secretas.',
    },
    {
      id: 11,
      title: 'Certificado TLS compartido en Fastly CDN',
      severity: 'info',
      status: 'false_positive',
      exploitable: 'no',
      impactBusiness: 'Reclasificado como informativo. El cert con 100+ SANs es el modelo multi-tenant estándar de Fastly. Cada tenant tiene su origin separado, claves privadas nunca salen del CDN. No es vulnerabilidad.',
      evidence: 'openssl s_client a coriti.com devuelve cert con CN=ebenezertseh.com y 102 SANs. Todos los SANs son clientes de Fastly, comportamiento esperado del CDN.',
      fix: 'No requiere acción. Informativo.',
    },
    {
      id: 9,
      title: 'CSRF en login de v2.coriti.com',
      severity: 'medium',
      status: 'blocked',
      exploitable: 'unknown',
      impactBusiness: 'No se pudo validar: SiteGround capta el tráfico de testing con sg-captcha y bloquea los intentos de fuzzing tras pocos requests. Necesita whitelist de IP para cerrar.',
      evidence: 'v2.coriti.com devuelve HTTP 202 con header "sg-captcha: challenge" tras los primeros requests. Captcha activo en SiteGround WAF.',
      fix: 'Pedir whitelist temporal a SiteGround del rango de IP de BlackWolf durante la ventana de testing. Alternativa: testing manual con Burp Suite en sesión autenticada.',
    },
    {
      id: 10,
      title: 'SQLi y fuzzing en APIs PHP',
      severity: 'high',
      status: 'blocked',
      exploitable: 'unknown',
      impactBusiness: 'No se pudo validar por el mismo captcha de SiteGround. Es donde está el riesgo real — un SQLi en PHP expuesto con versiones antiguas de OpenSSL tiene potencial de RCE/exfiltración masiva.',
      evidence: 'Intentos de sqlmap y ffuf fueron interceptados por SiteGround captcha tras reconocimiento inicial.',
      fix: 'Whitelist de IP durante window de testing. Plan: recon → autenticar → testing manual con Burp → sqlmap contra endpoints específicos identificados.',
    },
  ],
  demos: [
    {
      id: 'maps',
      title: 'Demo Google Maps — drenaje de billing',
      icon: Map,
      summary: 'Script en vivo que prueba que la llave de Maps acepta requests desde cualquier IP. Muestra al cliente en 90 segundos cuánto le podrían cobrar en 24h de abuso.',
      script: `# 1. Extraer la llave del JS público
curl -s https://coriti.com/main-2X3SVWU2.js | grep -oE 'AIzaSy[A-Za-z0-9_-]{33}'

# 2. Probar que funciona desde IP no autorizada
KEY="AIzaSyANJ0tNW4YlMEA5KetpMWaf9a59nJAvRWo"
for city in "Madrid" "Tokyo" "Berlin" "NYC" "Sydney"; do
  curl -s "https://maps.googleapis.com/maps/api/geocode/json?address=$city&key=$KEY" \\
    | jq -r '"\\(.status) — \\(.results[0].formatted_address // "n/a")"'
done

# 3. API más caro (Places $17/1000 requests)
curl -s "https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=restaurant&inputtype=textquery&key=$KEY" | jq .status

# 4. Proof con timestamp para el report
curl -s "https://maps.googleapis.com/maps/api/geocode/json?address=Madrid&key=$KEY" \\
  | jq '{evidence: "coriti.com Google Maps key accepts requests from untrusted IP", timestamp: now|todate, status: .status}'`,
      talkTrack: `"Esta llave está en tu web pública. La saco en 10 segundos, la uso desde mi portátil sin permiso. Google te cobra $5 por 1000 requests de Geocoding, $17 por 1000 de Places. Un atacante disparando 100 req/seg durante 1 hora te cuesta $1.800–$6.120. En 24h: ~€100.000 si no tenías cap de billing. Fix: 2 minutos en Google Cloud Console."`,
    },
    {
      id: 'spoof',
      title: 'Demo Email Spoofing — llega al inbox',
      icon: Mail,
      summary: 'Envío real de email con remitente falsificado soporte@coriti.com al email del propio cliente (CEO). Si llega al inbox, la vulnerabilidad queda demostrada en 30 seg.',
      script: `# ⚠️ ETICA: Solo enviar al email del propio cliente autorizado. Nunca a terceros.

# 1. Resolver MX del destinatario
dig MX blackwolfsec.io +short

# 2. Enviar spoof con swaks
swaks \\
  --to alex.ceo@blackwolfsec.io \\
  --from "soporte@coriti.com" \\
  --h-From "Soporte Coriti <soporte@coriti.com>" \\
  --h-Reply-To "soporte@coriti.com" \\
  --h-Subject "[DEMO PENTEST] Verificacion de cuenta urgente" \\
  --body "Demo autorizado BlackWolf. Si lees esto en INBOX, coriti.com permite spoofing. Fix: DMARC p=reject." \\
  --server aspmx.l.google.com \\
  --timeout 25

# 3. Buscar en el email recibido: Mostrar original → Authentication-Results
# Ver spf=softfail, dmarc=fail (p=NONE) confirmando la vulnerabilidad
# Resultado documentado: 13/04/2026 — Gmail aceptó con SMTP 250 OK`,
      talkTrack: `"Este email que recibió mi CEO tiene remitente soporte@coriti.com. Yo lo envié desde un servidor que no tiene nada que ver con ustedes. Gmail lo aceptó. Si mando el mismo email a sus clientes con un botón 'confirmar cuenta' hacia una web clonada, el 10-30% va a caer. Fix: 5 minutos de DNS."`,
    },
  ],
  clientMessage: `Hicimos una auditoría de seguridad en profundidad de tu infraestructura. Encontramos 7 hallazgos reales que recomendamos arreglar por orden de urgencia: 2 son de riesgo financiero directo (llave de Maps, spoofing de emails) y 5 son refuerzos de configuración relativamente rápidos de aplicar (horas, no días). Descartamos 2 hallazgos que el escaneo inicial marcó por error, y hay 2 más que no pudimos cerrar porque tu proveedor de hosting bloqueó parte del testing — necesitaríamos whitelist temporal para terminar esa parte.`,
  priority: [
    { when: '🚨 HOY', action: 'Restringir llave de Google Maps a dominios coriti.com', effort: '2 min · evita factura sorpresa' },
    { when: '🚨 HOY', action: 'Endurecer DMARC (p=reject) y SPF (-all)', effort: '5 min DNS · evita phishing suplantando tu marca' },
    { when: '⚡ Esta semana', action: 'Cabeceras de seguridad + flags cookies + CORS whitelist', effort: 'Cambios de config, sin riesgo' },
    { when: '📅 Este mes', action: 'Actualizar OpenSSL + ocultar versiones server', effort: 'Requiere ventana de mantenimiento' },
    { when: '🔓 Re-engage', action: 'Whitelist IP BlackWolf en SiteGround para cerrar SQLi/CSRF pendientes', effort: 'Coordinación con hosting' },
  ],
};

const REPORTS: ClientReport[] = [CORITI_REPORT];

const STATUS_META: Record<ReportStatus, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  confirmed: { label: 'Confirmada', color: 'bg-red-500/15 text-red-300 border-red-500/40', icon: ShieldAlert },
  false_positive: { label: 'Falso positivo', color: 'bg-slate-700/40 text-slate-300 border-slate-600', icon: XCircle },
  blocked: { label: 'No validable (bloqueado)', color: 'bg-amber-500/15 text-amber-300 border-amber-500/40', icon: AlertTriangle },
  info_only: { label: 'Informativo', color: 'bg-blue-500/15 text-blue-300 border-blue-500/40', icon: Eye },
};

const EXPLOIT_META: Record<ReportFinding['exploitable'], { label: string; color: string }> = {
  direct: { label: 'Explotable directo', color: 'text-red-400' },
  chained: { label: 'Explotable encadenado', color: 'text-amber-400' },
  facilitator: { label: 'Facilita otro ataque', color: 'text-blue-400' },
  no: { label: 'No explotable', color: 'text-slate-500' },
  unknown: { label: 'Sin validar', color: 'text-slate-400' },
};

const ClientReportsTab: React.FC = () => {
  const [selected, setSelected] = useState<ClientReport | null>(REPORTS[0] || null);
  if (!selected) {
    return (
      <div className="text-center py-16 text-slate-500">
        <FileText className="w-12 h-12 mx-auto mb-3 opacity-40" />
        Aún no hay informes de clientes.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-12 gap-6">
      <aside className="col-span-3">
        <div className="text-xs uppercase text-slate-500 font-semibold tracking-wide mb-3">Clientes</div>
        <div className="space-y-2">
          {REPORTS.map(r => (
            <button
              key={r.id}
              onClick={() => setSelected(r)}
              className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${
                selected.id === r.id
                  ? 'bg-purple-600/15 border-purple-500/50 text-white'
                  : 'bg-slate-900/40 border-slate-800 text-slate-300 hover:bg-slate-900'
              }`}
            >
              <div className="font-semibold">{r.client}</div>
              <div className="text-xs text-slate-500 mt-0.5">{r.domain}</div>
              <div className="text-xs text-slate-500 mt-1">{r.date}</div>
            </button>
          ))}
        </div>
      </aside>
      <section className="col-span-9">
        <ReportDetail report={selected} />
      </section>
    </div>
  );
};

const ReportDetail: React.FC<{ report: ClientReport }> = ({ report }) => {
  const confirmed = report.findings.filter(f => f.status === 'confirmed').length;
  const falsePositives = report.findings.filter(f => f.status === 'false_positive').length;
  const blocked = report.findings.filter(f => f.status === 'blocked').length;
  const direct = report.findings.filter(f => f.exploitable === 'direct').length;

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xs uppercase text-purple-400 font-semibold tracking-wide mb-1">Informe de pentest</div>
            <h2 className="text-3xl font-bold">{report.client}</h2>
            <div className="text-slate-400 mt-1">{report.domain} · {report.date}</div>
            <div className="text-xs text-slate-500 mt-2">{report.engagement}</div>
          </div>
          <div className="grid grid-cols-4 gap-3 text-center">
            <Stat label="Confirmadas" value={confirmed} tone="text-red-300" />
            <Stat label="Explotables directo" value={direct} tone="text-red-400" />
            <Stat label="Falsos positivos" value={falsePositives} tone="text-slate-400" />
            <Stat label="Bloqueadas" value={blocked} tone="text-amber-300" />
          </div>
        </div>
      </div>

      {/* Arquitectura */}
      <Block icon={Server} title="Arquitectura del objetivo">
        <ul className="text-sm text-slate-300 space-y-1.5">
          {report.architecture.map((a, i) => (
            <li key={i} className="flex gap-2"><span className="text-slate-600">·</span>{a}</li>
          ))}
        </ul>
      </Block>

      {/* Mensaje al cliente */}
      <Block icon={FileText} title="Mensaje para el cliente (no técnico)">
        <div className="text-sm text-slate-200 leading-relaxed bg-slate-950/60 border border-slate-800 rounded-xl p-4">
          {report.clientMessage}
        </div>
      </Block>

      {/* Findings */}
      <Block icon={Bug} title={`Hallazgos detallados (${report.findings.length})`}>
        <div className="space-y-3">
          {report.findings.map(f => <FindingCard key={f.id} finding={f} />)}
        </div>
      </Block>

      {/* Demos */}
      <Block icon={Zap} title="Demos en vivo para reunión con cliente">
        <div className="space-y-4">
          {report.demos.map(d => <DemoCard key={d.id} demo={d} />)}
        </div>
      </Block>

      {/* Priorización */}
      <Block icon={ListChecks} title="Priorización de remediation">
        <div className="space-y-2">
          {report.priority.map((p, i) => (
            <div key={i} className="flex items-start gap-3 bg-slate-950/60 border border-slate-800 rounded-xl p-3">
              <div className="font-semibold text-slate-200 min-w-[140px]">{p.when}</div>
              <div className="flex-1">
                <div className="text-sm text-slate-200">{p.action}</div>
                <div className="text-xs text-slate-500 mt-0.5">{p.effort}</div>
              </div>
            </div>
          ))}
        </div>
      </Block>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: number; tone: string }> = ({ label, value, tone }) => (
  <div className="bg-slate-950/50 border border-slate-800 rounded-xl px-3 py-2 min-w-[100px]">
    <div className={`text-2xl font-bold ${tone}`}>{value}</div>
    <div className="text-[10px] uppercase text-slate-500 tracking-wide mt-0.5">{label}</div>
  </div>
);

const Block: React.FC<{ icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5">
    <div className="flex items-center gap-2 mb-4">
      <Icon className="w-4 h-4 text-purple-400" />
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-300">{title}</h3>
    </div>
    {children}
  </div>
);

const FindingCard: React.FC<{ finding: ReportFinding }> = ({ finding }) => {
  const [open, setOpen] = useState(false);
  const sMeta = STATUS_META[finding.status];
  const eMeta = EXPLOIT_META[finding.exploitable];
  const SIcon = sMeta.icon;
  return (
    <div className="bg-slate-950/60 border border-slate-800 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-start gap-3 p-4 hover:bg-slate-900/40 text-left"
      >
        <div className="flex-shrink-0 mt-0.5">
          <div className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded border ${SEV_COLOR[finding.severity]}`}>
            {SEV_LABEL[finding.severity]}
          </div>
        </div>
        <div className="flex-1">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="font-semibold text-slate-100">#{finding.id} · {finding.title}</div>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                <div className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border ${sMeta.color}`}>
                  <SIcon className="w-3 h-3" /> {sMeta.label}
                </div>
                <div className={`text-xs ${eMeta.color}`}>{eMeta.label}</div>
                {finding.cwe && <div className="text-xs text-slate-500">{finding.cwe}</div>}
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
          </div>
        </div>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-slate-800 pt-3">
          <DetailRow label="Impacto de negocio" value={finding.impactBusiness} />
          <DetailRow label="Evidencia" value={finding.evidence} mono />
          <DetailRow label="Fix" value={finding.fix} />
          {finding.cvss && <DetailRow label="CVSS" value={finding.cvss} mono />}
        </div>
      )}
    </div>
  );
};

const DetailRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
  <div>
    <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold mb-1">{label}</div>
    <div className={`text-sm text-slate-200 leading-relaxed whitespace-pre-wrap ${mono ? 'font-mono text-xs bg-slate-900 border border-slate-800 rounded-lg p-3' : ''}`}>
      {value}
    </div>
  </div>
);

const DemoCard: React.FC<{ demo: ClientReport['demos'][number] }> = ({ demo }) => {
  const [copied, setCopied] = useState(false);
  const Icon = demo.icon;
  const copy = () => {
    navigator.clipboard.writeText(demo.script).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className="bg-slate-950/60 border border-slate-800 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-600/20 border border-purple-500/30 flex items-center justify-center">
            <Icon className="w-4 h-4 text-purple-300" />
          </div>
          <div className="flex-1">
            <div className="font-semibold text-slate-100">{demo.title}</div>
            <div className="text-xs text-slate-400 mt-0.5">{demo.summary}</div>
          </div>
        </div>
      </div>
      <div className="p-4 space-y-3">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold mb-1">Script</div>
          <div className="relative">
            <pre className="font-mono text-xs bg-slate-900 border border-slate-800 rounded-lg p-3 overflow-x-auto whitespace-pre text-slate-200">{demo.script}</pre>
            <button
              onClick={copy}
              className="absolute top-2 right-2 flex items-center gap-1 text-xs px-2 py-1 bg-slate-800 border border-slate-700 rounded hover:bg-slate-700"
            >
              {copied ? <CheckSquare className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold mb-1">Talk track (qué decir al cliente)</div>
          <div className="text-sm text-slate-200 leading-relaxed italic bg-slate-900/60 border border-slate-800 rounded-lg p-3">
            {demo.talkTrack}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Mythonos;
