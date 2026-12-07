import React from 'react';
import { ChannelRecord } from '../types';
import { MaterialIcon } from './MaterialIcon';

export type NavSection =
  | 'dashboard'
  | 'channels'
  | 'studio'
  | 'srt'
  | 'tts'
  | 'skills'
  | 'assets'
  | 'niche'
  | 'exports'
  | 'logs'
  | 'settings';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  channels: ChannelRecord[];
  selectedChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
  onQuickNewChannel: () => void;
  runningExports: number;
  ffmpegAvailable: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  active,
  onSelect,
  channels,
  selectedChannelId,
  onSelectChannel,
  onQuickNewChannel,
  runningExports,
  ffmpegAvailable,
}) => {
  const navBtn = (id: NavSection, label: string, icon: string, badge?: string | number) => {
    const isActive = active === id;
    return (
      <button
        key={id}
        onClick={() => onSelect(id)}
        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
          isActive
            ? 'bg-accent-500/15 text-white border border-accent-500/35'
            : 'text-zinc-400 hover:text-zinc-100 hover:bg-surface-850 border border-transparent'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <MaterialIcon name={icon} size={17} className={isActive ? 'text-accent-400' : 'text-zinc-500'} />
          <span className="truncate">{label}</span>
        </span>
        {badge !== undefined && badge !== 0 && (
          <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-accent-500/20 text-accent-300 border border-accent-500/30">
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-60 shrink-0 bg-surface-900 border-r border-surface-700/80 flex flex-col justify-between select-none">
      <div className="flex-1 overflow-y-auto">
        {/* Brand Header (identidade DarkPlanner Desktop) */}
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-surface-700/60">
          <div className="w-7 h-7 rounded-lg bg-accent-500 flex items-center justify-center text-white font-bold text-sm shadow-sm shadow-accent-500/30">
            D
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold tracking-tight text-white">DarkPlanner</span>
            <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-accent-500/15 text-accent-400 border border-accent-500/30">
              OPEN
            </span>
          </div>
        </div>

        <div className="p-2.5 space-y-4">
          {/* VISÃO GERAL */}
          <div className="space-y-1">
            <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Visão Geral</div>
            {navBtn('dashboard', 'Dashboard', 'dashboard')}
          </div>

          {/* MEUS CANAIS */}
          <div className="space-y-1">
            <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Meus Canais</div>
            {navBtn('channels', 'Gestão de Canais', 'subscriptions', channels.length || undefined)}
            {channels.slice(0, 5).map((ch) => {
              const isSelected = active === 'channels' && selectedChannelId === ch.id;
              return (
                <button
                  key={ch.id}
                  onClick={() => onSelectChannel(ch.id)}
                  className={`w-full flex items-center gap-2 pl-4 pr-2.5 py-1 rounded-md text-xs transition-colors ${
                    isSelected ? 'text-accent-300 bg-surface-850' : 'text-zinc-400 hover:text-zinc-200 hover:bg-surface-850/60'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                  <span className="truncate">{ch.name}</span>
                </button>
              );
            })}
            <button
              onClick={onQuickNewChannel}
              className="w-full flex items-center gap-2 pl-4 pr-2.5 py-1 rounded-md text-xs text-emerald-400 hover:bg-emerald-500/10 transition-colors"
            >
              <MaterialIcon name="add" size={14} />
              <span>Novo Canal</span>
            </button>
          </div>

          {/* PRODUÇÃO */}
          <div className="space-y-1">
            <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Produção</div>
            {navBtn('studio', 'Studio', 'movie_edit')}
            {navBtn('srt', 'Sincronizador SRT', 'subtitles')}
            {navBtn('tts', 'Text to Speech', 'record_voice_over')}
          </div>

          {/* BIBLIOTECA */}
          <div className="space-y-1">
            <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Biblioteca</div>
            {navBtn('skills', 'Biblioteca de Skills', 'auto_awesome')}
            {navBtn('assets', 'Personagens & Prompts', 'groups')}
          </div>

          {/* TENDÊNCIAS */}
          <div className="space-y-1">
            <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Tendências</div>
            {navBtn('niche', 'Niche Finder', 'local_fire_department')}
          </div>

          {/* SISTEMA */}
          <div className="space-y-1">
            <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Sistema</div>
            {navBtn('exports', 'Exportações', 'outbox', runningExports)}
            {navBtn('logs', 'Logs', 'terminal')}
            {navBtn('settings', 'Configurações', 'tune')}
          </div>
        </div>
      </div>

      {/* Rodapé com status (estilo v2.0.20) */}
      <div className="p-3 border-t border-surface-700/60 space-y-2 bg-surface-950/60">
        <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-surface-900 border border-surface-700/70">
          <span className="flex items-center gap-2 text-zinc-300">
            <span
              className={`w-2 h-2 rounded-full ${
                runningExports > 0 ? 'bg-accent-400 animate-pulse' : ffmpegAvailable ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {runningExports > 0 ? 'Exportando' : ffmpegAvailable ? 'Pronto' : 'Sem FFmpeg'}
          </span>
          <span className="font-mono text-[10px] text-accent-400">APP</span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-zinc-500 px-1">
          <span>DarkPlanner v3.0</span>
          <span>MIT · Local</span>
        </div>
      </div>
    </aside>
  );
};
