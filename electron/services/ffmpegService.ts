import { execFile, spawn, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { StudioProject, computeProjectDuration } from './studioStore';

const execFileAsync = promisify(execFile);

export interface FfmpegStatus {
  available: boolean;
  ffmpegPath: string | null;
  ffprobePath: string | null;
  version: string | null;
}

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac']);

function escapeDrawtext(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\n/g, ' ');
}

export class FfmpegService {
  private readonly getCustomPath: () => string;

  constructor(getCustomPath: () => string) {
    this.getCustomPath = getCustomPath;
  }

  private resolveExecutables(): { ffmpeg: string; ffprobe: string } {
    const custom = this.getCustomPath().trim();
    if (custom && fs.existsSync(custom)) {
      const dir = path.dirname(custom);
      const probeCandidate = path.join(dir, process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
      return {
        ffmpeg: custom,
        ffprobe: fs.existsSync(probeCandidate) ? probeCandidate : 'ffprobe',
      };
    }
    return {
      ffmpeg: 'ffmpeg',
      ffprobe: 'ffprobe',
    };
  }

  async getStatus(): Promise<FfmpegStatus> {
    const { ffmpeg, ffprobe } = this.resolveExecutables();
    try {
      const { stdout } = await execFileAsync(ffmpeg, ['-version'], { timeout: 5000 });
      const firstLine = stdout.split(/\r?\n/)[0]?.trim() || 'ffmpeg';
      return {
        available: true,
        ffmpegPath: ffmpeg,
        ffprobePath: ffprobe,
        version: firstLine,
      };
    } catch {
      return {
        available: false,
        ffmpegPath: null,
        ffprobePath: null,
        version: null,
      };
    }
  }

  async probeMedia(filePath: string): Promise<{
    durationSec: number;
    width?: number;
    height?: number;
    mediaKind: 'image' | 'video' | 'audio';
  }> {
    const ext = path.extname(filePath).toLowerCase();
    if (IMAGE_EXTS.has(ext)) {
      return { durationSec: 5, mediaKind: 'image' };
    }

    const fallbackKind: 'video' | 'audio' = AUDIO_EXTS.has(ext) ? 'audio' : 'video';
    const { ffprobe } = this.resolveExecutables();

    try {
      const { stdout } = await execFileAsync(
        ffprobe,
        ['-v', 'error', '-show_entries', 'format=duration:stream=width,height,codec_type', '-of', 'json', filePath],
        { timeout: 10_000 }
      );
      const parsed = JSON.parse(stdout) as {
        format?: { duration?: string };
        streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
      };
      const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
      const durationSec = Math.max(0.5, Number(parsed.format?.duration || 5));
      return {
        durationSec: Number(durationSec.toFixed(2)),
        width: videoStream?.width,
        height: videoStream?.height,
        mediaKind: videoStream ? 'video' : fallbackKind,
      };
    } catch {
      return { durationSec: 5, mediaKind: fallbackKind };
    }
  }

  /**
   * Renderiza um projeto do Studio para MP4 (H.264 + AAC) usando FFmpeg local.
   * Suporta imagens (com Ken Burns), vídeos, faixas de narração/música e destaques de texto.
   */
  renderProjectToMp4(
    project: StudioProject,
    outputPath: string,
    onProgress: (percent: number, message: string) => void
  ): { promise: Promise<string>; cancel: () => void } {
    const { ffmpeg } = this.resolveExecutables();
    const totalSec = Math.max(computeProjectDuration(project.clips), 1);
    const fps = project.fps || 30;
    const is720 = project.config?.exportResolution === '720p';
    const baseW = project.width || 1920;
    const baseH = project.height || 1080;
    const width = is720 ? Math.round((baseW * 720) / Math.max(baseW, baseH) / 2) * 2 : baseW;
    const height = is720 ? Math.round((baseH * 720) / Math.max(baseW, baseH) / 2) * 2 : baseH;
    const cpuProfile = project.config?.exportCpuProfile || 'equilibrado';
    const threads = cpuProfile === 'leve' ? '2' : cpuProfile === 'equilibrado' ? '4' : '0';

    fs.mkdirSync(path.dirname(outputPath), { recursive: true });

    const muted = new Set(project.config?.mutedTracks || []);
    const videoClips = muted.has('video')
      ? []
      : project.clips
          .filter((c) => c.track === 'video' && c.sourcePath && fs.existsSync(c.sourcePath))
          .sort((a, b) => a.startSec - b.startSec);
    const audioClips = project.clips
      .filter(
        (c) =>
          (c.track === 'narration' || c.track === 'music') &&
          !muted.has(c.track) &&
          c.sourcePath &&
          fs.existsSync(c.sourcePath)
      )
      .sort((a, b) => a.startSec - b.startSec);
    const textClips = muted.has('text')
      ? []
      : project.clips
          .filter((c) => c.track === 'text' && (c.text || '').trim().length > 0)
          .sort((a, b) => a.startSec - b.startSec);

    const args: string[] = ['-y'];
    const filterParts: string[] = [];

    // Base canvas preto cobrindo a duração inteira
    filterParts.push(`color=c=0x090B0F:s=${width}x${height}:r=${fps}:d=${totalSec.toFixed(3)}[base]`);

    let inputIdx = 0;
    let currentVideoLabel = 'base';

    for (let i = 0; i < videoClips.length; i++) {
      const clip = videoClips[i];
      const dur = Math.max(0.2, clip.durationSec);
      const start = Math.max(0, clip.startSec);
      const end = start + dur;
      const isImage = clip.mediaKind === 'image';

      if (isImage) {
        args.push('-loop', '1', '-t', dur.toFixed(3), '-i', clip.sourcePath!);
      } else {
        if (clip.trimStartSec && clip.trimStartSec > 0) {
          args.push('-ss', clip.trimStartSec.toFixed(3));
        }
        args.push('-t', dur.toFixed(3), '-i', clip.sourcePath!);
      }

      const vLabel = `v${i}`;
      const frames = Math.max(1, Math.round(dur * fps));
      const fadeDur = clip.transitionIn && clip.transitionIn !== 'none'
        ? Math.min(clip.transitionDurationSec ?? 0.4, dur * 0.4)
        : 0;
      const fadeChain =
        fadeDur > 0.05
          ? `,format=rgba,fade=t=in:st=0:d=${fadeDur.toFixed(2)}:alpha=1,fade=t=out:st=${Math.max(0, dur - fadeDur).toFixed(2)}:d=${fadeDur.toFixed(2)}:alpha=1`
          : '';

      if (isImage && clip.kenBurns && clip.kenBurns !== 'none') {
        const zoomExpr =
          clip.kenBurns === 'zoom-out'
            ? `if(eq(on,1),1.12,max(1.0,zoom-0.0008))`
            : `min(zoom+0.0008,1.14)`;
        filterParts.push(
          `[${inputIdx}:v]scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${width * 2}:${height * 2},zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}${fadeChain},setpts=PTS-STARTPTS+${start.toFixed(3)}/TB[${vLabel}]`
        );
      } else {
        filterParts.push(
          `[${inputIdx}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps}${fadeChain},setpts=PTS-STARTPTS+${start.toFixed(3)}/TB[${vLabel}]`
        );
      }

      const nextLabel = `ov${i}`;
      filterParts.push(
        `[${currentVideoLabel}][${vLabel}]overlay=0:0:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'[${nextLabel}]`
      );
      currentVideoLabel = nextLabel;
      inputIdx += 1;
    }

    // Look cinematográfico global (color grading do projeto)
    const look = project.config?.look || 'neutro';
    const lookFilterMap: Record<string, string> = {
      'cinema-sombrio': 'eq=contrast=1.14:brightness=-0.04:saturation=0.86,vignette=PI/4',
      'doc-quente': 'eq=contrast=1.08:saturation=1.08,colorbalance=rs=0.06:gs=0.02:bs=-0.06',
      noir: 'hue=s=0,eq=contrast=1.28:brightness=-0.03,vignette=PI/3.5',
      'arquivo-vintage': 'eq=contrast=1.05:saturation=0.72,colorbalance=rs=0.08:gs=0.03:bs=-0.09,vignette=PI/4',
    };
    if (look !== 'neutro' && lookFilterMap[look]) {
      filterParts.push(`[${currentVideoLabel}]${lookFilterMap[look]}[vlook]`);
      currentVideoLabel = 'vlook';
    }

    // Textos / Destaques
    const applyCase = (raw: string, tc?: string) => {
      if (tc === 'upper') return raw.toUpperCase();
      if (tc === 'lower') return raw.toLowerCase();
      if (tc === 'title') return raw.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      return raw;
    };
    for (let i = 0; i < textClips.length; i++) {
      const tClip = textClips[i];
      const start = Math.max(0, tClip.startSec);
      const end = start + Math.max(0.2, tClip.durationSec);
      const fontSize = tClip.fontSize || 54;
      const color = (tClip.textColor || '#FFFFFF').replace('#', '0x');
      const yExpr = `(h*${((tClip.positionY ?? 78) / 100).toFixed(2)})-text_h/2`;
      const nextLabel = `txt${i}`;
      const renderedText = applyCase(tClip.text || '', tClip.textCase);
      filterParts.push(
        `[${currentVideoLabel}]drawtext=text='${escapeDrawtext(renderedText)}':fontsize=${fontSize}:fontcolor=${color}:x=(w-text_w)/2:y=${yExpr}:box=1:boxcolor=black@0.55:boxborderw=18:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'[${nextLabel}]`
      );
      currentVideoLabel = nextLabel;
    }

    // Marca d'água de texto (opcional)
    const wmText = (project.config?.watermarkText || '').trim();
    if (wmText) {
      const wmAlpha = Math.max(0.1, Math.min(1, project.config?.watermarkOpacity ?? 0.55));
      filterParts.push(
        `[${currentVideoLabel}]drawtext=text='${escapeDrawtext(wmText)}':fontsize=24:fontcolor=white@${wmAlpha.toFixed(2)}:x=w-text_w-28:y=24[vwm]`
      );
      currentVideoLabel = 'vwm';
    }

    // Áudios (narração + música com ducking automático via sidechaincompress)
    const narrationLabels: string[] = [];
    const musicLabels: string[] = [];
    for (let i = 0; i < audioClips.length; i++) {
      const aClip = audioClips[i];
      const dur = Math.max(0.2, aClip.durationSec);
      const delayMs = Math.max(0, Math.round(aClip.startSec * 1000));
      const vol = aClip.volume ?? (aClip.track === 'music' ? 0.28 : 1.0);

      if (aClip.trimStartSec && aClip.trimStartSec > 0) {
        args.push('-ss', aClip.trimStartSec.toFixed(3));
      }
      args.push('-t', dur.toFixed(3), '-i', aClip.sourcePath!);

      const aLabel = `a${i}`;
      filterParts.push(`[${inputIdx}:a]volume=${vol.toFixed(2)},adelay=${delayMs}|${delayMs}[${aLabel}]`);
      if (aClip.track === 'narration') narrationLabels.push(`[${aLabel}]`);
      else musicLabels.push(`[${aLabel}]`);
      inputIdx += 1;
    }

    let hasAudio = false;
    if (narrationLabels.length > 0 && musicLabels.length > 0) {
      if (narrationLabels.length === 1) {
        filterParts.push(`${narrationLabels[0]}asplit=2[nar_main][nar_sc]`);
      } else {
        filterParts.push(
          `${narrationLabels.join('')}amix=inputs=${narrationLabels.length}:duration=longest:normalize=0,asplit=2[nar_main][nar_sc]`
        );
      }
      if (musicLabels.length === 1) {
        filterParts.push(`${musicLabels[0]}anull[mus_raw]`);
      } else {
        filterParts.push(
          `${musicLabels.join('')}amix=inputs=${musicLabels.length}:duration=longest:normalize=0[mus_raw]`
        );
      }
      filterParts.push(
        `[mus_raw][nar_sc]sidechaincompress=threshold=0.03:ratio=6:attack=150:release=600[mus_duck]`
      );
      filterParts.push(`[nar_main][mus_duck]amix=inputs=2:duration=longest:normalize=0[aout]`);
      hasAudio = true;
    } else {
      const allAudio = [...narrationLabels, ...musicLabels];
      if (allAudio.length === 1) {
        filterParts.push(`${allAudio[0]}anull[aout]`);
        hasAudio = true;
      } else if (allAudio.length > 1) {
        filterParts.push(`${allAudio.join('')}amix=inputs=${allAudio.length}:duration=longest:normalize=0[aout]`);
        hasAudio = true;
      }
    }

    args.push('-filter_complex', filterParts.join(';'));
    args.push('-map', `[${currentVideoLabel}]`);
    if (hasAudio) {
      args.push('-map', '[aout]', '-c:a', 'aac', '-b:a', '192k');
    }
    args.push('-threads', threads, '-c:v', 'libx264', '-preset', cpuProfile === 'maximo' ? 'ultrafast' : 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-t', totalSec.toFixed(3), outputPath);

    let child: ChildProcess | null = null;
    let cancelled = false;

    const promise = new Promise<string>((resolve, reject) => {
      onProgress(2, 'Iniciando renderização FFmpeg...');
      child = spawn(ffmpeg, args, { windowsHide: true });

      let stderrTail = '';
      child.stderr?.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf-8');
        stderrTail = (stderrTail + text).slice(-1500);
        const timeMatch = text.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/);
        if (timeMatch) {
          const curSec = Number(timeMatch[1]) * 3600 + Number(timeMatch[2]) * 60 + Number(timeMatch[3]);
          const pct = Math.min(99, Math.max(3, Math.round((curSec / totalSec) * 100)));
          onProgress(pct, `Renderizando ${curSec.toFixed(1)}s / ${totalSec.toFixed(1)}s`);
        }
      });

      child.on('error', (err) => {
        reject(new Error(`Erro ao iniciar FFmpeg: ${err.message}`));
      });

      child.on('close', (code) => {
        if (cancelled) {
          reject(new Error('Exportação cancelada pelo usuário.'));
          return;
        }
        if (code === 0) {
          onProgress(100, 'Exportação concluída.');
          resolve(outputPath);
        } else {
          reject(new Error(`FFmpeg encerrou com código ${code}: ${stderrTail.slice(-300)}`));
        }
      });
    });

    return {
      promise,
      cancel: () => {
        cancelled = true;
        if (child && !child.killed) {
          child.kill('SIGTERM');
        }
      },
    };
  }
}
