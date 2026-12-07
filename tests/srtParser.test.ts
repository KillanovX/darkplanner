import { describe, expect, it } from 'vitest';
import { groupSrtIntoScenes, parseSrt, srtTimeToSec } from '../src/lib/srtParser';

describe('srtParser', () => {
  it('converte timestamps SRT para segundos', () => {
    expect(srtTimeToSec('00:01:05,500')).toBe(65.5);
    expect(srtTimeToSec('01:00:00,000')).toBe(3600);
  });

  it('faz parse de arquivo SRT e agrupa em cenas', () => {
    const sample = `1
00:00:00,000 --> 00:00:02,500
Em 1945 algo mudou.

2
00:00:02,500 --> 00:00:05,500
Ninguém esperava o que veio depois.

3
00:00:05,500 --> 00:00:09,000
Os arquivos ficaram selados por décadas.
`;
    const cues = parseSrt(sample);
    expect(cues).toHaveLength(3);
    expect(cues[0].text).toBe('Em 1945 algo mudou.');
    expect(cues[2].durationSec).toBe(3.5);

    const scenes = groupSrtIntoScenes(cues, 5);
    expect(scenes.length).toBeGreaterThanOrEqual(2);
    expect(scenes[0].startSec).toBe(0);
    expect(scenes[scenes.length - 1].endSec).toBe(9);
  });
});
