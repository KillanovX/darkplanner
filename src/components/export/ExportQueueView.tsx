import React from 'react';
import { ExportJob } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface ExportQueueViewProps {
  jobs: ExportJob[];
  onClearDone: () => void;
}

export const ExportQueueView: React.FC<ExportQueueViewProps> = ({ jobs, onClearDone }) => {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between">
        <h1 className="text-base font-semibold text-white">Fila de Exportação (FFmpeg & CapCut)</h1>
        {jobs.some((j) => j.status !== 'running' && j.status !== 'queued') && (
          <button
            onClick={onClearDone}
            className="px-3 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 border border-surface-700 text-xs text-zinc-300"
          >
            Limpar concluídos
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-3">
        {jobs.length === 0 ? (
          <div className="p-10 rounded-xl border border-dashed border-surface-700 text-center space-y-2">
            <MaterialIcon name="outbox" size={34} className="text-zinc-600" />
            <p className="text-sm text-zinc-300">Nenhuma exportação na fila</p>
            <p className="text-xs text-zinc-500">
              Abra um projeto no Studio e clique em <strong>Exportar MP4</strong> ou <strong>CapCut Draft</strong>.
            </p>
          </div>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="p-4 rounded-xl bg-surface-900 border border-surface-700/70 space-y-2.5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MaterialIcon
                    name={job.format === 'capcut' ? 'content_cut' : 'movie'}
                    size={18}
                    className="text-accent-400"
                  />
                  <span className="text-sm font-medium text-white truncate">{job.projectName}</span>
                  <span className="text-[11px] font-mono uppercase px-1.5 py-0.5 rounded bg-surface-800 text-zinc-300">
                    {job.format}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {job.status === 'running' && (
                    <button
                      onClick={() => window.darkplanner.cancelExportJob(job.id)}
                      className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300"
                    >
                      Cancelar
                    </button>
                  )}
                  {job.status === 'done' && (
                    <button
                      onClick={() => window.darkplanner.openPath(job.outputPath)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-xs text-emerald-300"
                    >
                      <MaterialIcon name="folder_open" size={15} />
                      Abrir destino
                    </button>
                  )}
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-surface-800 overflow-hidden">
                <div
                  style={{ width: `${job.progress}%` }}
                  className={`h-full transition-all ${
                    job.status === 'error'
                      ? 'bg-rose-500'
                      : job.status === 'done'
                      ? 'bg-emerald-500'
                      : 'bg-accent-500'
                  }`}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="truncate">{job.error || job.message || job.outputPath}</span>
                <span className="font-mono shrink-0">{job.progress}%</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
