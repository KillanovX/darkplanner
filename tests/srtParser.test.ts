import { describe, expect, it } from 'vitest';
import {
  buildSmartSrt,
  groupSrtIntoScenes,
  mergeAdjacentCues,
  moveWordBetweenCues,
  parseMultiVoiceScript,
  parseSrt,
  remapSpeakerSlug,
  srtTimeToSec,
} from '../src/lib/srtParser';

describe('srtParser + Smart SRT + MultiVoz', () => {
  it('converte timestamps SRT para segundos', () => {
    expect(srtTimeToSec('00:01:05,500')).toBe(65.5);
    expect(srtTimeToSec('01:00:00,000')).toBe(3600);
  });

  it('faz parse de arquivo SRT, calcula gap de silêncio e agrupa em cenas', () => {
    const sample = `1
00:00:00,000 --> 00:00:02,500
Em 1945 algo mudou.

2
00:00:02,800 --> 00:00:05,500
Ninguém esperava o que veio depois.

3
00:00:05,500 --> 00:00:09,000
Os arquivos ficaram selados por décadas.
`;
    const cues = parseSrt(sample);
    expect(cues).toHaveLength(3);
    expect(cues[0].gapAfterSec).toBe(0.3);
    const scenes = groupSrtIntoScenes(cues, 5);
    expect(scenes.length).toBeGreaterThanOrEqual(2);
  });

  it('gera Smart SRT nos 3 modos (tempo 2 fases, legenda e palavra fixa)', () => {
    const text = Array.from({ length: 40 }, (_, i) => `palavra${i + 1}`).join(' ') + '.';
    const tempo = buildSmartSrt(text, 20, {
      mode: 'tempo',
      hookBlocks: 2,
      hookMinSec: 2,
      hookMaxSec: 3,
      minSec: 4,
      maxSec: 6,
      antiPattern: true,
    });
    expect(tempo.length).toBeGreaterThanOrEqual(4);
    expect(tempo[tempo.length - 1].endSec).toBe(20);

    const fixed = buildSmartSrt(text, 20, { mode: 'palavra', fixedWords: 5 });
    expect(fixed).toHaveLength(8);
  });

  it('faz merge 1-clique e move palavras entre blocos', () => {
    const cues = buildSmartSrt('Um dois três quatro cinco seis sete oito.', 8, { mode: 'palavra', fixedWords: 4 });
    expect(cues).toHaveLength(2);
    const moved = moveWordBetweenCues(cues, 1, 'up');
    expect(moved[0].text.split(' ').length).toBe(5);
    const merged = mergeAdjacentCues(cues, 0);
    expect(merged).toHaveLength(1);
    expect(merged[0].endSec).toBe(8);
  });

  it('faz parse e remapeamento em massa de falantes MultiVoz [slug]', () => {
    const script = '[mark] Olá pessoal! [sami] Tudo bem? [mark] Vamos começar.';
    const parsed = parseMultiVoiceScript(script);
    expect(parsed.speakers).toEqual(['mark', 'sami']);
    expect(parsed.segments).toHaveLength(3);
    const remapped = remapSpeakerSlug(script, 'mark', 'onyx');
    expect(remapped).toContain('[onyx] Olá pessoal!');
    expect(remapped).toContain('[onyx] Vamos começar.');
  });
});
