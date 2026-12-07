import { describe, expect, it } from 'vitest';
import { synthesizeAmbientWavBuffer } from '../electron/services/ambientMusicService';

describe('ambientMusicService', () => {
  it('gera buffer WAV PCM 16-bit estéreo válido', () => {
    const wav = synthesizeAmbientWavBuffer('dark-drone', 3);
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.toString('ascii', 36, 40)).toBe('data');
    // 3s * 22050Hz * 2ch * 2bytes + 44 header
    expect(wav.length).toBe(44 + 3 * 22050 * 4);
  });
});
