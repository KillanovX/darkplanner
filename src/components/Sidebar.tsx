import React from 'react';
import { MaterialIcon } from './MaterialIcon';

export type NavSection = 'channels' | 'niche' | 'studio' | 'exports' | 'settings';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  runningExports: number;
  ffmpegAvailable: boolean;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: string }[] = [
  { id: 'channels', label: 'Canais', icon: 'subscriptions' },
  { id: 'niche', label: 'Niche Finder', icon: 'travel_explore' },
  { id: 'studio', label: 'Studio', icon: 'movie_edit' },
  { id: 'exports', label: 'Exportações', icon: 'outbox' },
  { id: 'settings', label: 'Configurações', icon: 'tune' },
];

export const Sidebar: React.FC<SidebarProps> = ({ active, onSelect, runningExports, ffmpegAvailable }) => {
  return (
    <aside className="w-56 shrink-0 bg-surface-900 border-r border-surface-700/80 flex flex-col justify-between select-none">
      <div>
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-surface-700/60">
          <div className="w-7 h-7 rounded-lg bg-accent-500/20 border border-accent-500/40 flex items-center justify-center text-accent-400">
            <MaterialIcon name="auto_awesome_motion" size={18} />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-white">Dark Planner</div>
            <div className="text-[11px] text-zinc-500 font-mono">v3.0 Open</div>
          </div>
        </div>

        <nav className="p-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelect(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-accent-500/15 text-white border border-accent-500/30'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-surface-800 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <MaterialIcon name={item.icon} size={18} className={isActive ? 'text-accent-400' : 'text-zinc-500'} />
                  {item.label}
                </span>
                {item.id === 'exports' && runningExports > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-accent-500 text-white">
                    {runningExports}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-surface-700/60 space-y-2">
        <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded-md bg-surface-850 border border-surface-700/60">
          <span className="text-zinc-400 flex items-center gap-1.5">
            <MaterialIcon name="memory" size={15} />
            FFmpeg
          </span>
          <span className={`font-mono text-[11px] ${ffmpegAvailable ? 'text-emerald-400' : 'text-amber-400'}`}>
            {ffmpegAvailable ? 'Pronto' : 'Ausente'}
          </span>
        </div>
        <div className="text-[11px] text-zinc-500 px-1">100% local · Gratuito (MIT)</div>
      </div>
    </aside>
  );
};
