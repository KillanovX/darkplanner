import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';

export type TrackKind = 'video' | 'text' | 'narration' | 'music';
export type AspectRatio = '16:9' | '9:16' | '1:1';
export type TextCase = 'normal' | 'upper' | 'lower' | 'title';
export type KenBurnsMode = 'none' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';
export type TransitionKind = 'none' | 'fade' | 'dissolve' | 'wipe';
export type StudioLook = 'neutro' | 'cinema-sombrio' | 'doc-quente' | 'noir' | 'arquivo-vintage';
export type StudioPlanStepId = 'narracao' | 'sincronia' | 'direcao' | 'destaques' | 'conferencia' | 'export';

export interface StudioProjectConfig {
  look: StudioLook;
  intensity: number; // 0..100 (20 calmo, 50 equilibrado, 75 dinâmico, 95 intenso)
  accentColor?: string;
  karaokeCaptions?: boolean;
  watermarkText?: string;
  watermarkOpacity?: number;
  exportResolution?: '720p' | '1080p';
  exportCpuProfile?: 'leve' | 'equilibrado' | 'maximo';
  mutedTracks: TrackKind[];
  planSteps: Record<StudioPlanStepId, boolean>;
}

export interface StudioClip {
  id: string;
  track: TrackKind;
  name: string;
  startSec: number;
  durationSec: number;
  sourcePath?: string;
  mediaKind?: 'image' | 'video' | 'audio' | 'text';
  trimStartSec?: number;
  volume?: number;
  kenBurns?: KenBurnsMode;
  transitionIn?: TransitionKind;
  transitionDurationSec?: number;
  text?: string;
  textPreset?: 'editorial' | 'impacto' | 'citacao' | 'selo' | 'lower-third';
  textCase?: TextCase;
  fontSize?: number;
  textColor?: string;
  bgColor?: string;
  positionY?: number;
}

export interface StudioProjectSummary {
  id: string;
  name: string;
  channelId?: string;
  videoSlug?: string;
  aspectRatio: AspectRatio;
  fps: 24 | 30 | 60;
  durationSec: number;
  clipCount: number;
  updatedAt: string;
}

export interface StudioProject extends StudioProjectSummary {
  width: number;
  height: number;
  clips: StudioClip[];
  config?: StudioProjectConfig;
  createdAt: string;
}

export interface StudioSnapshot {
  id: string;
  label: string;
  createdAt: string;
  clipCount: number;
}

interface SnapshotFile {
  id: string;
  label: string;
  createdAt: string;
  project: StudioProject;
}

export function computeProjectDuration(clips: StudioClip[]): number {
  return clips.reduce((max, c) => Math.max(max, (c.startSec || 0) + (c.durationSec || 0)), 0);
}

export class StudioStore {
  private readonly getWorkspaceRoot: () => string;

  constructor(getWorkspaceRoot: () => string) {
    this.getWorkspaceRoot = getWorkspaceRoot;
  }

  private projectsDir(): string {
    const dir = path.join(this.getWorkspaceRoot(), '_studio', 'projects');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  private projectPath(projectId: string): string {
    return path.join(this.projectsDir(), `${projectId}.json`);
  }

  private snapshotsDir(projectId: string): string {
    const dir = path.join(this.getWorkspaceRoot(), '_studio', 'snapshots', projectId);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  list(): StudioProjectSummary[] {
    const dir = this.projectsDir();
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    const summaries: StudioProjectSummary[] = [];

    for (const file of files) {
      try {
        const proj = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8')) as StudioProject;
        summaries.push({
          id: proj.id,
          name: proj.name,
          channelId: proj.channelId,
          videoSlug: proj.videoSlug,
          aspectRatio: proj.aspectRatio,
          fps: proj.fps,
          durationSec: computeProjectDuration(proj.clips || []),
          clipCount: (proj.clips || []).length,
          updatedAt: proj.updatedAt,
        });
      } catch {
        // Ignora arquivo inválido
      }
    }
    return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  create(input: {
    name: string;
    aspectRatio?: AspectRatio;
    fps?: 24 | 30 | 60;
    channelId?: string;
    videoSlug?: string;
  }): StudioProject {
    const aspectRatio: AspectRatio = input.aspectRatio || '16:9';
    const width = aspectRatio === '16:9' ? 1920 : 1080;
    const height = aspectRatio === '9:16' ? 1920 : 1080;
    const now = new Date().toISOString();

    const project: StudioProject = {
      id: uuidv4(),
      name: input.name.trim().slice(0, 60) || 'Novo Projeto',
      channelId: input.channelId,
      videoSlug: input.videoSlug,
      aspectRatio,
      fps: input.fps || 30,
      width,
      height,
      durationSec: 0,
      clipCount: 0,
      clips: [],
      createdAt: now,
      updatedAt: now,
    };

    fs.writeFileSync(this.projectPath(project.id), JSON.stringify(project, null, 2), 'utf-8');
    return project;
  }

  get(projectId: string): StudioProject {
    const file = this.projectPath(projectId);
    if (!fs.existsSync(file)) throw new Error(`Projeto Studio não encontrado: ${projectId}`);
    const proj = JSON.parse(fs.readFileSync(file, 'utf-8')) as StudioProject;
    proj.durationSec = computeProjectDuration(proj.clips || []);
    proj.clipCount = (proj.clips || []).length;
    return proj;
  }

  save(project: StudioProject): StudioProject {
    const updated: StudioProject = {
      ...project,
      width: project.aspectRatio === '16:9' ? 1920 : 1080,
      height: project.aspectRatio === '9:16' ? 1920 : 1080,
      durationSec: computeProjectDuration(project.clips || []),
      clipCount: (project.clips || []).length,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(this.projectPath(updated.id), JSON.stringify(updated, null, 2), 'utf-8');
    return updated;
  }

  delete(projectId: string): void {
    const file = this.projectPath(projectId);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }

  createSnapshot(projectId: string, label: string): StudioSnapshot[] {
    const proj = this.get(projectId);
    const snapId = uuidv4();
    const now = new Date().toISOString();
    const snap: SnapshotFile = {
      id: snapId,
      label: label.trim() || `Snapshot ${now.slice(11, 19)}`,
      createdAt: now,
      project: proj,
    };
    fs.writeFileSync(path.join(this.snapshotsDir(projectId), `${snapId}.json`), JSON.stringify(snap, null, 2), 'utf-8');
    return this.listSnapshots(projectId);
  }

  listSnapshots(projectId: string): StudioSnapshot[] {
    const dir = this.snapshotsDir(projectId);
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    const snaps: StudioSnapshot[] = [];
    for (const file of files) {
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8')) as SnapshotFile;
        snaps.push({
          id: parsed.id,
          label: parsed.label,
          createdAt: parsed.createdAt,
          clipCount: parsed.project.clips.length,
        });
      } catch {
        // Ignora snapshot corrompido
      }
    }
    return snaps.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  restoreSnapshot(projectId: string, snapshotId: string): StudioProject {
    const snapPath = path.join(this.snapshotsDir(projectId), `${snapshotId}.json`);
    if (!fs.existsSync(snapPath)) throw new Error('Snapshot não encontrado.');
    const parsed = JSON.parse(fs.readFileSync(snapPath, 'utf-8')) as SnapshotFile;
    return this.save(parsed.project);
  }
}
