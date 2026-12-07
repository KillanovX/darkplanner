import { describe, expect, it } from 'vitest';
import { buildAutoSrtFromText } from '../electron/services/ttsService';
import { parseSrt } from '../src/lib/srtParser';

describe('ttsService auto SRT', () => {
  it('gera SRT válido e proporcional à duração do áudio', () => {
    const srt = buildAutoSrtFromText('Primeira frase curta. Segunda frase um pouco mais longa para teste.', 10);
    const cues = parseSrt(srt);
    expect(cues).toHaveLength(2);
    expect(cues[0].startSec).toBe(0);
    expect(cues[1].endSec).toBe(10);
    expect(cues[1].durationSec).toBeGreaterThan(cues[0].durationSec);
  });
});
