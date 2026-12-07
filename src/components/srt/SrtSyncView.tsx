import React, { useMemo, useRef, useState } from 'react';
import {
  formatSecToClock,
  mergeAdjacentCues,
  moveWordBetweenCues,
  parseSrt,
  serializeSrt,
  SrtCue,
} from '../../lib/srtParser';
import { AspectRatio, StudioClip } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface SrtSyncViewProps {
  onProjectCreated: (projectId: string) => void;
  onExportStarted?: () => void;
}

export const SrtSyncView: React.FC<SrtSyncViewProps> = ({ onProjectCreated, onExportStarted }) => {
  const [originalRaw, setOriginalRaw] = useState('');
  const [cues, setCues] = useState<SrtCue[]>([]);
  const [projectName, setProjectName] = useState('Projeto SRT Sincronizado');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [mediaFiles, setMediaFiles] = useState<string[]>([]);
  const [narrationFile, setNarrationFile] = useState<string>('');
  const [centeredCut, setCenteredCut] = useState(true);
  const [accelThreshold, setAccelThreshold] = useState(7.5);
  const [decelThreshold, setDecelThreshold] = useState(9.5);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const totalSec = cues.length > 0 ? cues[cues.length - 1].endSec : 0;

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const applyRawSrt = (raw: string) => {
    setOriginalRaw(raw);
    setCues(parseSrt(raw));
  };

  const handleLoadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    applyRawSrt(await file.text());
    setProjectName(file.name.replace(/\.srt$/i, ''));
    e.target.value = '';
  };

  const handleSelectMedia = async () => {
    const files = await window.darkplanner.selectFiles([
      { name: 'Imagens e Vídeos', extensions: ['mp4', 'mov', 'mkv', 'webm', 'jpg', 'jpeg', 'png', 'webp'] },
    ]);
    if (files.length > 0) {
      // Ordenação natural numérica (1, 2, ..., 10)
      const sorted = [...files].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
      setMediaFiles(sorted);
      flash(`${sorted.length} mídia(s) selecionada(s) em ordem numérica.`);
    }
  };

  const handleSelectNarration = async () => {
    const files = await window.darkplanner.selectFiles([
      { name: 'Áudio', extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg'] },
    ]);
    if (files[0]) setNarrationFile(files[0]);
  };

  const handleDownloadEditedSrt = () => {
    if (cues.length === 0) return;
    const blob = new Blob([serializeSrt(cues)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_editado.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPromptBlocks = async () => {
    if (cues.length === 0) return;
    const text = cues
      .map(
        (c) =>
          `[Cena ${String(c.index).padStart(2, '0')} | ${formatSecToClock(c.startSec)} -> ${formatSecToClock(
            c.endSec
          )} | ${(c.durationSec + (c.gapAfterSec || 0)).toFixed(2)}s]\n${c.text}`
      )
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    flash(`${cues.length} blocos copiados para gerar prompts na IA.`);
  };

  const buildStudioProjectFromSync = async () => {
    const created = await window.darkplanner.createStudioProject({
      name: projectName.trim() || 'Projeto SRT',
      aspectRatio,
      fps: 30,
    });

    const clips: StudioClip[] = [];

    if (narrationFile) {
      const probe = await window.darkplanner.probeMedia(narrationFile);
      clips.push({
        id: crypto.randomUUID(),
        track: 'narration',
        name: narrationFile.split(/[\\/]/).pop() || 'Narração',
        startSec: 0,
        durationSec: Math.max(probe.durationSec, totalSec),
        sourcePath: narrationFile,
        mediaKind: 'audio',
        volume: 1,
      });
    }

    // Casamento 1:1 (cada bloco herda o gap de silêncio até o próximo bloco)
    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      const sceneDur = Number(Math.max(0.3, cue.durationSec + (cue.gapAfterSec || 0)).toFixed(2));

      clips.push({
        id: crypto.randomUUID(),
        track: 'text',
        name: `Bloco ${String(cue.index).padStart(2, '0')}`,
        startSec: cue.startSec,
        durationSec: Math.max(0.3, cue.durationSec),
        mediaKind: 'text',
        text: cue.text.slice(0, 95),
        textPreset: 'editorial',
        fontSize: 44,
        textColor: '#FFFFFF',
        positionY: 82,
      });

      const mediaPath = mediaFiles[i];
      if (mediaPath) {
        const probe = await window.darkplanner.probeMedia(mediaPath);
        const isImg = probe.mediaKind === 'image';
        const trimStartSec =
          !isImg && centeredCut && probe.durationSec > sceneDur
            ? Number(((probe.durationSec - sceneDur) / 2).toFixed(2))
            : 0;

        clips.push({
          id: crypto.randomUUID(),
          track: 'video',
          name: `${String(cue.index).padStart(2, '0')}_${mediaPath.split(/[\\/]/).pop() || 'midia'}`,
          startSec: cue.startSec,
          durationSec: sceneDur,
          sourcePath: mediaPath,
          mediaKind: probe.mediaKind,
          trimStartSec,
          kenBurns: isImg ? (i % 2 === 0 ? 'zoom-in' : 'zoom-out') : 'none',
          transitionIn: 'fade',
          transitionDurationSec: 0.35,
          volume: isImg ? 1 : 0.1,
        });
      }
    }

    return window.darkplanner.saveStudioProject({ ...created, clips });
  };

  const handleOpenInStudio = async () => {
    if (cues.length === 0) return;
    const saved = await buildStudioProjectFromSync();
    onProjectCreated(saved.id);
  };

  const handleExportCapCutDirect = async () => {
    if (cues.length === 0) return;
    const saved = await buildStudioProjectFromSync();
    await window.darkplanner.exportCapCut(saved.id);
    flash('Draft CapCut sincronizado enviado para a Fila de Exportação!');
    onExportStarted?.();
  };

  const countMatches = mediaFiles.length > 0 && mediaFiles.length === cues.length;

  const previewRows = useMemo(
    () =>
      cues.map((c, idx) => ({
        cue: c,
        sceneDur: Number((c.durationSec + (c.gapAfterSec || 0)).toFixed(2)),
        mediaName: mediaFiles[idx]?.split(/[\\/]/).pop() || null,
      })),
    [cues, mediaFiles]
  );

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5">
          <MaterialIcon name="subtitles" size={20} className="text-accent-400" />
          <h1 className="text-base font-semibold text-white">Sincronizador SRT Híbrido & Editor de Blocos</h1>
          {cues.length > 0 && (
            <span
              className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                countMatches
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-accent-500/15 text-accent-300 border-accent-500/30'
              }`}
            >
              {cues.length} blocos · {mediaFiles.length} mídias · {formatSecToClock(totalSec)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input ref={fileRef} type="file" accept=".srt,.txt" onChange={handleLoadFile} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 border border-surface-700 text-xs text-zinc-200"
          >
            <MaterialIcon name="upload_file" size={15} />
            Importar .SRT
          </button>
          <button
            onClick={handleDownloadEditedSrt}
            disabled={cues.length === 0}
            className="px-2.5 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 disabled:opacity-40 border border-surface-700 text-xs text-zinc-200"
          >
            ↓ SRT Editado
          </button>
          <button
            onClick={handleCopyPromptBlocks}
            disabled={cues.length === 0}
            className="px-2.5 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 disabled:opacity-40 border border-surface-700 text-xs text-zinc-200"
          >
            Copiar Blocos
          </button>
          <button
            onClick={handleExportCapCutDirect}
            disabled={cues.length === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 disabled:opacity-40 border border-accent-500/40 text-xs font-medium text-accent-300"
          >
            <MaterialIcon name="content_cut" size={14} />
            CapCut Direto
          </button>
          <button
            onClick={handleOpenInStudio}
            disabled={cues.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 disabled:opacity-40 text-xs font-medium text-white"
          >
            <MaterialIcon name="movie_edit" size={15} />
            Montar no Studio
          </button>
        </div>
      </header>

      {feedback && (
        <div className="px-6 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-xs text-emerald-300 shrink-0">
          {feedback}
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Painel Esquerdo: Inputs + Retiming + SRT bruto */}
        <div className="lg:col-span-4 border-r border-surface-700/70 p-4 flex flex-col gap-3 overflow-y-auto text-xs">
          <div className="grid grid-cols-3 gap-2">
            <input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Nome do projeto"
              className="col-span-2 bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
            />
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-1.5 text-zinc-200"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
            </select>
          </div>

          {/* Mídias + Áudio 1:1 */}
          <div className="p-3 rounded-xl bg-surface-900 border border-surface-700/70 space-y-2">
            <div className="font-semibold text-zinc-200">Mídias para sincronia 1:1</div>
            <div className="flex gap-2">
              <button
                onClick={handleSelectMedia}
                className="flex-1 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 border border-surface-700 text-zinc-200"
              >
                + Imagens / Vídeos ({mediaFiles.length})
              </button>
              <button
                onClick={handleSelectNarration}
                className="flex-1 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 border border-surface-700 text-zinc-200 truncate px-2"
              >
                {narrationFile ? narrationFile.split(/[\\/]/).pop() : '+ Áudio Narração'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-zinc-400">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={centeredCut}
                  onChange={(e) => setCenteredCut(e.target.checked)}
                  className="accent-accent-500"
                />
                Corte Centralizado
              </label>
              <span>Acel.: &gt;{accelThreshold}s</span>
              <span>Desac.: {decelThreshold}s</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="flex items-center justify-between bg-surface-850 px-2 py-1 rounded border border-surface-700">
                <span className="text-zinc-400">Acelerar (s)</span>
                <input
                  type="number"
                  step="0.5"
                  value={accelThreshold}
                  onChange={(e) => setAccelThreshold(Number(e.target.value))}
                  className="w-12 bg-transparent text-right font-mono text-zinc-100"
                />
              </label>
              <label className="flex items-center justify-between bg-surface-850 px-2 py-1 rounded border border-surface-700">
                <span className="text-zinc-400">Desacelerar (s)</span>
                <input
                  type="number"
                  step="0.5"
                  value={decelThreshold}
                  onChange={(e) => setDecelThreshold(Number(e.target.value))}
                  className="w-12 bg-transparent text-right font-mono text-zinc-100"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-400">SRT bruto</span>
            {originalRaw && (
              <button onClick={() => setCues(parseSrt(originalRaw))} className="text-[11px] text-accent-400 hover:underline">
                Voltar ao original
              </button>
            )}
          </div>
          <textarea
            value={originalRaw}
            onChange={(e) => applyRawSrt(e.target.value)}
            placeholder={'1\n00:00:00,000 --> 00:00:04,500\nCole ou importe seu arquivo .SRT...'}
            className="flex-1 min-h-[160px] w-full bg-surface-900 border border-surface-700 rounded-xl p-3 font-mono text-zinc-200 resize-none"
          />
        </div>

        {/* Painel Direito: Editor Interativo de Blocos SRT + Preview 1:1 */}
        <div className="lg:col-span-8 p-5 overflow-y-auto space-y-2">
          {previewRows.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-2">
              <MaterialIcon name="view_timeline" size={38} className="text-zinc-600" />
              <p className="text-sm text-zinc-300">Editor Interativo de Blocos SRT & Sincronia 1:1</p>
              <p className="text-xs text-zinc-500 max-w-md">
                Importe um <code>.SRT</code> para editar blocos (juntar com 1 clique, mover palavras ↑/↓, ver gap de
                silêncio) e casar 1:1 com suas imagens/vídeos para montar no Studio ou exportar direto para o CapCut.
              </p>
            </div>
          ) : (
            previewRows.map(({ cue, sceneDur, mediaName }, idx) => (
              <div key={`${cue.index}-${cue.startSec}`} className="space-y-1">
                <div className="p-3 rounded-xl bg-surface-900 border border-surface-700/70 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="px-2 py-0.5 rounded bg-accent-500/15 border border-accent-500/30 text-accent-300 font-mono text-xs font-semibold shrink-0">
                      {cue.index}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-400">
                        <span>
                          {formatSecToClock(cue.startSec)} → {formatSecToClock(cue.endSec)}
                        </span>
                        <span className="text-zinc-200">{sceneDur.toFixed(2)}s</span>
                        {mediaName && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 truncate max-w-[200px]">
                            {mediaName}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-100 mt-1 leading-relaxed">{cue.text}</p>
                    </div>
                  </div>

                  {/* Controles rápidos de bloco (igual vídeo #06 e #11) */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setCues((prev) => moveWordBetweenCues(prev, idx, 'up'))}
                      disabled={idx === 0}
                      title="Subir primeira palavra para o bloco anterior"
                      className="p-1 rounded bg-surface-850 hover:bg-surface-800 disabled:opacity-30 border border-surface-700 text-zinc-300"
                    >
                      <MaterialIcon name="arrow_upward" size={14} />
                    </button>
                    <button
                      onClick={() => setCues((prev) => moveWordBetweenCues(prev, idx, 'down'))}
                      disabled={idx === cues.length - 1}
                      title="Descer última palavra para o próximo bloco"
                      className="p-1 rounded bg-surface-850 hover:bg-surface-800 disabled:opacity-30 border border-surface-700 text-zinc-300"
                    >
                      <MaterialIcon name="arrow_downward" size={14} />
                    </button>
                    <button
                      onClick={() => setCues((prev) => mergeAdjacentCues(prev, idx))}
                      disabled={idx === cues.length - 1}
                      title="Juntar com o próximo bloco (1 clique)"
                      className="px-2 py-1 rounded bg-surface-850 hover:bg-surface-800 disabled:opacity-30 border border-surface-700 text-[11px] text-zinc-300"
                    >
                      Juntar
                    </button>
                  </div>
                </div>

                {(cue.gapAfterSec || 0) > 0 && (
                  <div className="text-center text-[10px] font-mono text-zinc-500">
                    +{cue.gapAfterSec?.toFixed(2)}s de silêncio (herdado pela cena)
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
