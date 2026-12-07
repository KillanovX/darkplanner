export interface SrtCue {
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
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

export function srtTimeToSec(ts: string): number {
  const m = ts.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!m) return 0;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = Number(m[4].padEnd(3, '0'));
  return Number((h * 3600 + min * 60 + sec + ms / 1000).toFixed(3));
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
  return cues;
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
