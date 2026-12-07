import { describe, expect, it } from 'vitest';
import {
  applyEditorialDirection,
  applySmartHighlights,
  duplicateClip,
  splitClipAtTime,
} from '../src/lib/studioDirection';
import { StudioClip } from '../src/types';

const sampleClips: StudioClip[] = [
  { id: 'v1', track: 'video', name: 'cena1.jpg', startSec: 0, durationSec: 6, mediaKind: 'image' },
  { id: 'v2', track: 'video', name: 'cena2.jpg', startSec: 6, durationSec: 6, mediaKind: 'image' },
  { id: 't1', track: 'text', name: 'txt1', startSec: 1, durationSec: 4, text: 'Em 1945 tudo mudou', mediaKind: 'text' },
];

describe('studioDirection', () => {
  it('aplica Direção Editorial com Ken Burns alternado e transições conforme intensidade', () => {
    const res = applyEditorialDirection(sampleClips, 85);
    expect(res[0].kenBurns).toBe('zoom-in');
    expect(res[1].kenBurns).toBe('pan-right');
    expect(res[0].transitionIn).toBe('wipe');
    expect(res[0].transitionDurationSec).toBe(0.25);
  });

  it('promove textos com anos/números para destaque de impacto', () => {
    const res = applySmartHighlights(sampleClips);
    expect(res[2].textPreset).toBe('impacto');
    expect(res[2].textColor).toBe('#FACC15');
  });

  it('divide clipe na agulha ajustando duração e trimStartSec', () => {
    const split = splitClipAtTime(sampleClips, 'v1', 2.5);
    expect(split).toHaveLength(4);
    expect(split[0].durationSec).toBe(2.5);
    expect(split[1].startSec).toBe(2.5);
    expect(split[1].durationSec).toBe(3.5);
    expect(split[1].trimStartSec).toBe(2.5);
  });

  it('duplica clipe logo após o término do original', () => {
    const dup = duplicateClip(sampleClips, 'v1');
    expect(dup).toHaveLength(4);
    expect(dup[3].startSec).toBe(6);
  });
});
