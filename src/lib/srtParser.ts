export interface SrtCue {
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  gapAfterSec?: number;
  speaker?: string;
  text: string;
}

export interface SrtSceneGroup {
  sceneNumber: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  text: string;
  cueCount: number;
}

export interface SmartSrtOptions {
  mode: 'tempo' | 'legenda' | 'palavra';
  minSec?: number;
  maxSec?: number;
  hookBlocks?: number;
  hookMinSec?: number;
  hookMaxSec?: number;
  maxWords?: number;
  fixedWords?: number;
  antiPattern?: boolean;
}

export function srtTimeToSec(ts: string): number {
  const m = ts.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!m) return 0;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = Number(m[4].padEnd(3, '0'));
  return Number((h * 3600 + min * 60 + sec + ms / 1000).toFixed(3));
}

export function secToSrtTimestamp(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function formatSecToClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function parseSrt(raw: string): SrtCue[] {
  const blocks = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const cues: SrtCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim());
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((p) => p.trim().split(/\s+/)[0]);
    const startSec = srtTimeToSec(startRaw);
    const endSec = Math.max(startSec + 0.1, srtTimeToSec(endRaw));
    const text = lines
      .slice(timeLineIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!text) continue;
    cues.push({
      index: cues.length + 1,
      startSec,
      endSec,
      durationSec: Number((endSec - startSec).toFixed(3)),
      text,
    });
  }

  for (let i = 0; i < cues.length; i++) {
    const next = cues[i + 1];
    cues[i].gapAfterSec = next ? Math.max(0, Number((next.startSec - cues[i].endSec).toFixed(3))) : 0;
  }
  return cues;
}

export function serializeSrt(cues: SrtCue[]): string {
  return (
    cues
      .map(
        (c, idx) =>
          `${idx + 1}\n${secToSrtTimestamp(c.startSec)} --> ${secToSrtTimestamp(c.endSec)}\n${c.text.trim()}`
      )
      .join('\n\n') + (cues.length > 0 ? '\n' : '')
  );
}

/**
 * Gera os 3 modos de SRT do Dark Planner:
 * - tempo: faixa min..max + algoritmo Antipadrão + 2 fases (Hook vs Corpo)
 * - legenda: até maxWords palavras respeitando pontuação
 * - palavra: exatamente fixedWords palavras por bloco (1..15)
 */
export function buildSmartSrt(text: string, totalDurationSec: number, opts: SmartSrtOptions): SrtCue[] {
  const cleaned = text.replace(/\[break(?:\s+[^\]]+)?\]/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ').filter(Boolean);
  const totalWords = words.length;
  const safeDur = Math.max(1, totalDurationSec);
  const secPerWord = safeDur / Math.max(1, totalWords);

  const chunks: string[] = [];

  if (opts.mode === 'palavra') {
    const step = Math.max(1, Math.min(15, opts.fixedWords || 5));
    for (let i = 0; i < words.length; i += step) {
      chunks.push(words.slice(i, i + step).join(' '));
    }
  } else if (opts.mode === 'legenda') {
    const maxW = Math.max(2, Math.min(15, opts.maxWords || 5));
    let buf: string[] = [];
    for (const w of words) {
      buf.push(w);
      if (buf.length >= maxW || (buf.length >= 2 && /[.!?;:]$/.test(w))) {
        chunks.push(buf.join(' '));
        buf = [];
      }
    }
    if (buf.length > 0) chunks.push(buf.join(' '));
  } else {
    // Modo 'tempo' com 2 fases (Hook vs Corpo) e variação Antipadrão
    const hookBlocks = Math.max(0, opts.hookBlocks || 0);
    const hookMin = Math.max(1, opts.hookMinSec || 2);
    const hookMax = Math.max(hookMin, opts.hookMaxSec || 3);
    const bodyMin = Math.max(1, opts.minSec || 4);
    const bodyMax = Math.max(bodyMin, opts.maxSec || 6);

    let wordCursor = 0;
    let blockIdx = 0;
    while (wordCursor < words.length) {
      const inHook = blockIdx < hookBlocks;
      const minS = inHook ? hookMin : bodyMin;
      const maxS = inHook ? hookMax : bodyMax;
      // Determinístico antipadrão variando entre minS e maxS
      const ratio = opts.antiPattern === false ? 0.5 : ((blockIdx * 37 + 13) % 100) / 100;
      const targetSec = minS + (maxS - minS) * ratio;
      const targetWords = Math.max(2, Math.round(targetSec / Math.max(0.08, secPerWord)));
      let endIdx = Math.min(words.length, wordCursor + targetWords);

      // Tenta fechar em pontuação próxima (+-2 palavras)
      for (let look = endIdx; look < Math.min(words.length, endIdx + 3); look++) {
        if (/[.!?]$/.test(words[look - 1])) {
          endIdx = look;
          break;
        }
      }
      chunks.push(words.slice(wordCursor, endIdx).join(' '));
      wordCursor = endIdx;
      blockIdx += 1;
    }
  }

  const chunkWords = chunks.map((c) => c.split(/\s+/).length);
  const sumW = chunkWords.reduce((a, b) => a + b, 0);
  let cursor = 0;
  return chunks.map((chunk, idx) => {
    const dur = (chunkWords[idx] / Math.max(1, sumW)) * safeDur;
    const startSec = Number(cursor.toFixed(3));
    const endSec = idx === chunks.length - 1 ? Number(safeDur.toFixed(3)) : Number((cursor + dur).toFixed(3));
    cursor = endSec;
    return {
      index: idx + 1,
      startSec,
      endSec,
      durationSec: Number((endSec - startSec).toFixed(3)),
      gapAfterSec: 0,
      text: chunk,
    };
  });
}

export function mergeAdjacentCues(cues: SrtCue[], index: number): SrtCue[] {
  if (index < 0 || index >= cues.length - 1) return cues;
  const a = cues[index];
  const b = cues[index + 1];
  const merged: SrtCue = {
    index: a.index,
    startSec: a.startSec,
    endSec: b.endSec,
    durationSec: Number((b.endSec - a.startSec).toFixed(3)),
    gapAfterSec: b.gapAfterSec || 0,
    text: `${a.text} ${b.text}`.trim(),
  };
  const next = [...cues];
  next.splice(index, 2, merged);
  return next.map((c, i) => ({ ...c, index: i + 1 }));
}

export function moveWordBetweenCues(cues: SrtCue[], index: number, direction: 'up' | 'down'): SrtCue[] {
  if (direction === 'up' && index <= 0) return cues;
  if (direction === 'down' && index >= cues.length - 1) return cues;

  const next = cues.map((c) => ({ ...c }));
  if (direction === 'up') {
    const currWords = next[index].text.split(/\s+/).filter(Boolean);
    if (currWords.length <= 1) return cues;
    const moved = currWords.shift()!;
    next[index - 1].text = `${next[index - 1].text} ${moved}`.trim();
    next[index].text = currWords.join(' ');
    const shift = Number((next[index].durationSec / (currWords.length + 1)).toFixed(3));
    next[index - 1].endSec = Number((next[index - 1].endSec + shift).toFixed(3));
    next[index].startSec = next[index - 1].endSec;
  } else {
    const currWords = next[index].text.split(/\s+/).filter(Boolean);
    if (currWords.length <= 1) return cues;
    const moved = currWords.pop()!;
    next[index].text = currWords.join(' ');
    next[index + 1].text = `${moved} ${next[index + 1].text}`.trim();
    const shift = Number((next[index].durationSec / (currWords.length + 1)).toFixed(3));
    next[index].endSec = Number((next[index].endSec - shift).toFixed(3));
    next[index + 1].startSec = next[index].endSec;
  }
  return next.map((c, i) => ({
    ...c,
    index: i + 1,
    durationSec: Number(Math.max(0.1, c.endSec - c.startSec).toFixed(3)),
  }));
}

export interface MultiVoiceSegment {
  speaker: string;
  text: string;
}

export function parseMultiVoiceScript(raw: string): { segments: MultiVoiceSegment[]; speakers: string[] } {
  const regex = /\[([a-zA-Z0-9_\- ]{1,32})\]/g;
  const segments: MultiVoiceSegment[] = [];
  const speakerSet = new Set<string>();

  let lastSpeaker = 'narrador';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    const before = raw.slice(lastIndex, match.index).trim();
    if (before) {
      segments.push({ speaker: lastSpeaker, text: before });
      speakerSet.add(lastSpeaker);
    }
    const slug = match[1].trim().toLowerCase();
    if (!slug.startsWith('break')) {
      lastSpeaker = slug;
      speakerSet.add(slug);
    }
    lastIndex = match.index + match[0].length;
  }

  const tail = raw.slice(lastIndex).trim();
  if (tail) {
    segments.push({ speaker: lastSpeaker, text: tail });
    speakerSet.add(lastSpeaker);
  }

  return { segments, speakers: Array.from(speakerSet) };
}

export function remapSpeakerSlug(raw: string, fromSlug: string, toSlug: string): string {
  const escaped = fromSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return raw.replace(new RegExp(`\\[${escaped}\\]`, 'gi'), `[${toSlug}]`);
}

export function groupSrtIntoScenes(cues: SrtCue[], targetSceneSec = 5): SrtSceneGroup[] {
  if (cues.length === 0) return [];
  const groups: SrtSceneGroup[] = [];
  let acc: SrtCue[] = [];

  const flush = () => {
    if (acc.length === 0) return;
    const startSec = acc[0].startSec;
    const endSec = acc[acc.length - 1].endSec;
    groups.push({
      sceneNumber: groups.length + 1,
      startSec,
      endSec,
      durationSec: Number((endSec - startSec).toFixed(2)),
      text: acc.map((c) => c.text).join(' '),
      cueCount: acc.length,
    });
    acc = [];
  };

  for (const cue of cues) {
    if (acc.length === 0) {
      acc.push(cue);
      continue;
    }
    const span = cue.endSec - acc[0].startSec;
    if (span >= targetSceneSec && acc[acc.length - 1].endSec - acc[0].startSec >= targetSceneSec * 0.65) {
      flush();
    }
    acc.push(cue);
  }
  flush();

  return groups;
}
