import fs from 'node:fs';
import path from 'node:path';

export type AmbientMood = 'dark-drone' | 'suspense' | 'doc-calmo' | 'misterio';

export interface AmbientMusicRequest {
  title?: string;
  mood: AmbientMood;
  durationSec: number; // 10..180
}

export interface AmbientMusicResult {
  audioPath: string;
  durationSec: number;
  mood: AmbientMood;
  name: string;
}

const MOOD_FREQS: Record<AmbientMood, { base: number; fifth: number; sub: number; lfoHz: number }> = {
  'dark-drone': { base: 65.41, fifth: 98.0, sub: 32.7, lfoHz: 0.12 },
  suspense: { base: 73.42, fifth: 103.83, sub: 36.71, lfoHz: 0.35 },
  'doc-calmo': { base: 110.0, fifth: 164.81, sub: 55.0, lfoHz: 0.08 },
  misterio: { base: 82.41, fifth: 123.47, sub: 41.2, lfoHz: 0.2 },
};

/**
 * Sintetiza uma trilha ambiente estéreo 16-bit PCM (.WAV) 100% offline e royalty-free.
 */
export function synthesizeAmbientWavBuffer(mood: AmbientMood, durationSec: number): Buffer {
  const sampleRate = 22050;
  const numChannels = 2;
  const bitsPerSample = 16;
  const safeSec = Math.max(2, Math.min(180, Math.round(durationSec)));
  const totalSamples = safeSec * sampleRate;
  const dataSize = totalSamples * numChannels * (bitsPerSample / 8);

  const buf = Buffer.alloc(44 + dataSize);
  // RIFF/WAVE header
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buf.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  const cfg = MOOD_FREQS[mood] || MOOD_FREQS['dark-drone'];
  const fadeSamples = Math.min(sampleRate * 2, Math.floor(totalSamples / 4));

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const envIn = i < fadeSamples ? i / fadeSamples : 1;
    const envOut = i > totalSamples - fadeSamples ? (totalSamples - i) / fadeSamples : 1;
    const env = envIn * envOut;

    const lfoL = 0.65 + 0.35 * Math.sin(2 * Math.PI * cfg.lfoHz * t);
    const lfoR = 0.65 + 0.35 * Math.cos(2 * Math.PI * cfg.lfoHz * t);

    const sub = 0.32 * Math.sin(2 * Math.PI * cfg.sub * t);
    const baseL = 0.28 * Math.sin(2 * Math.PI * cfg.base * t);
    const baseR = 0.28 * Math.sin(2 * Math.PI * (cfg.base + 0.4) * t);
    const fifthL = 0.16 * Math.sin(2 * Math.PI * cfg.fifth * t) * lfoL;
    const fifthR = 0.16 * Math.sin(2 * Math.PI * (cfg.fifth * 1.003) * t) * lfoR;
    const shimmer = 0.06 * Math.sin(2 * Math.PI * (cfg.base * 3) * t) * lfoR;

    const sampleL = Math.max(-1, Math.min(1, (sub + baseL + fifthL + shimmer) * env * 0.72));
    const sampleR = Math.max(-1, Math.min(1, (sub + baseR + fifthR + shimmer) * env * 0.72));

    buf.writeInt16LE(Math.round(sampleL * 32767), offset);
    buf.writeInt16LE(Math.round(sampleR * 32767), offset + 2);
    offset += 4;
  }

  return buf;
}

export class AmbientMusicService {
  private readonly getWorkspaceRoot: () => string;

  constructor(getWorkspaceRoot: () => string) {
    this.getWorkspaceRoot = getWorkspaceRoot;
  }

  generate(req: AmbientMusicRequest): AmbientMusicResult {
    const outDir = path.join(this.getWorkspaceRoot(), '_studio', 'musicas');
    fs.mkdirSync(outDir, { recursive: true });
    const slug = (req.title || req.mood)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40) || 'trilha';
    const fileName = `${slug}_${Date.now()}.wav`;
    const audioPath = path.join(outDir, fileName);
    const wav = synthesizeAmbientWavBuffer(req.mood, req.durationSec);
    fs.writeFileSync(audioPath, wav);

    return {
      audioPath,
      durationSec: Math.max(2, Math.min(180, Math.round(req.durationSec))),
      mood: req.mood,
      name: fileName,
    };
  }
}
