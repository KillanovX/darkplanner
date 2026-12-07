import { describe, expect, it } from 'vitest';
import { classifyChannelTags } from '../src/lib/nicheClassifier';
import { buildDemoNicheCatalog } from '../src/lib/nicheSeed';

describe('nicheClassifier regras exatas e exclusão de monetizados', () => {
  it('classifica Explodindo Agora (<15d e >100k) e NÃO coloca em Monetizados', () => {
    const res = classifyChannelTags({
      daysActive: 10,
      totalViews: 250_000,
      videoCount: 5,
      bestVideoViews: 100_000,
      monetized: true,
    });
    expect(res.tags).toContain('explodindo');
    expect(res.tags).not.toContain('monetizado_3_6m');
    expect(res.tags).not.toContain('monetizado_6_12m');
  });

  it('classifica Subindo Rápido (<15d e 50k..100k)', () => {
    const res = classifyChannelTags({
      daysActive: 12,
      totalViews: 75_000,
      videoCount: 4,
      bestVideoViews: 30_000,
      monetized: false,
    });
    expect(res.tags).toContain('subindo');
  });

  it('exclui canal monetizado de 3-6m quando ele já é Outlier', () => {
    const res = classifyChannelTags({
      daysActive: 120,
      totalViews: 500_000,
      videoCount: 20, // média 25k
      bestVideoViews: 200_000, // 8x média e >= 50k -> Outlier!
      monetized: true,
    });
    expect(res.tags).toContain('outlier');
    expect(res.tags).not.toContain('monetizado_3_6m');
  });

  it('inclui canal monetizado em 3-6m e 6-12m quando NÃO aparece em nenhum outro menu', () => {
    const m36 = classifyChannelTags({
      daysActive: 130,
      totalViews: 400_000,
      videoCount: 20, // média 20k
      bestVideoViews: 45_000, // < 5x e < 50k -> não outlier
      monetized: true,
    });
    expect(m36.tags).toContain('monetizado_3_6m');
    expect(m36.tags).not.toContain('outlier');

    const m612 = classifyChannelTags({
      daysActive: 240,
      totalViews: 1_200_000,
      videoCount: 60, // média 20k
      bestVideoViews: 60_000, // 3x média -> não outlier
      monetized: true,
    });
    expect(m612.tags).toContain('monetizado_6_12m');
  });

  it('seed sintético cobre todas as 9 seções do Niche Finder', () => {
    const seed = buildDemoNicheCatalog();
    const allTags = new Set(seed.flatMap((c) => c.tags));
    for (const req of [
      'explodindo',
      'subindo',
      'alta_tracao',
      'potencial',
      'tracao',
      'monetizado_3_6m',
      'monetizado_6_12m',
      'outlier',
      'novo',
    ] as const) {
      expect(allTags.has(req)).toBe(true);
    }
  });
});
