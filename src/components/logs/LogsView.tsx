import React from 'react';
import { LogEntry } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface LogsViewProps {
  logs: LogEntry[];
  onClear: () => void;
}

export const LogsView: React.FC<LogsViewProps> = ({ logs, onClear }) => {
  const handleCopy = async () => {
    const text = logs
      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}`)
      .join('\n');
    await navigator.clipboard.writeText(text);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <MaterialIcon name="terminal" size={20} className="text-accent-400" />
          <h1 className="text-base font-semibold text-white">Logs do Sistema</h1>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-850 text-zinc-400 border border-surface-700">
            {logs.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 disabled:opacity-40 border border-surface-700 text-xs text-zinc-200"
          >
            <MaterialIcon name="content_copy" size={14} />
            Copiar
          </button>
          <button
            onClick={onClear}
            disabled={logs.length === 0}
            className="px-3 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 disabled:opacity-40 border border-surface-700 text-xs text-zinc-300"
          >
            Limpar
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6 font-mono text-xs space-y-1.5">
        {logs.length === 0 ? (
          <p className="text-zinc-500">Nenhum evento registrado ainda.</p>
        ) : (
          logs.map((entry) => (
            <div
              key={entry.id}
              className="px-3 py-2 rounded-lg bg-surface-900 border border-surface-700/60 flex items-start gap-3"
            >
              <span className="text-zinc-500 shrink-0">{entry.timestamp.slice(11, 19)}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[10px] uppercase shrink-0 ${
                  entry.level === 'error'
                    ? 'bg-rose-500/20 text-rose-300'
                    : entry.level === 'warn'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-accent-500/15 text-accent-300'
                }`}
              >
                {entry.source}
              </span>
              <span className="text-zinc-200 break-all">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
