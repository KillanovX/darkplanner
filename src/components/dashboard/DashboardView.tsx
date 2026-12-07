import React, { useEffect, useState } from 'react';
import { ChannelRecord, ExportJob, StudioProjectSummary } from '../../types';
import { MaterialIcon } from '../MaterialIcon';
import { NavSection } from '../Sidebar';

interface DashboardViewProps {
  channels: ChannelRecord[];
  exportJobs: ExportJob[];
  ffmpegAvailable: boolean;
  onNavigate: (section: NavSection) => void;
  onOpenChannel: (channelId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  channels,
  exportJobs,
  ffmpegAvailable,
  onNavigate,
  onOpenChannel,
}) => {
  const [studioProjects, setStudioProjects] = useState<StudioProjectSummary[]>([]);
  const [catalogCount, setCatalogCount] = useState(0);
  const [ideasCount, setIdeasCount] = useState(0);

  useEffect(() => {
    (async () => {
      const [projs, cat, ideas] = await Promise.all([
        window.darkplanner.listStudioProjects(),
        window.darkplanner.listNicheCatalog(),
        window.darkplanner.listSavedIdeas(),
      ]);
      setStudioProjects(projs);
      setCatalogCount(cat.length);
      setIdeasCount(ideas.length);
    })();
  }, []);

  const totalVideos = channels.reduce((acc, c) => acc + c.videos.length, 0);
  const exportedVideos = channels.reduce((acc, c) => acc + c.videos.filter((v) => v.stage === 'exportado').length, 0);
  const inProgressVideos = totalVideos - exportedVideos;

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-surface-950">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">Dashboard</h1>
          <p className="text-xs text-zinc-500 mt-0.5">Visão geral da sua produção local de canais dark</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('niche')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-900 hover:bg-surface-850 border border-surface-700 text-xs text-zinc-200"
          >
            <MaterialIcon name="radar" size={16} className="text-accent-400" />
            Niche Finder
          </button>
          <button
            onClick={() => onNavigate('studio')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
          >
            <MaterialIcon name="movie_edit" size={16} />
            Abrir Studio
          </button>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Canais Ativos', value: channels.length, icon: 'subscriptions', sub: `${totalVideos} vídeos na fila` },
          { label: 'Em Produção', value: inProgressVideos, icon: 'pending_actions', sub: `${exportedVideos} exportados` },
          { label: 'Projetos Studio', value: studioProjects.length, icon: 'movie_edit', sub: ffmpegAvailable ? 'FFmpeg pronto' : 'FFmpeg ausente' },
          { label: 'Niche Finder', value: catalogCount, icon: 'local_fire_department', sub: `${ideasCount} ideias salvas` },
        ].map((kpi) => (
          <div key={kpi.label} className="p-4 rounded-xl bg-surface-900 border border-surface-700/80 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>{kpi.label}</span>
              <MaterialIcon name={kpi.icon} size={18} className="text-accent-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-white">{kpi.value}</div>
            <div className="text-[11px] text-zinc-500">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Atalhos + Canais Recentes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-5 rounded-xl bg-surface-900 border border-surface-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Meus Canais</h2>
            <button onClick={() => onNavigate('channels')} className="text-xs text-accent-400 hover:underline">
              Gerenciar todos
            </button>
          </div>
          {channels.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">Nenhum canal criado ainda. Clique em "+ Novo Canal" na barra lateral.</p>
          ) : (
            <div className="space-y-2">
              {channels.slice(0, 5).map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => onOpenChannel(ch.id)}
                  className="w-full p-3 rounded-lg bg-surface-850 hover:bg-surface-800 border border-surface-700/60 flex items-center justify-between text-left"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{ch.name}</div>
                    <div className="text-[11px] text-zinc-500">{ch.niche} · {ch.editStyle.aspectRatio}</div>
                  </div>
                  <span className="text-xs font-mono text-zinc-400">{ch.videos.length} vídeos</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-5 rounded-xl bg-surface-900 border border-surface-700/80 space-y-3">
          <h2 className="text-sm font-semibold text-white">Fluxo Rápido</h2>
          <div className="space-y-2 text-xs">
            {[
              { title: 'Sincronizador SRT', desc: 'Importe um .SRT e gere cenas sincronizadas no Studio', section: 'srt' as NavSection, icon: 'subtitles' },
              { title: 'Biblioteca de Skills', desc: 'Prompts prontos para estilos visuais, SRT e roteiros', section: 'skills' as NavSection, icon: 'auto_awesome' },
              { title: 'Niche Finder & Dobra', desc: 'Mapeie canais outliers e envie títulos direto pra fila', section: 'niche' as NavSection, icon: 'radar' },
              { title: 'Fila de Exportação', desc: `${exportJobs.length} job(s) recentes (MP4 + CapCut Draft)`, section: 'exports' as NavSection, icon: 'outbox' },
            ].map((item) => (
              <button
                key={item.title}
                onClick={() => onNavigate(item.section)}
                className="w-full p-3 rounded-lg bg-surface-850 hover:bg-surface-800 border border-surface-700/60 flex items-center gap-3 text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-accent-500/15 text-accent-400 flex items-center justify-center shrink-0">
                  <MaterialIcon name={item.icon} size={18} />
                </div>
                <div className="min-w-0">
                  <div className="font-medium text-white">{item.title}</div>
                  <div className="text-[11px] text-zinc-500 truncate">{item.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
