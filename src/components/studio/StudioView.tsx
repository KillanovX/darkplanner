import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AmbientMood,
  AspectRatio,
  KenBurnsMode,
  StudioClip,
  StudioLook,
  StudioPlanStepId,
  StudioProject,
  StudioProjectConfig,
  StudioProjectSummary,
  StudioSnapshot,
  TextCase,
  TrackKind,
  TransitionKind,
} from '../../types';
import {
  applyEditorialDirection,
  applySmartHighlights,
  closeTimelineGaps,
  DEFAULT_STUDIO_CONFIG,
  duplicateClip,
  fillMusicToDuration,
  LOOK_OPTIONS,
  PLAN_STEPS,
  splitClipAtTime,
} from '../../lib/studioDirection';
import { MaterialIcon } from '../MaterialIcon';

interface StudioViewProps {
  initialProjectId?: string | null;
  onExportStarted: () => void;
}

const TRACKS: { id: TrackKind; label: string; icon: string; chipClass: string }[] = [
  { id: 'video', label: 'Vídeo / Imagem', icon: 'movie', chipClass: 'bg-sky-500/20 border-sky-500/40 text-sky-200' },
  { id: 'text', label: 'Destaques / Texto', icon: 'title', chipClass: 'bg-purple-500/20 border-purple-500/40 text-purple-200' },
  { id: 'narration', label: 'Narração', icon: 'mic', chipClass: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200' },
  { id: 'music', label: 'Música / SFX', icon: 'music_note', chipClass: 'bg-amber-500/20 border-amber-500/40 text-amber-200' },
];

const TEXT_PRESETS: { id: NonNullable<StudioClip['textPreset']>; label: string; fontSize: number; color: string; y: number }[] = [
  { id: 'editorial', label: 'Editorial Limpo', fontSize: 52, color: '#FFFFFF', y: 78 },
  { id: 'impacto', label: 'Impacto Central', fontSize: 68, color: '#FACC15', y: 50 },
  { id: 'citacao', label: 'Citação Serif', fontSize: 46, color: '#E4E4E7', y: 52 },
  { id: 'selo', label: 'Selo Superior', fontSize: 34, color: '#A78BFA', y: 16 },
  { id: 'lower-third', label: 'Lower Third', fontSize: 38, color: '#FFFFFF', y: 84 },
];

const PX_PER_SEC = 28;

export const StudioView: React.FC<StudioViewProps> = ({ initialProjectId, onExportStarted }) => {
  const [projects, setProjects] = useState<StudioProjectSummary[]>([]);
  const [project, setProject] = useState<StudioProject | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<StudioSnapshot[]>([]);
  const [showSnapshots, setShowSnapshots] = useState(false);

  // Undo / Redo + Zoom + Drag/Resize
  const [undoStack, setUndoStack] = useState<StudioClip[][]>([]);
  const [redoStack, setRedoStack] = useState<StudioClip[][]>([]);
  const [pxPerSec, setPxPerSec] = useState<number>(PX_PER_SEC);
  const dragStateRef = useRef<{
    clipId: string;
    mode: 'move' | 'resize';
    startX: number;
    origStart: number;
    origDur: number;
  } | null>(null);

  // Playback state
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Create modal
  const [newName, setNewName] = useState('');
  const [newRatio, setNewRatio] = useState<AspectRatio>('16:9');
  const [showNew, setShowNew] = useState(false);
  const [ambientMood, setAmbientMood] = useState<AmbientMood>('dark-drone');
  const [generatingMusic, setGeneratingMusic] = useState(false);
  const [showStudioConfig, setShowStudioConfig] = useState(false);

  const loadList = async () => {
    const list = await window.darkplanner.listStudioProjects();
    setProjects(list);
  };

  const openProject = async (id: string) => {
    const full = await window.darkplanner.getStudioProject(id);
    setProject(full);
    setSelectedClipId(full.clips[0]?.id || null);
    setPlayhead(0);
    setPlaying(false);
    setSnapshots(await window.darkplanner.listStudioSnapshots(id));
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (initialProjectId) {
      openProject(initialProjectId);
    }
  }, [initialProjectId]);

  const totalDuration = useMemo(() => {
    if (!project) return 10;
    return Math.max(
      10,
      project.clips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0)
    );
  }, [project]);

  // Playback loop
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPlayhead((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setPlaying(false);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, totalDuration]);

  // Sync active narration audio during playback
  const activeNarration = useMemo(() => {
    if (!project) return null;
    return (
      project.clips.find(
        (c) =>
          c.track === 'narration' &&
          c.sourcePath &&
          playhead >= c.startSec &&
          playhead < c.startSec + c.durationSec
      ) || null
    );
  }, [project, playhead]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!playing || !activeNarration?.sourcePath) {
      el.pause();
      return;
    }
    const targetUrl = window.darkplanner.mediaToUrl(activeNarration.sourcePath);
    if (el.src !== targetUrl) {
      el.src = targetUrl;
    }
    const desiredTime = Math.max(0, playhead - activeNarration.startSec + (activeNarration.trimStartSec || 0));
    if (Math.abs(el.currentTime - desiredTime) > 0.35) {
      el.currentTime = desiredTime;
    }
    el.volume = Math.min(1, activeNarration.volume ?? 1);
    el.play().catch(() => {});
  }, [playing, activeNarration, playhead]);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const commitProject = async (next: StudioProject, pushHistory = true) => {
    if (pushHistory && project) {
      setUndoStack((s) => [...s.slice(-29), project.clips]);
      setRedoStack([]);
    }
    setProject(next);
    const saved = await window.darkplanner.saveStudioProject(next);
    setProject(saved);
    loadList();
  };

  const handleUndo = async () => {
    if (!project || undoStack.length === 0) return;
    const prevClips = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-29), project.clips]);
    await commitProject({ ...project, clips: prevClips }, false);
  };

  const handleRedo = async () => {
    if (!project || redoStack.length === 0) return;
    const nextClips = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-29), project.clips]);
    await commitProject({ ...project, clips: nextClips }, false);
  };

  const projectConfig: StudioProjectConfig = useMemo(
    () => ({
      ...DEFAULT_STUDIO_CONFIG,
      ...(project?.config || {}),
      planSteps: { ...DEFAULT_STUDIO_CONFIG.planSteps, ...(project?.config?.planSteps || {}) },
    }),
    [project?.config]
  );

  const updateProjectConfig = async (patch: Partial<StudioProjectConfig>) => {
    if (!project) return;
    await commitProject(
      {
        ...project,
        config: {
          ...projectConfig,
          ...patch,
          planSteps: { ...projectConfig.planSteps, ...(patch.planSteps || {}) },
        },
      },
      false
    );
  };

  const toggleTrackMute = async (track: TrackKind) => {
    const set = new Set(projectConfig.mutedTracks);
    if (set.has(track)) set.delete(track);
    else set.add(track);
    await updateProjectConfig({ mutedTracks: Array.from(set) });
  };

  const togglePlanStep = async (stepId: StudioPlanStepId) => {
    await updateProjectConfig({
      planSteps: { ...projectConfig.planSteps, [stepId]: !projectConfig.planSteps[stepId] },
    });
  };

  const handleApplyDirection = async () => {
    if (!project) return;
    const nextClips = applyEditorialDirection(project.clips, projectConfig.intensity);
    await commitProject({
      ...project,
      clips: nextClips,
      config: { ...projectConfig, planSteps: { ...projectConfig.planSteps, direcao: true } },
    });
    flash(`Direção Editorial aplicada (intensidade ${projectConfig.intensity}).`);
  };

  const handleSmartHighlights = async () => {
    if (!project) return;
    const nextClips = applySmartHighlights(project.clips);
    await commitProject({
      ...project,
      clips: nextClips,
      config: { ...projectConfig, planSteps: { ...projectConfig.planSteps, destaques: true } },
    });
    flash('Destaques tipográficos sorteados automaticamente.');
  };

  const handleSplitSelected = async () => {
    if (!project || !selectedClipId) return;
    const nextClips = splitClipAtTime(project.clips, selectedClipId, playhead);
    if (nextClips.length === project.clips.length) {
      flash('Posicione a agulha dentro do clipe selecionado para dividir.');
      return;
    }
    await commitProject({ ...project, clips: nextClips });
    flash('Clipe dividido na agulha.');
  };

  const handleDuplicateSelected = async () => {
    if (!project || !selectedClipId) return;
    const nextClips = duplicateClip(project.clips, selectedClipId);
    await commitProject({ ...project, clips: nextClips });
    flash('Clipe duplicado.');
  };

  const handleCloseGaps = async () => {
    if (!project) return;
    const nextClips = closeTimelineGaps(project.clips, 'video');
    await commitProject({ ...project, clips: nextClips });
    flash('Lacunas fechadas na faixa de vídeo.');
  };

  const handleFillMusic = async () => {
    if (!project) return;
    const nextClips = fillMusicToDuration(project.clips, totalDuration);
    await commitProject({ ...project, clips: nextClips });
    flash(`Música preenchida até ${totalDuration.toFixed(1)}s.`);
  };

  const activeLookFilter =
    LOOK_OPTIONS.find((l) => l.id === projectConfig.look)?.cssFilter || 'none';

  // Atalhos Ctrl+Z / Ctrl+Y / Ctrl+D / S (split)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!project) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedClipId) {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 's' && selectedClipId) {
        e.preventDefault();
        handleSplitSelected();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        setPxPerSec((p) => Math.min(64, p + 6));
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        setPxPerSec((p) => Math.max(12, p - 6));
      } else if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        setPxPerSec(PX_PER_SEC);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, undoStack, redoStack, selectedClipId, playhead]);

  // Drag-to-move e drag-to-resize na timeline
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragStateRef.current;
      if (!drag || !project) return;
      const deltaSec = (e.clientX - drag.startX) / pxPerSec;
      setProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          clips: prev.clips.map((c) => {
            if (c.id !== drag.clipId) return c;
            if (drag.mode === 'move') {
              return { ...c, startSec: Math.max(0, Number((drag.origStart + deltaSec).toFixed(2))) };
            }
            return { ...c, durationSec: Math.max(0.3, Number((drag.origDur + deltaSec).toFixed(2))) };
          }),
        };
      });
    };
    const onUp = () => {
      const drag = dragStateRef.current;
      if (!drag || !project) return;
      dragStateRef.current = null;
      window.darkplanner.saveStudioProject(project).then(() => loadList());
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [project, pxPerSec]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await window.darkplanner.createStudioProject({ name: newName.trim(), aspectRatio: newRatio });
    setNewName('');
    setShowNew(false);
    await loadList();
    await openProject(created.id);
  };

  const handleImportMedia = async (track: TrackKind) => {
    if (!project) return;
    const filters =
      track === 'video'
        ? [{ name: 'Imagens e Vídeos', extensions: ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'mov', 'mkv', 'webm'] }]
        : [{ name: 'Áudio', extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg'] }];

    const files = await window.darkplanner.selectFiles(filters);
    if (files.length === 0) return;

    const existingOnTrack = project.clips.filter((c) => c.track === track);
    let cursor = existingOnTrack.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);

    const added: StudioClip[] = [];
    for (const filePath of files) {
      const probe = await window.darkplanner.probeMedia(filePath);
      const fileName = filePath.split(/[\\/]/).pop() || 'Mídia';
      const clip: StudioClip = {
        id: crypto.randomUUID(),
        track,
        name: fileName,
        startSec: Number(cursor.toFixed(2)),
        durationSec: probe.durationSec,
        sourcePath: filePath,
        mediaKind: probe.mediaKind,
        volume: track === 'music' ? 0.25 : 1,
        kenBurns: probe.mediaKind === 'image' ? 'zoom-in' : 'none',
        transitionIn: 'fade',
        transitionDurationSec: 0.4,
      };
      added.push(clip);
      cursor += probe.durationSec;
    }

    const updated = { ...project, clips: [...project.clips, ...added] };
    await commitProject(updated);
    setSelectedClipId(added[0].id);
    flash(`${added.length} mídia(s) adicionada(s) em ${track}.`);
  };

  const handleGenerateAmbientMusic = async () => {
    if (!project) return;
    setGeneratingMusic(true);
    try {
      const dur = Math.max(15, Math.min(180, Math.ceil(totalDuration)));
      const res = await window.darkplanner.generateAmbientMusic({
        title: `${project.name}_${ambientMood}`,
        mood: ambientMood,
        durationSec: dur,
      });
      const clip: StudioClip = {
        id: crypto.randomUUID(),
        track: 'music',
        name: `Ambiente (${ambientMood})`,
        startSec: 0,
        durationSec: res.durationSec,
        sourcePath: res.audioPath,
        mediaKind: 'audio',
        volume: 0.28,
      };
      await commitProject({ ...project, clips: [...project.clips, clip] });
      setSelectedClipId(clip.id);
      flash(`Trilha ambiente "${ambientMood}" (${res.durationSec}s) adicionada!`);
    } catch (err) {
      flash(err instanceof Error ? err.message : String(err));
    } finally {
      setGeneratingMusic(false);
    }
  };

  const handleAddTextClip = async (presetId: NonNullable<StudioClip['textPreset']> = 'editorial') => {
    if (!project) return;
    const preset = TEXT_PRESETS.find((p) => p.id === presetId) || TEXT_PRESETS[0];
    const clip: StudioClip = {
      id: crypto.randomUUID(),
      track: 'text',
      name: preset.label,
      startSec: Number(playhead.toFixed(2)),
      durationSec: 4,
      mediaKind: 'text',
      text: 'DESTAQUE PRINCIPAL',
      textPreset: preset.id,
      fontSize: preset.fontSize,
      textColor: preset.color,
      positionY: preset.y,
    };
    const updated = { ...project, clips: [...project.clips, clip] };
    await commitProject(updated);
    setSelectedClipId(clip.id);
  };

  const handleFitImagesToNarration = async () => {
    if (!project) return;
    const narrationTotal = project.clips
      .filter((c) => c.track === 'narration')
      .reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
    const visualClips = project.clips
      .filter((c) => c.track === 'video')
      .sort((a, b) => a.startSec - b.startSec);

    if (narrationTotal <= 0 || visualClips.length === 0) {
      flash('Importe uma narração e ao menos 1 imagem/vídeo para sincronizar.');
      return;
    }

    const eachDur = Number((narrationTotal / visualClips.length).toFixed(2));
    const reindexed = new Map<string, { startSec: number; durationSec: number }>();
    visualClips.forEach((c, idx) => {
      reindexed.set(c.id, { startSec: Number((idx * eachDur).toFixed(2)), durationSec: eachDur });
    });

    const nextClips = project.clips.map((c) => (reindexed.has(c.id) ? { ...c, ...reindexed.get(c.id)! } : c));
    await commitProject({ ...project, clips: nextClips });
    flash(`Sincronizado: ${visualClips.length} cenas ajustadas para ${narrationTotal.toFixed(1)}s.`);
  };

  const selectedClip = project?.clips.find((c) => c.id === selectedClipId) || null;

  const updateSelectedClip = async (patch: Partial<StudioClip>) => {
    if (!project || !selectedClip) return;
    const nextClips = project.clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c));
    await commitProject({ ...project, clips: nextClips });
  };

  const deleteSelectedClip = async () => {
    if (!project || !selectedClip) return;
    const nextClips = project.clips.filter((c) => c.id !== selectedClip.id);
    setSelectedClipId(null);
    await commitProject({ ...project, clips: nextClips });
  };

  const handleSnapshot = async () => {
    if (!project) return;
    const list = await window.darkplanner.createStudioSnapshot(project.id, `Ponto ${snapshots.length + 1}`);
    setSnapshots(list);
    flash('Snapshot salvo.');
  };

  const handleExportMp4 = async () => {
    if (!project) return;
    await window.darkplanner.exportMp4(project.id);
    onExportStarted();
  };

  const handleExportCapCut = async () => {
    if (!project) return;
    await window.darkplanner.exportCapCut(project.id);
    onExportStarted();
  };

  // Active visual & text clips at current playhead
  const activeVideoClip = useMemo(() => {
    if (!project) return null;
    return (
      project.clips.find(
        (c) => c.track === 'video' && playhead >= c.startSec && playhead < c.startSec + c.durationSec
      ) || null
    );
  }, [project, playhead]);

  const activeTextClips = useMemo(() => {
    if (!project) return [];
    return project.clips.filter(
      (c) => c.track === 'text' && playhead >= c.startSec && playhead < c.startSec + c.durationSec
    );
  }, [project, playhead]);

  // Ken Burns CSS scale for preview
  const kenBurnsStyle = useMemo<React.CSSProperties>(() => {
    if (!activeVideoClip || activeVideoClip.kenBurns === 'none') return {};
    const progress = Math.min(1, Math.max(0, (playhead - activeVideoClip.startSec) / Math.max(activeVideoClip.durationSec, 0.1)));
    if (activeVideoClip.kenBurns === 'zoom-in') {
      return { transform: `scale(${(1 + progress * 0.12).toFixed(3)})` };
    }
    if (activeVideoClip.kenBurns === 'zoom-out') {
      return { transform: `scale(${(1.12 - progress * 0.12).toFixed(3)})` };
    }
    if (activeVideoClip.kenBurns === 'pan-left') {
      return { transform: `scale(1.1) translateX(${(2 - progress * 4).toFixed(2)}%)` };
    }
    if (activeVideoClip.kenBurns === 'pan-right') {
      return { transform: `scale(1.1) translateX(${(-2 + progress * 4).toFixed(2)}%)` };
    }
    return {};
  }, [activeVideoClip, playhead]);

  // ─── Grade de Projetos (quando nenhum projeto está aberto) ─────────────────
  if (!project) {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between">
          <h1 className="text-base font-semibold text-white">Studio — Projetos</h1>
          <button
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
          >
            <MaterialIcon name="add" size={16} />
            Novo Projeto
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          {projects.length === 0 ? (
            <div className="p-12 rounded-xl border border-dashed border-surface-700 text-center space-y-2">
              <MaterialIcon name="movie_edit" size={36} className="text-zinc-600" />
              <p className="text-sm text-zinc-300">Nenhum projeto no Studio ainda</p>
              <p className="text-xs text-zinc-500">Crie um projeto novo ou abra direto de um vídeo na aba Canais.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-xl bg-surface-900 border border-surface-700/70 hover:border-accent-500/40 transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white truncate">{p.name}</span>
                      <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-surface-800 text-zinc-300">
                        {p.aspectRatio}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs text-zinc-400 font-mono">
                      {p.durationSec.toFixed(1)}s · {p.clipCount} clipes · {p.fps}fps
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => openProject(p.id)}
                      className="px-3 py-1.5 rounded-md bg-accent-500/15 hover:bg-accent-500/25 border border-accent-500/30 text-xs font-medium text-accent-300"
                    >
                      Abrir Editor
                    </button>
                    <button
                      onClick={async () => {
                        await window.darkplanner.deleteStudioProject(p.id);
                        loadList();
                      }}
                      className="p-1.5 text-zinc-500 hover:text-rose-400"
                    >
                      <MaterialIcon name="delete_outline" size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {showNew && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
            <form
              onSubmit={handleCreateProject}
              className="w-full max-w-sm bg-surface-900 border border-surface-700 rounded-xl p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-white">Novo Projeto Studio</h3>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Título do vídeo..."
                className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-xs text-zinc-100"
              />
              <select
                value={newRatio}
                onChange={(e) => setNewRatio(e.target.value as AspectRatio)}
                className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-xs text-zinc-100"
              >
                <option value="16:9">16:9 (1920x1080)</option>
                <option value="9:16">9:16 (1080x1920 Shorts)</option>
                <option value="1:1">1:1 (1080x1080 Quadrado)</option>
              </select>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNew(false)} className="px-3 py-1.5 text-xs text-zinc-400">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-md bg-accent-500 text-xs font-medium text-white">
                  Criar
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // ─── Editor Completo ───────────────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <audio ref={audioRef} className="hidden" />

      {/* Topbar do Studio */}
      <header className="h-14 px-4 border-b border-surface-700/70 flex items-center justify-between gap-3 shrink-0 bg-surface-900/60">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => {
              setPlaying(false);
              setProject(null);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-xs text-zinc-300"
          >
            <MaterialIcon name="arrow_back" size={16} />
            Projetos
          </button>
          <span className="text-sm font-semibold text-white truncate">{project.name}</span>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-surface-800 text-zinc-400">
            {project.aspectRatio} · {project.fps}fps
          </span>
          {statusMsg && <span className="text-xs text-emerald-400 truncate">{statusMsg}</span>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Desfazer (Ctrl+Z)"
            className="p-1.5 rounded-md bg-surface-800 hover:bg-surface-700 disabled:opacity-35 border border-surface-700 text-zinc-200"
          >
            <MaterialIcon name="undo" size={16} />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Refazer (Ctrl+Y)"
            className="p-1.5 rounded-md bg-surface-800 hover:bg-surface-700 disabled:opacity-35 border border-surface-700 text-zinc-200"
          >
            <MaterialIcon name="redo" size={16} />
          </button>
          <button
            onClick={handleFitImagesToNarration}
            title="Distribui todas as imagens/clipes igualmente para cobrir a duração da narração"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 border border-surface-700 text-xs text-zinc-200"
          >
            <MaterialIcon name="auto_fix_high" size={15} />
            Sincronizar Cenas
          </button>
          <button
            onClick={handleSnapshot}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 border border-surface-700 text-xs text-zinc-200"
          >
            <MaterialIcon name="bookmark_add" size={15} />
            Snapshot
          </button>
          <button
            onClick={() => setShowSnapshots((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 border border-surface-700 text-xs text-zinc-300"
          >
            <MaterialIcon name="history" size={15} />
            {snapshots.length}
          </button>
          <button
            onClick={handleExportCapCut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 border border-accent-500/40 text-xs font-medium text-accent-300"
          >
            <MaterialIcon name="content_cut" size={15} />
            CapCut Draft
          </button>
          <button
            onClick={handleExportMp4}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
          >
            <MaterialIcon name="movie" size={15} />
            Exportar MP4
          </button>
        </div>
      </header>

      {/* Barra de Plano de 6 Passos + Look + Direção Editorial */}
      <div className="px-4 py-2 bg-surface-900/90 border-b border-surface-700/60 flex flex-wrap items-center justify-between gap-3 text-[11px] shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-zinc-500 font-medium mr-1">Plano:</span>
          {PLAN_STEPS.map((step, idx) => {
            const done = projectConfig.planSteps[step.id];
            return (
              <button
                key={step.id}
                onClick={() => togglePlanStep(step.id)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border transition-colors ${
                  done
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-surface-850 border-surface-700/70 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span className="font-mono text-[10px]">{idx + 1}.</span>
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={projectConfig.look}
            onChange={(e) => updateProjectConfig({ look: e.target.value as StudioLook })}
            title="Look cinematográfico (Color Grading)"
            className="bg-surface-850 border border-surface-700 rounded px-2 py-1 text-zinc-200"
          >
            {LOOK_OPTIONS.map((l) => (
              <option key={l.id} value={l.id}>
                Look: {l.label}
              </option>
            ))}
          </select>

          <select
            value={projectConfig.intensity}
            onChange={(e) => updateProjectConfig({ intensity: Number(e.target.value) })}
            title="Intensidade da Direção Editorial"
            className="bg-surface-850 border border-surface-700 rounded px-2 py-1 text-zinc-200"
          >
            <option value={20}>Ritmo: Calmo (20)</option>
            <option value={50}>Ritmo: Equilibrado (50)</option>
            <option value={75}>Ritmo: Dinâmico (75)</option>
            <option value={95}>Ritmo: Intenso (95)</option>
          </select>

          <button
            onClick={handleApplyDirection}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent-500/15 hover:bg-accent-500/25 border border-accent-500/35 text-accent-300 font-medium"
          >
            <MaterialIcon name="auto_awesome" size={14} />
            Aplicar Direção
          </button>

          <button
            onClick={handleSmartHighlights}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 text-purple-300 font-medium"
          >
            <MaterialIcon name="format_quote" size={14} />
            Sortear Destaques
          </button>

          <button
            onClick={() => setShowStudioConfig((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border ${
              showStudioConfig
                ? 'bg-accent-500/20 border-accent-500/40 text-accent-200'
                : 'bg-surface-850 border-surface-700 text-zinc-300 hover:text-white'
            }`}
          >
            <MaterialIcon name="palette" size={14} />
            Marca / Export
          </button>
        </div>
      </div>

      {/* Painel expansível: Paleta Global, Karaokê, Marca d'água e Perfil de Export */}
      {showStudioConfig && (
        <div className="px-4 py-3 bg-surface-950/90 border-b border-surface-700/70 grid grid-cols-2 lg:grid-cols-6 gap-3 text-xs shrink-0">
          <label className="space-y-1">
            <span className="text-zinc-400">Cor Global (Karaokê)</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={projectConfig.accentColor || '#0EA5E9'}
                onChange={(e) => updateProjectConfig({ accentColor: e.target.value })}
                className="w-8 h-7 rounded bg-transparent border border-surface-700 cursor-pointer"
              />
              <span className="font-mono text-[11px] text-zinc-300">{projectConfig.accentColor || '#0EA5E9'}</span>
            </div>
          </label>
          <label className="space-y-1 flex flex-col justify-center">
            <span className="text-zinc-400">Legenda Karaokê</span>
            <label className="inline-flex items-center gap-1.5 text-zinc-200 cursor-pointer mt-1">
              <input
                type="checkbox"
                checked={projectConfig.karaokeCaptions !== false}
                onChange={(e) => updateProjectConfig({ karaokeCaptions: e.target.checked })}
                className="accent-accent-500"
              />
              Destacar palavra ativa
            </label>
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Marca d'água (Texto)</span>
            <input
              value={projectConfig.watermarkText || ''}
              onChange={(e) => updateProjectConfig({ watermarkText: e.target.value })}
              placeholder="@MeuCanal"
              className="w-full bg-surface-900 border border-surface-700 rounded px-2 py-1 text-zinc-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Opacidade Marca ({Math.round((projectConfig.watermarkOpacity ?? 0.55) * 100)}%)</span>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={projectConfig.watermarkOpacity ?? 0.55}
              onChange={(e) => updateProjectConfig({ watermarkOpacity: Number(e.target.value) })}
              className="w-full accent-accent-500 mt-1"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Resolução Export</span>
            <select
              value={projectConfig.exportResolution || '1080p'}
              onChange={(e) => updateProjectConfig({ exportResolution: e.target.value as '720p' | '1080p' })}
              className="w-full bg-surface-900 border border-surface-700 rounded px-2 py-1 text-zinc-200"
            >
              <option value="720p">720p (Rápido)</option>
              <option value="1080p">1080p (Full HD)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Uso da Máquina</span>
            <select
              value={projectConfig.exportCpuProfile || 'equilibrado'}
              onChange={(e) =>
                updateProjectConfig({ exportCpuProfile: e.target.value as 'leve' | 'equilibrado' | 'maximo' })
              }
              className="w-full bg-surface-900 border border-surface-700 rounded px-2 py-1 text-zinc-200"
            >
              <option value="leve">Leve (2 threads)</option>
              <option value="equilibrado">Equilibrado (4 threads)</option>
              <option value="maximo">Máximo / Turbo</option>
            </select>
          </label>
        </div>
      )}

      {/* Snapshots bar */}
      {showSnapshots && (
        <div className="px-4 py-2 bg-surface-900 border-b border-surface-700 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="text-zinc-400 shrink-0">Snapshots:</span>
          {snapshots.length === 0 ? (
            <span className="text-zinc-500">Nenhum ponto salvo.</span>
          ) : (
            snapshots.map((s) => (
              <button
                key={s.id}
                onClick={async () => {
                  const restored = await window.darkplanner.restoreStudioSnapshot(project.id, s.id);
                  setProject(restored);
                  flash(`Restaurado: ${s.label}`);
                }}
                className="px-2.5 py-1 rounded bg-surface-800 hover:bg-surface-700 border border-surface-700 text-zinc-200 shrink-0"
              >
                {s.label} ({s.clipCount} clipes)
              </button>
            ))
          )}
        </div>
      )}

      {/* Área Superior: Preview + Inspector */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Preview Stage */}
        <div className="flex-1 bg-surface-950 flex flex-col items-center justify-center p-4 overflow-hidden">
          <div
            className={`relative bg-black rounded-lg overflow-hidden border border-surface-700 shadow-2xl flex items-center justify-center ${
              project.aspectRatio === '16:9'
                ? 'w-full max-w-[680px] aspect-video'
                : project.aspectRatio === '1:1'
                ? 'h-full max-h-[380px] aspect-square'
                : 'h-full max-h-[380px] aspect-[9/16]'
            }`}
          >
            {activeVideoClip?.sourcePath && !projectConfig.mutedTracks.includes('video') ? (
              activeVideoClip.mediaKind === 'video' ? (
                <video
                  src={window.darkplanner.mediaToUrl(activeVideoClip.sourcePath)}
                  style={{ filter: activeLookFilter }}
                  className="w-full h-full object-cover"
                  muted
                />
              ) : (
                <img
                  src={window.darkplanner.mediaToUrl(activeVideoClip.sourcePath)}
                  alt={activeVideoClip.name}
                  style={{ ...kenBurnsStyle, filter: activeLookFilter }}
                  className="w-full h-full object-cover transition-transform duration-75"
                />
              )
            ) : (
              <div className="text-xs text-zinc-600 flex flex-col items-center gap-1.5">
                <MaterialIcon name="videocam_off" size={28} />
                <span>Sem mídia neste instante</span>
              </div>
            )}

            {/* Marca d'água ao vivo no Preview */}
            {(projectConfig.watermarkText || '').trim() && (
              <div
                style={{ opacity: projectConfig.watermarkOpacity ?? 0.55 }}
                className="absolute top-3 right-4 text-xs font-semibold text-white tracking-wide pointer-events-none select-none drop-shadow"
              >
                {projectConfig.watermarkText}
              </div>
            )}

            {/* Overlays de Texto / Destaques (com Karaokê na palavra ativa) */}
            {!projectConfig.mutedTracks.includes('text') &&
              activeTextClips.map((t) => {
                const raw = t.text || '';
                const formatted =
                  t.textCase === 'upper'
                    ? raw.toUpperCase()
                    : t.textCase === 'lower'
                    ? raw.toLowerCase()
                    : t.textCase === 'title'
                    ? raw.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
                    : raw;
                const words = formatted.split(/\s+/).filter(Boolean);
                const progress = Math.min(0.99, Math.max(0, (playhead - t.startSec) / Math.max(t.durationSec, 0.1)));
                const activeWordIdx = Math.floor(progress * words.length);
                const karaokeOn = projectConfig.karaokeCaptions !== false;
                const accentHex = projectConfig.accentColor || '#0EA5E9';
                return (
                  <div
                    key={t.id}
                    style={{ top: `${t.positionY ?? 78}%`, color: t.textColor || '#FFFFFF' }}
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-1.5 rounded bg-black/65 backdrop-blur-sm text-center max-w-[85%] font-bold tracking-tight"
                  >
                    <span style={{ fontSize: `${Math.max(12, Math.round((t.fontSize || 52) * 0.42))}px` }}>
                      {karaokeOn && words.length > 1
                        ? words.map((w, idx) => (
                            <span
                              key={idx}
                              style={
                                idx === activeWordIdx
                                  ? { backgroundColor: accentHex, color: '#05070B', borderRadius: 4, padding: '0 4px' }
                                  : undefined
                              }
                              className="mx-0.5 inline-block"
                            >
                              {w}
                            </span>
                          ))
                        : formatted}
                    </span>
                  </div>
                );
              })}
          </div>

          {/* Controles de Reprodução */}
          <div className="mt-3 flex items-center gap-3">
            <button
              onClick={() => setPlayhead(0)}
              className="p-1.5 rounded bg-surface-850 hover:bg-surface-800 text-zinc-300"
            >
              <MaterialIcon name="skip_previous" size={18} />
            </button>
            <button
              onClick={() => setPlaying((p) => !p)}
              className="w-9 h-9 rounded-full bg-accent-500 hover:bg-accent-600 text-white flex items-center justify-center"
            >
              <MaterialIcon name={playing ? 'pause' : 'play_arrow'} size={20} />
            </button>
            <span className="font-mono text-xs text-zinc-300 w-28 text-center">
              {playhead.toFixed(1)}s / {totalDuration.toFixed(1)}s
            </span>
          </div>
        </div>

        {/* Inspector Lateral */}
        <aside className="w-72 border-l border-surface-700/70 bg-surface-900 p-4 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Inspector</h3>
            {selectedClip && (
              <button onClick={deleteSelectedClip} className="text-xs text-rose-400 hover:underline">
                Remover
              </button>
            )}
          </div>

          {!selectedClip ? (
            <p className="text-xs text-zinc-500">Selecione um clipe na timeline para editar propriedades.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="font-medium text-white truncate">{selectedClip.name}</div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-zinc-400">Início (s)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={selectedClip.startSec}
                    onChange={(e) => updateSelectedClip({ startSec: Math.max(0, Number(e.target.value)) })}
                    className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 font-mono text-zinc-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-400">Duração (s)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.2"
                    value={selectedClip.durationSec}
                    onChange={(e) => updateSelectedClip({ durationSec: Math.max(0.2, Number(e.target.value)) })}
                    className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 font-mono text-zinc-100"
                  />
                </label>
              </div>

              {selectedClip.track === 'video' && (
                <>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Movimento (Ken Burns)</span>
                    <select
                      value={selectedClip.kenBurns || 'none'}
                      onChange={(e) => updateSelectedClip({ kenBurns: e.target.value as KenBurnsMode })}
                      className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                    >
                      <option value="none">Estático</option>
                      <option value="zoom-in">Zoom In suave</option>
                      <option value="zoom-out">Zoom Out suave</option>
                      <option value="pan-left">Pan Esquerda</option>
                      <option value="pan-right">Pan Direita</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-zinc-400">Transição de entrada</span>
                    <select
                      value={selectedClip.transitionIn || 'none'}
                      onChange={(e) => updateSelectedClip({ transitionIn: e.target.value as TransitionKind })}
                      className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                    >
                      <option value="none">Corte seco</option>
                      <option value="fade">Fade</option>
                      <option value="dissolve">Dissolve</option>
                      <option value="wipe">Wipe</option>
                    </select>
                  </label>
                </>
              )}

              {(selectedClip.track === 'narration' || selectedClip.track === 'music') && (
                <label className="block space-y-1">
                  <span className="text-zinc-400">Volume ({Math.round((selectedClip.volume ?? 1) * 100)}%)</span>
                  <input
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.05"
                    value={selectedClip.volume ?? 1}
                    onChange={(e) => updateSelectedClip({ volume: Number(e.target.value) })}
                    className="w-full accent-accent-500"
                  />
                </label>
              )}

              {selectedClip.track === 'text' && (
                <>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Texto</span>
                    <textarea
                      rows={3}
                      value={selectedClip.text || ''}
                      onChange={(e) => updateSelectedClip({ text: e.target.value })}
                      className="w-full bg-surface-850 border border-surface-700 rounded p-2 text-zinc-100"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Preset</span>
                    <select
                      value={selectedClip.textPreset || 'editorial'}
                      onChange={(e) => {
                        const preset = TEXT_PRESETS.find((p) => p.id === e.target.value);
                        if (preset) {
                          updateSelectedClip({
                            textPreset: preset.id,
                            fontSize: preset.fontSize,
                            textColor: preset.color,
                            positionY: preset.y,
                          });
                        }
                      }}
                      className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                    >
                      {TEXT_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Caixa de texto</span>
                    <select
                      value={selectedClip.textCase || 'normal'}
                      onChange={(e) => updateSelectedClip({ textCase: e.target.value as TextCase })}
                      className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                    >
                      <option value="normal">Normal</option>
                      <option value="upper">MAIÚSCULAS</option>
                      <option value="lower">minúsculas</option>
                      <option value="title">Title Case</option>
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-zinc-400">Tamanho</span>
                      <input
                        type="number"
                        value={selectedClip.fontSize || 52}
                        onChange={(e) => updateSelectedClip({ fontSize: Number(e.target.value) })}
                        className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 font-mono text-zinc-100"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-zinc-400">Posição Y (%)</span>
                      <input
                        type="number"
                        min="5"
                        max="95"
                        value={selectedClip.positionY ?? 78}
                        onChange={(e) => updateSelectedClip({ positionY: Number(e.target.value) })}
                        className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 font-mono text-zinc-100"
                      />
                    </label>
                  </div>
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Timeline Multi-Faixas */}
      <div className="h-60 border-t border-surface-700/80 bg-surface-900 flex flex-col shrink-0">
        <div className="h-9 px-4 border-b border-surface-700/60 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleImportMedia('video')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-zinc-200"
            >
              <MaterialIcon name="add_photo_alternate" size={15} />
              + Imagens / Vídeos
            </button>
            <button
              onClick={() => handleImportMedia('narration')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-zinc-200"
            >
              <MaterialIcon name="mic" size={15} />
              + Narração
            </button>
            <button
              onClick={() => handleImportMedia('music')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-zinc-200"
            >
              <MaterialIcon name="music_note" size={15} />
              + Música
            </button>
            <select
              value={ambientMood}
              onChange={(e) => setAmbientMood(e.target.value as AmbientMood)}
              className="bg-surface-850 border border-surface-700 rounded px-1.5 py-1 text-[11px] text-zinc-300"
            >
              <option value="dark-drone">Dark Drone</option>
              <option value="suspense">Suspense</option>
              <option value="doc-calmo">Doc Calmo</option>
              <option value="misterio">Mistério</option>
            </select>
            <button
              onClick={handleGenerateAmbientMusic}
              disabled={generatingMusic}
              title="Sintetiza uma trilha ambiente .WAV 100% gratuita e offline"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300"
            >
              <MaterialIcon name="graphic_eq" size={14} />
              {generatingMusic ? 'Gerando...' : 'Gerar WAV'}
            </button>
            <button
              onClick={() => handleAddTextClip('editorial')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-zinc-200"
            >
              <MaterialIcon name="title" size={15} />
              + Destaque
            </button>
            <div className="w-px h-4 bg-surface-700 mx-1" />
            <button
              onClick={handleSplitSelected}
              disabled={!selectedClipId}
              title="Dividir clipe selecionado na agulha (tecla S)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 disabled:opacity-35 text-zinc-200"
            >
              <MaterialIcon name="content_cut" size={14} />
              Dividir
            </button>
            <button
              onClick={handleDuplicateSelected}
              disabled={!selectedClipId}
              title="Duplicar clipe selecionado (Ctrl+D)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 disabled:opacity-35 text-zinc-200"
            >
              <MaterialIcon name="content_copy" size={14} />
              Duplicar
            </button>
            <button
              onClick={handleCloseGaps}
              title="Fecha todas as lacunas/buracos na faixa de vídeo"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-zinc-200"
            >
              <MaterialIcon name="compress" size={14} />
              Unir lacunas
            </button>
            <button
              onClick={handleFillMusic}
              title="Repete a música de fundo até o fim do vídeo"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-zinc-200"
            >
              <MaterialIcon name="repeat" size={14} />
              Preencher música
            </button>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-zinc-400">
            <MaterialIcon name="zoom_in" size={15} />
            <input
              type="range"
              min="12"
              max="64"
              value={pxPerSec}
              onChange={(e) => setPxPerSec(Number(e.target.value))}
              className="w-24 accent-accent-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-auto relative">
          <div style={{ minWidth: `${Math.max(800, totalDuration * pxPerSec + 200)}px` }} className="relative">
            {/* Régua de tempo */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left - 160;
                if (x >= 0) setPlayhead(Number((x / pxPerSec).toFixed(2)));
              }}
              className="h-6 border-b border-surface-700/60 flex items-center pl-40 cursor-pointer bg-surface-950/60 select-none"
            >
              {Array.from({ length: Math.ceil(totalDuration / 5) + 1 }).map((_, idx) => (
                <div
                  key={idx}
                  style={{ width: `${5 * pxPerSec}px` }}
                  className="text-[10px] font-mono text-zinc-500 border-l border-surface-700/60 pl-1 shrink-0"
                >
                  {idx * 5}s
                </div>
              ))}
            </div>

            {/* Agulha (Playhead) */}
            <div
              style={{ left: `${160 + playhead * pxPerSec}px` }}
              className="absolute top-0 bottom-0 w-px bg-accent-400 z-20 pointer-events-none"
            />

            {/* Faixas */}
            {TRACKS.map((track) => {
              const trackClips = project.clips.filter((c) => c.track === track.id);
              return (
                <div key={track.id} className="h-11 border-b border-surface-700/40 flex items-center relative">
                  <div className="w-40 shrink-0 px-2.5 h-full border-r border-surface-700/60 bg-surface-900 flex items-center justify-between gap-1 text-xs text-zinc-400 sticky left-0 z-10">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <MaterialIcon name={track.icon} size={14} />
                      <span className="truncate">{track.label}</span>
                    </span>
                    <button
                      onClick={() => toggleTrackMute(track.id)}
                      title={projectConfig.mutedTracks.includes(track.id) ? 'Reativar faixa' : 'Mutar faixa'}
                      className={`p-0.5 rounded ${
                        projectConfig.mutedTracks.includes(track.id)
                          ? 'text-rose-400 bg-rose-500/15'
                          : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      <MaterialIcon
                        name={projectConfig.mutedTracks.includes(track.id) ? 'volume_off' : 'volume_up'}
                        size={14}
                      />
                    </button>
                  </div>
                  <div className="relative flex-1 h-full">
                    {trackClips.map((clip) => {
                      const isSelected = clip.id === selectedClipId;
                      return (
                        <div
                          key={clip.id}
                          onMouseDown={(e) => {
                            setSelectedClipId(clip.id);
                            setUndoStack((s) => [...s.slice(-29), project.clips]);
                            setRedoStack([]);
                            dragStateRef.current = {
                              clipId: clip.id,
                              mode: 'move',
                              startX: e.clientX,
                              origStart: clip.startSec,
                              origDur: clip.durationSec,
                            };
                          }}
                          style={{
                            left: `${clip.startSec * pxPerSec}px`,
                            width: `${Math.max(28, clip.durationSec * pxPerSec)}px`,
                          }}
                          className={`absolute top-1.5 bottom-1.5 px-2 pr-3 rounded border text-[11px] truncate flex items-center gap-1.5 cursor-grab active:cursor-grabbing select-none overflow-hidden ${
                            track.chipClass
                          } ${isSelected ? 'ring-2 ring-white/80' : 'opacity-90 hover:opacity-100'}`}
                        >
                          {clip.track === 'video' && clip.sourcePath && clip.mediaKind === 'image' && (
                            <img
                              src={window.darkplanner.mediaToUrl(clip.sourcePath)}
                              alt=""
                              className="h-6 w-8 object-cover rounded-sm shrink-0 pointer-events-none"
                            />
                          )}
                          {clip.track === 'video' && (
                            <span className="text-[9px] font-mono px-1 rounded bg-black/50 text-white shrink-0">
                              {clip.mediaKind === 'video' ? 'VID' : 'IMG'}
                            </span>
                          )}
                          <span className="truncate">{clip.track === 'text' ? clip.text || clip.name : clip.name}</span>
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setSelectedClipId(clip.id);
                              setUndoStack((s) => [...s.slice(-29), project.clips]);
                              setRedoStack([]);
                              dragStateRef.current = {
                                clipId: clip.id,
                                mode: 'resize',
                                startX: e.clientX,
                                origStart: clip.startSec,
                                origDur: clip.durationSec,
                              };
                            }}
                            title="Arraste para redimensionar duração"
                            className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40 rounded-r"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
