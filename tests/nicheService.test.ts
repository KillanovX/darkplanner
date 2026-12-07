import { describe, expect, it } from 'vitest';
import {
  computeOutlierMetrics,
  extractChannelId,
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
});
