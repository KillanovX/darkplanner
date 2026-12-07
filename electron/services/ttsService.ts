import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { FfmpegService } from './ffmpegService';

const execFileAsync = promisify(execFile);

export interface TtsGenerateRequest {
  text: string;
  title?: string;
  provider: 'windows-offline' | 'openai';
  voice?: string;
  rate?: number; // -5..5 (Windows) ou 0.7..1.3 (OpenAI)
  openaiApiKey?: string;
}

export interface TtsGenerateResult {
  audioPath: string;
  srtPath: string;
  srtContent: string;
  durationSec: number;
  provider: 'windows-offline' | 'openai';
}

function formatSrtTimestamp(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildAutoSrtFromText(text: string, totalDurationSec: number): string {
  const sentences = text
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length === 0) return '';
  const weights = sentences.map((s) => Math.max(1, s.split(/\s+/).length));
  const totalWords = weights.reduce((a, b) => a + b, 0);
  const safeDuration = Math.max(1, totalDurationSec);

  let cursor = 0;
  const blocks: string[] = [];

  sentences.forEach((sentence, idx) => {
    const share = (weights[idx] / totalWords) * safeDuration;
    const start = cursor;
    const end = idx === sentences.length - 1 ? safeDuration : Math.min(safeDuration, cursor + share);
    cursor = end;
    blocks.push(`${idx + 1}\n${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}\n${sentence}`);
  });

  return blocks.join('\n\n') + '\n';
}

export class TtsService {
  private readonly getWorkspaceRoot: () => string;
  private readonly ffmpeg: FfmpegService;

  constructor(getWorkspaceRoot: () => string, ffmpeg: FfmpegService) {
    this.getWorkspaceRoot = getWorkspaceRoot;
    this.ffmpeg = ffmpeg;
  }

  async listWindowsVoices(): Promise<string[]> {
    if (process.platform !== 'win32') return [];
    const script =
      'Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }';
    try {
      const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script], { timeout: 10_000 });
      return stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  async generate(req: TtsGenerateRequest): Promise<TtsGenerateResult> {
    const text = req.text.trim();
    if (!text) throw new Error('Informe o texto da narração.');

    const outDir = path.join(this.getWorkspaceRoot(), '_studio', 'narracoes');
    fs.mkdirSync(outDir, { recursive: true });
    const slug = (req.title || 'narracao')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40) || 'narracao';
    const stamp = Date.now();

    let audioPath: string;

    if (req.provider === 'openai') {
      const key = (req.openaiApiKey || '').trim();
      if (!key) throw new Error('Informe sua chave da OpenAI (BYOK) para usar OpenAI TTS.');
      audioPath = path.join(outDir, `${slug}_${stamp}.mp3`);
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'tts-1',
          voice: req.voice || 'onyx',
          speed: Math.min(1.5, Math.max(0.5, req.rate ?? 1.0)),
          input: text,
        }),
      });
      if (!res.ok) {
        throw new Error(`OpenAI TTS (${res.status}): ${(await res.text()).slice(0, 200)}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(audioPath, buf);
    } else {
      if (process.platform !== 'win32') {
        throw new Error('TTS offline via Windows Speech está disponível apenas no Windows.');
      }
      audioPath = path.join(outDir, `${slug}_${stamp}.wav`);
      const txtTmp = path.join(outDir, `${slug}_${stamp}.tmp.txt`);
      fs.writeFileSync(txtTmp, text, 'utf-8');
      const rateInt = Math.max(-5, Math.min(5, Math.round(req.rate ?? 0)));
      const voiceLine = req.voice
        ? `$synth.SelectVoice('${req.voice.replace(/'/g, "''")}');`
        : '';

      const ps = `
        Add-Type -AssemblyName System.Speech;
        $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer;
        ${voiceLine}
        $synth.Rate = ${rateInt};
        $synth.SetOutputToWaveFile('${audioPath.replace(/'/g, "''")}');
        $content = Get-Content -LiteralPath '${txtTmp.replace(/'/g, "''")}' -Raw -Encoding UTF8;
        $synth.Speak($content);
        $synth.Dispose();
      `;
      try {
        await execFileAsync('powershell.exe', ['-NoProfile', '-Command', ps], { timeout: 120_000 });
      } finally {
        if (fs.existsSync(txtTmp)) fs.unlinkSync(txtTmp);
      }
    }

    const probe = await this.ffmpeg.probeMedia(audioPath);
    const srtContent = buildAutoSrtFromText(text, probe.durationSec);
    const srtPath = audioPath.replace(/\.(wav|mp3)$/i, '.srt');
    fs.writeFileSync(srtPath, srtContent, 'utf-8');

    return {
      audioPath,
      srtPath,
      srtContent,
      durationSec: probe.durationSec,
      provider: req.provider,
    };
  }
}
