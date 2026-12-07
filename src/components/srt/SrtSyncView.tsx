import React, { useMemo, useRef, useState } from 'react';
import { formatSecToClock, groupSrtIntoScenes, parseSrt } from '../../lib/srtParser';
import { StudioClip } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface SrtSyncViewProps {
  onProjectCreated: (projectId: string) => void;
}

export const SrtSyncView: React.FC<SrtSyncViewProps> = ({ onProjectCreated }) => {
  const [rawSrt, setRawSrt] = useState('');
  const [projectName, setProjectName] = useState('Projeto SRT Sincronizado');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [sceneSec, setSceneSec] = useState(5);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const cues = useMemo(() => parseSrt(rawSrt), [rawSrt]);
  const scenes = useMemo(() => groupSrtIntoScenes(cues, sceneSec), [cues, sceneSec]);
  const totalSec = cues.length > 0 ? cues[cues.length - 1].endSec : 0;

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleLoadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRawSrt(await file.text());
    setProjectName(file.name.replace(/\.srt$/i, ''));
    e.target.value = '';
  };

  const handleCopyPromptList = async () => {
    if (scenes.length === 0) return;
    const text = scenes
      .map(
        (s) =>
          `[Cena ${String(s.sceneNumber).padStart(2, '0')} | ${formatSecToClock(s.startSec)} -> ${formatSecToClock(
            s.endSec
          )} | ${s.durationSec.toFixed(1)}s]\nTrecho: ${s.text}`
      )
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    flash(`${scenes.length} cenas copiadas para a área de transferência.`);
  };

  const handleSendToStudio = async () => {
    if (scenes.length === 0) return;
    const created = await window.darkplanner.createStudioProject({
      name: projectName.trim() || 'Projeto SRT',
      aspectRatio,
      fps: 30,
    });

    const textClips: StudioClip[] = scenes.map((s) => ({
      id: crypto.randomUUID(),
      track: 'text',
      name: `Cena ${String(s.sceneNumber).padStart(2, '0')}`,
      startSec: s.startSec,
      durationSec: Math.max(0.5, s.durationSec),
      mediaKind: 'text',
      text: s.text.slice(0, 90),
      textPreset: 'editorial',
      fontSize: 44,
      textColor: '#FFFFFF',
      positionY: 82,
    }));

    await window.darkplanner.saveStudioProject({ ...created, clips: textClips });
    onProjectCreated(created.id);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5">
          <MaterialIcon name="subtitles" size={20} className="text-accent-400" />
          <h1 className="text-base font-semibold text-white">Sincronizador SRT</h1>
          {scenes.length > 0 && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-accent-500/15 text-accent-300 border border-accent-500/30">
              {scenes.length} cenas · {formatSecToClock(totalSec)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input ref={fileRef} type="file" accept=".srt,.txt" onChange={handleLoadFile} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 border border-surface-700 text-xs text-zinc-200"
          >
            <MaterialIcon name="upload_file" size={16} />
            Importar .SRT
          </button>
          <button
            onClick={handleCopyPromptList}
            disabled={scenes.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 disabled:opacity-40 border border-surface-700 text-xs text-zinc-200"
          >
            <MaterialIcon name="content_copy" size={15} />
            Copiar Blocos p/ IA
          </button>
          <button
            onClick={handleSendToStudio}
            disabled={scenes.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 disabled:opacity-40 text-xs font-medium text-white"
          >
            <MaterialIcon name="movie_edit" size={15} />
            Criar Projeto no Studio
          </button>
        </div>
      </header>

      {feedback && (
        <div className="px-6 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-xs text-emerald-300 shrink-0">
          {feedback}
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Entrada SRT + Controles */}
        <div className="lg:col-span-5 border-r border-surface-700/70 p-5 flex flex-col gap-3 overflow-hidden">
          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="col-span-2 space-y-1">
              <span className="text-zinc-400">Nome do Projeto</span>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Duração / cena</span>
              <select
                value={sceneSec}
                onChange={(e) => setSceneSec(Number(e.target.value))}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-2 py-1.5 text-zinc-100"
              >
                <option value={4}>~4s</option>
                <option value={5}>~5s</option>
                <option value={7}>~7s</option>
                <option value={10}>~10s</option>
              </select>
            </label>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Conteúdo .SRT (cole ou importe)</span>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16')}
              className="bg-surface-900 border border-surface-700 rounded px-2 py-1 text-zinc-300"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
            </select>
          </div>

          <textarea
            value={rawSrt}
            onChange={(e) => setRawSrt(e.target.value)}
            placeholder={'1\n00:00:00,000 --> 00:00:04,500\nCole aqui o conteúdo do seu arquivo .SRT...'}
            className="flex-1 w-full bg-surface-900 border border-surface-700 rounded-xl p-3 text-xs font-mono text-zinc-200 resize-none"
          />
        </div>

        {/* Cenas Sincronizadas */}
        <div className="lg:col-span-7 p-5 overflow-y-auto space-y-2.5">
          {scenes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-2">
              <MaterialIcon name="view_timeline" size={36} className="text-zinc-600" />
              <p className="text-sm text-zinc-300">Importe ou cole um .SRT para decupar em cenas</p>
              <p className="text-xs text-zinc-500 max-w-md">
                O sincronizador agrupa as falas no ritmo escolhido e cria automaticamente a faixa de legendas/destaques
                no Studio ou gera os blocos prontos para suas Skills de geração de imagem.
              </p>
            </div>
          ) : (
            scenes.map((scene) => (
              <div
                key={scene.sceneNumber}
                className="p-3.5 rounded-xl bg-surface-900 border border-surface-700/70 flex items-start gap-3"
              >
                <div className="px-2 py-1 rounded-lg bg-accent-500/15 border border-accent-500/30 text-accent-300 font-mono text-xs font-semibold shrink-0">
                  #{String(scene.sceneNumber).padStart(2, '0')}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
                    <span>
                      {formatSecToClock(scene.startSec)} → {formatSecToClock(scene.endSec)}
                    </span>
                    <span>·</span>
                    <span>{scene.durationSec.toFixed(1)}s</span>
                  </div>
                  <p className="text-xs text-zinc-100 mt-1 leading-relaxed">{scene.text}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
