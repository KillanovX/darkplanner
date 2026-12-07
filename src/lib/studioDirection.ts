import { KenBurnsMode, StudioClip, StudioLook, StudioPlanStepId, StudioProjectConfig } from '../types';

export const DEFAULT_STUDIO_CONFIG: StudioProjectConfig = {
  look: 'neutro',
  intensity: 50,
  mutedTracks: [],
  planSteps: {
    narracao: false,
    sincronia: false,
    direcao: false,
    destaques: false,
    conferencia: false,
    export: false,
  },
};

export const PLAN_STEPS: { id: StudioPlanStepId; label: string }[] = [
  { id: 'narracao', label: 'Narração' },
  { id: 'sincronia', label: 'Sincronia' },
  { id: 'direcao', label: 'Direção' },
  { id: 'destaques', label: 'Destaques' },
  { id: 'conferencia', label: 'Conferência' },
  { id: 'export', label: 'Export' },
];

export const LOOK_OPTIONS: { id: StudioLook; label: string; cssFilter: string }[] = [
  { id: 'neutro', label: 'Neutro', cssFilter: 'none' },
  { id: 'cinema-sombrio', label: 'Cinema Sombrio', cssFilter: 'contrast(1.14) brightness(0.92) saturate(0.85)' },
  { id: 'doc-quente', label: 'Documentário Quente', cssFilter: 'contrast(1.08) saturate(1.08) sepia(0.14)' },
  { id: 'noir', label: 'Noir Alto Contraste', cssFilter: 'grayscale(1) contrast(1.28) brightness(0.94)' },
  { id: 'arquivo-vintage', label: 'Arquivo Vintage', cssFilter: 'contrast(1.05) saturate(0.72) sepia(0.28)' },
];

/**
 * Aplica Direção Editorial (equivalente ao studio_predefinicao V3):
 * intensidade 0..100 (20 calmo, 50 equilibrado, 75 dinâmico, 95 muito dinâmico)
 */
export function applyEditorialDirection(clips: StudioClip[], intensity: number): StudioClip[] {
  const safe = Math.max(0, Math.min(100, intensity));
  const patterns: KenBurnsMode[] =
    safe < 35
      ? ['zoom-in', 'none', 'zoom-out', 'none']
      : safe < 65
      ? ['zoom-in', 'zoom-out', 'pan-left', 'pan-right']
      : ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];

  const transDur = safe >= 75 ? 0.25 : safe >= 45 ? 0.4 : 0.6;
  const transKind = safe >= 80 ? 'wipe' : safe >= 45 ? 'dissolve' : 'fade';

  let visualIdx = 0;
  return clips.map((clip) => {
    if (clip.track !== 'video') return clip;
    const kb = patterns[visualIdx % patterns.length];
    visualIdx += 1;
    return {
      ...clip,
      kenBurns: kb,
      transitionIn: transKind,
      transitionDurationSec: transDur,
    };
  });
}

/**
 * Sorteia / aprimora destaques tipográficos com base em números, anos e frases curtas de impacto
 * (equivalente ao studio_destaques "sortear").
 */
export function applySmartHighlights(clips: StudioClip[]): StudioClip[] {
  const presets: { id: NonNullable<StudioClip['textPreset']>; fontSize: number; color: string; y: number }[] = [
    { id: 'impacto', fontSize: 66, color: '#FACC15', y: 50 },
    { id: 'editorial', fontSize: 52, color: '#FFFFFF', y: 78 },
    { id: 'selo', fontSize: 36, color: '#38BDF8', y: 18 },
    { id: 'citacao', fontSize: 48, color: '#E4E4E7', y: 54 },
  ];

  let count = 0;
  return clips.map((clip) => {
    if (clip.track !== 'text' || !clip.text) return clip;
    const hasNumberOrYear = /\b\d{2,4}%?\b/.test(clip.text);
    const isShortPunch = clip.text.trim().split(/\s+/).length <= 5;
    const chosen = hasNumberOrYear
      ? presets[0]
      : isShortPunch
      ? presets[2]
      : presets[(count % 2 === 0 ? 1 : 3)];
    count += 1;
    return {
      ...clip,
      textPreset: chosen.id,
      fontSize: chosen.fontSize,
      textColor: chosen.color,
      positionY: chosen.y,
    };
  });
}

export function splitClipAtTime(clips: StudioClip[], clipId: string, timeSec: number): StudioClip[] {
  const idx = clips.findIndex((c) => c.id === clipId);
  if (idx === -1) return clips;
  const target = clips[idx];
  const minMargin = 0.25;
  if (timeSec <= target.startSec + minMargin || timeSec >= target.startSec + target.durationSec - minMargin) {
    return clips;
  }

  const firstDur = Number((timeSec - target.startSec).toFixed(2));
  const secondDur = Number((target.durationSec - firstDur).toFixed(2));

  const first: StudioClip = { ...target, durationSec: firstDur };
  const second: StudioClip = {
    ...target,
    id: `${target.id}-b-${Date.now()}`,
    name: `${target.name} (2)`,
    startSec: Number(timeSec.toFixed(2)),
    durationSec: secondDur,
    trimStartSec: Number(((target.trimStartSec || 0) + firstDur).toFixed(2)),
  };

  const next = [...clips];
  next.splice(idx, 1, first, second);
  return next;
}

export function duplicateClip(clips: StudioClip[], clipId: string): StudioClip[] {
  const target = clips.find((c) => c.id === clipId);
  if (!target) return clips;
  const copy: StudioClip = {
    ...target,
    id: `${target.id}-copy-${Date.now()}`,
    name: `${target.name} (cópia)`,
    startSec: Number((target.startSec + target.durationSec).toFixed(2)),
  };
  return [...clips, copy];
}
