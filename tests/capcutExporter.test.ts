import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildCapCutDraftFiles } from '../electron/services/capcutExporter';
import { StudioProject } from '../electron/services/studioStore';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('capcutExporter', () => {
  it('gera draft_content.json e draft_meta_info.json válidos com faixas e microssegundos', () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-capcut-test-'));
    tempDirs.push(outDir);

    const project: StudioProject = {
      id: 'proj-1',
      name: 'Teste CapCut',
      aspectRatio: '16:9',
      fps: 30,
      width: 1920,
      height: 1080,
      durationSec: 10,
      clipCount: 3,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      clips: [
        {
          id: 'c1',
          track: 'video',
          name: 'cena1.jpg',
          startSec: 0,
          durationSec: 10,
          sourcePath: 'C:\\midia\\cena1.jpg',
          mediaKind: 'image',
          kenBurns: 'zoom-in',
        },
        {
          id: 'c2',
          track: 'text',
          name: 'Destaque',
          startSec: 1,
          durationSec: 4,
          mediaKind: 'text',
          text: 'FATO HISTÓRICO',
          textPreset: 'editorial',
          fontSize: 52,
          textColor: '#FFFFFF',
          positionY: 78,
        },
        {
          id: 'c3',
          track: 'narration',
          name: 'voz.mp3',
          startSec: 0,
          durationSec: 10,
          sourcePath: 'C:\\midia\\voz.mp3',
          mediaKind: 'audio',
          volume: 1,
        },
      ],
    };

    const result = buildCapCutDraftFiles(project, outDir);
    expect(fs.existsSync(result.draftContentPath)).toBe(true);
    expect(fs.existsSync(result.draftMetaPath)).toBe(true);
    expect(result.durationUs).toBe(10_000_000);
    expect(result.segmentCount).toBe(3);

    const content = JSON.parse(fs.readFileSync(result.draftContentPath, 'utf-8'));
    expect(content.canvas_config.width).toBe(1920);
    expect(content.canvas_config.height).toBe(1080);
    expect(content.materials.videos).toHaveLength(1);
    expect(content.materials.texts).toHaveLength(1);
    expect(content.materials.audios).toHaveLength(1);
    expect(content.tracks).toHaveLength(3);
  });
});
