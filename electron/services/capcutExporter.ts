import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { StudioProject, computeProjectDuration } from './studioStore';

const US = 1_000_000; // CapCut trabalha em microssegundos

function secToUs(sec: number): number {
  return Math.max(0, Math.round(sec * US));
}

function safeFolderName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .trim()
    .slice(0, 48) || 'DarkPlanner_Project';
}

export interface CapCutExportResult {
  draftFolder: string;
  draftContentPath: string;
  draftMetaPath: string;
  durationUs: number;
  segmentCount: number;
}

/**
 * Gera uma pasta de rascunho compatível com CapCut Desktop
 * (draft_content.json + draft_meta_info.json + draft_info.json).
 */
export function buildCapCutDraftFiles(project: StudioProject, outputParentDir: string): CapCutExportResult {
  const draftId = uuidv4().toUpperCase();
  const folderName = `${safeFolderName(project.name)}_${draftId.slice(0, 6)}`;
  const draftFolder = path.join(outputParentDir, folderName);
  fs.mkdirSync(draftFolder, { recursive: true });

  const totalSec = Math.max(computeProjectDuration(project.clips), 1);
  const totalUs = secToUs(totalSec);
  const nowUs = Date.now() * 1000;

  const videosMat: Record<string, unknown>[] = [];
  const audiosMat: Record<string, unknown>[] = [];
  const textsMat: Record<string, unknown>[] = [];
  const speedsMat: Record<string, unknown>[] = [];

  const videoSegments: Record<string, unknown>[] = [];
  const textSegments: Record<string, unknown>[] = [];
  const narrationSegments: Record<string, unknown>[] = [];
  const musicSegments: Record<string, unknown>[] = [];

  const sortedClips = [...project.clips].sort((a, b) => a.startSec - b.startSec);

  for (const clip of sortedClips) {
    const startUs = secToUs(clip.startSec);
    const durUs = Math.max(secToUs(clip.durationSec), 100_000);
    const trimUs = secToUs(clip.trimStartSec || 0);
    const segId = uuidv4().toUpperCase();
    const matId = uuidv4().toUpperCase();
    const speedId = uuidv4().toUpperCase();

    speedsMat.push({
      curve_speed: null,
      id: speedId,
      mode: 0,
      speed: 1.0,
      type: 'speed',
    });

    if (clip.track === 'video' && clip.sourcePath) {
      const isImage = clip.mediaKind === 'image';
      videosMat.push({
        id: matId,
        type: isImage ? 'photo' : 'video',
        path: clip.sourcePath,
        material_name: path.basename(clip.sourcePath),
        duration: durUs,
        width: project.width,
        height: project.height,
        has_audio: !isImage,
      });

      const scaleStart = clip.kenBurns === 'zoom-out' ? 1.12 : 1.0;
      videoSegments.push({
        id: segId,
        material_id: matId,
        extra_material_refs: [speedId],
        source_timerange: { start: trimUs, duration: durUs },
        target_timerange: { start: startUs, duration: durUs },
        clip: {
          alpha: 1.0,
          flip: { horizontal: false, vertical: false },
          rotation: 0.0,
          scale: { x: scaleStart, y: scaleStart },
          transform: { x: 0.0, y: 0.0 },
        },
        volume: clip.volume ?? 1.0,
        visible: true,
        speed: 1.0,
      });
    } else if (clip.track === 'text') {
      const textContent = clip.text || clip.name || '';
      const fontSize = Math.max(8, Math.round((clip.fontSize || 54) / 6));
      const yNormalized = Number(((50 - (clip.positionY ?? 78)) / 50).toFixed(3));

      textsMat.push({
        id: matId,
        type: 'text',
        content: JSON.stringify({
          text: textContent,
          styles: [
            {
              fill: { content: { solid: { color: [1, 1, 1] } } },
              font: { id: '', path: '' },
              range: [0, textContent.length],
              size: fontSize,
              bold: clip.textPreset === 'impacto' || clip.textPreset === 'editorial',
            },
          ],
        }),
        font_size: fontSize,
        text_color: clip.textColor || '#FFFFFF',
        alignment: 1,
      });

      textSegments.push({
        id: segId,
        material_id: matId,
        extra_material_refs: [speedId],
        source_timerange: { start: 0, duration: durUs },
        target_timerange: { start: startUs, duration: durUs },
        clip: {
          alpha: 1.0,
          flip: { horizontal: false, vertical: false },
          rotation: 0.0,
          scale: { x: 1.0, y: 1.0 },
          transform: { x: 0.0, y: yNormalized },
        },
        visible: true,
      });
    } else if ((clip.track === 'narration' || clip.track === 'music') && clip.sourcePath) {
      audiosMat.push({
        id: matId,
        type: 'extract_music',
        path: clip.sourcePath,
        name: path.basename(clip.sourcePath),
        duration: durUs,
      });

      const seg = {
        id: segId,
        material_id: matId,
        extra_material_refs: [speedId],
        source_timerange: { start: trimUs, duration: durUs },
        target_timerange: { start: startUs, duration: durUs },
        volume: clip.volume ?? (clip.track === 'music' ? 0.25 : 1.0),
        visible: true,
        speed: 1.0,
      };
      if (clip.track === 'narration') narrationSegments.push(seg);
      else musicSegments.push(seg);
    }
  }

  const tracks: Record<string, unknown>[] = [
    { id: uuidv4().toUpperCase(), type: 'video', attribute: 0, flag: 0, segments: videoSegments },
  ];
  if (textSegments.length > 0) {
    tracks.push({ id: uuidv4().toUpperCase(), type: 'text', attribute: 0, flag: 0, segments: textSegments });
  }
  if (narrationSegments.length > 0) {
    tracks.push({ id: uuidv4().toUpperCase(), type: 'audio', attribute: 0, flag: 0, segments: narrationSegments });
  }
  if (musicSegments.length > 0) {
    tracks.push({ id: uuidv4().toUpperCase(), type: 'audio', attribute: 0, flag: 0, segments: musicSegments });
  }

  const draftContent = {
    id: draftId,
    name: project.name,
    version: 360000,
    fps: project.fps,
    duration: totalUs,
    canvas_config: {
      width: project.width,
      height: project.height,
      ratio: project.aspectRatio === '16:9' ? '16:9' : '9:16',
    },
    materials: {
      videos: videosMat,
      audios: audiosMat,
      texts: textsMat,
      speeds: speedsMat,
      canvases: [],
      effects: [],
      transitions: [],
    },
    tracks,
    create_time: nowUs,
    update_time: nowUs,
  };

  const draftMeta = {
    draft_id: draftId,
    draft_name: project.name,
    draft_fold_path: draftFolder,
    draft_root_path: outputParentDir,
    draft_removable_storage_device: '',
    tm_draft_create: nowUs,
    tm_draft_modified: nowUs,
    tm_duration: totalUs,
    draft_materials: [],
  };

  const draftContentPath = path.join(draftFolder, 'draft_content.json');
  const draftMetaPath = path.join(draftFolder, 'draft_meta_info.json');
  const draftInfoPath = path.join(draftFolder, 'draft_info.json');

  const contentJson = JSON.stringify(draftContent, null, 2);
  fs.writeFileSync(draftContentPath, contentJson, 'utf-8');
  fs.writeFileSync(draftInfoPath, contentJson, 'utf-8');
  fs.writeFileSync(draftMetaPath, JSON.stringify(draftMeta, null, 2), 'utf-8');

  return {
    draftFolder,
    draftContentPath,
    draftMetaPath,
    durationUs: totalUs,
    segmentCount: videoSegments.length + textSegments.length + narrationSegments.length + musicSegments.length,
  };
}
