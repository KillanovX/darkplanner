import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  classifyNicheChannelTags,
  computeOutlierMetrics,
  extractChannelId,
  NicheService,
  parseIsoDurationToSec,
  parseYouTubeRssXml,
} from '../electron/services/nicheService';

describe('nicheService helpers', () => {
  it('calcula Outlier Score, VPH, engajamento e receita estimada', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const metrics = computeOutlierMetrics({
      viewCount: 100_000,
      likeCount: 4_500,
      commentCount: 500,
      subscriberCount: 2_000,
      publishedAt: '2026-12-06T12:00:00Z', // 24h atrás
      estimatedRpmUsd: 5,
      nowMs: now,
    });

    expect(metrics.outlierScore).toBe(50);
    expect(metrics.viewsPerHour).toBe(Math.round(100_000 / 24));
    expect(metrics.engagementRate).toBe(5);
    expect(metrics.estimatedRevenueUsd).toBe(500);
  });

  it('converte duração ISO 8601 do YouTube para segundos', () => {
    expect(parseIsoDurationToSec('PT12M30S')).toBe(750);
    expect(parseIsoDurationToSec('PT1H2M5S')).toBe(3725);
    expect(parseIsoDurationToSec('PT45S')).toBe(45);
  });

  it('extrai Channel ID de URL ou string direta', () => {
    expect(extractChannelId('UC_x5XG1OV2P6uZZ5FSM9Ttw')).toBe('UC_x5XG1OV2P6uZZ5FSM9Ttw');
    expect(extractChannelId('https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw')).toBe(
      'UC_x5XG1OV2P6uZZ5FSM9Ttw'
    );
  });

  it('faz parse de XML do feed RSS oficial do YouTube', () => {
    const xml = `
      <feed>
        <entry>
          <yt:videoId>abc123XYZ00</yt:videoId>
          <yt:channelId>UC_x5XG1OV2P6uZZ5FSM9Ttw</yt:channelId>
          <title>O Segredo &amp; A Verdade</title>
          <author><name>Canal Teste</name></author>
          <published>2026-12-01T10:00:00+00:00</published>
        </entry>
      </feed>
    `;
    const items = parseYouTubeRssXml(xml, 'UC_x5XG1OV2P6uZZ5FSM9Ttw');
    expect(items).toHaveLength(1);
    expect(items[0].videoId).toBe('abc123XYZ00');
    expect(items[0].title).toBe('O Segredo & A Verdade');
    expect(items[0].url).toBe('https://www.youtube.com/watch?v=abc123XYZ00');
  });

  it('persiste favoritos de vídeo e recalcula tags ao alternar monetizado', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dp3-niche-test-'));
    try {
      const svc = new NicheService(tmpDir);
      const fav1 = svc.toggleFavoriteVideo({
        videoId: 'vid_01',
        title: 'Vídeo Outlier',
        thumbnailUrl: 'https://example.com/t.jpg',
        viewCount: 120_000,
        url: 'https://www.youtube.com/watch?v=vid_01',
        channelId: 'UC_TEST_00000000000001',
        channelTitle: 'Canal Teste',
        niche: 'História',
      });
      expect(fav1).toHaveLength(1);
      expect(svc.toggleFavoriteVideo(fav1[0])).toHaveLength(0);

      // Canal de 130 dias sem ser outlier: ao marcar monetizado entra em monetizado_3_6m
      const publishedAt = new Date(Date.now() - 130 * 86_400_000).toISOString();
      svc.importCatalog([
        {
          channelId: 'UC_TEST_00000000000001',
          title: 'Canal 4 Meses',
          avatarUrl: '',
          category: 'History',
          niche: 'História',
          language: 'pt',
          publishedAt,
          subscriberCount: 15_000,
          totalViews: 400_000,
          videoCount: 20,
          videosPerMonth: 4.5,
          viewsPerMonth: 90_000,
          outlierRatio: 2,
          monetized: false,
          facelessPct: 90,
          topVideos: [
            { videoId: 'v1', title: 'V1', thumbnailUrl: '', viewCount: 40_000, url: 'https://youtube.com/watch?v=v1' },
          ],
          tags: [],
          favorite: false,
          addedAt: publishedAt,
          updatedAt: publishedAt,
        },
      ]);
      expect(svc.listCatalog()[0].tags).not.toContain('monetizado_3_6m');
      const toggled = svc.toggleMonetizedChannel('UC_TEST_00000000000001');
      expect(toggled[0].monetized).toBe(true);
      expect(toggled[0].tags).toContain('monetizado_3_6m');

      // Regra de exclusão: canal monetizado de 4m que também é Outlier NÃO entra em monetizado_3_6m
      const excluded = classifyNicheChannelTags({
        daysActive: 130,
        totalViews: 500_000,
        videoCount: 20,
        bestVideoViews: 200_000,
        monetized: true,
      });
      expect(excluded.tags).toContain('outlier');
      expect(excluded.tags).not.toContain('monetizado_3_6m');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
