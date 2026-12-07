import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';

export interface NicheSearchParams {
  query: string;
  regionCode?: string;
  relevanceLanguage?: string;
  publishedAfterDays?: 7 | 30 | 90 | 365;
  videoDuration?: 'any' | 'short' | 'medium' | 'long';
  maxResults?: number;
}

export interface OutlierVideoResult {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  thumbnailUrl: string;
  publishedAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  subscriberCount: number;
  outlierScore: number;
  viewsPerHour: number;
  engagementRate: number;
  estimatedRpmUsd: number;
  estimatedRevenueUsd: number;
  durationSec?: number;
  url: string;
}

export interface TrackedRssChannel {
  channelId: string;
  name: string;
  niche: string;
  addedAt: string;
}

export interface RssFeedVideo {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  publishedAt: string;
  url: string;
  thumbnailUrl: string;
}

export interface SavedNicheIdea {
  id: string;
  niche: string;
  subniche: string;
  titleIdea: string;
  referenceUrl?: string;
  outlierScore?: number;
  estimatedRpmUsd?: number;
  notes: string;
  createdAt: string;
}

export interface NicheChannelTopVideo {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  viewCount: number;
  url: string;
}

export type NicheTag =
  | 'explodindo'
  | 'subindo'
  | 'alta_tracao'
  | 'potencial'
  | 'tracao'
  | 'idade_3_6m'
  | 'idade_6_12m'
  | 'outlier'
  | 'novo';

export interface NicheChannelCard {
  channelId: string;
  title: string;
  avatarUrl: string;
  niche: string;
  language: string;
  publishedAt: string;
  subscriberCount: number;
  totalViews: number;
  videoCount: number;
  videosPerMonth: number;
  viewsPerMonth: number;
  outlierRatio: number;
  topVideos: NicheChannelTopVideo[];
  tags: NicheTag[];
  favorite: boolean;
  addedAt: string;
  updatedAt: string;
}

interface NicheStorage {
  trackedRss: TrackedRssChannel[];
  savedIdeas: SavedNicheIdea[];
  catalog: NicheChannelCard[];
}

export function parseIsoDurationToSec(iso: string | undefined): number | undefined {
  if (!iso) return undefined;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return undefined;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  return h * 3600 + m * 60 + s;
}

export function computeOutlierMetrics(input: {
  viewCount: number;
  likeCount: number;
  commentCount: number;
  subscriberCount: number;
  publishedAt: string;
  estimatedRpmUsd: number;
  nowMs?: number;
}) {
  const safeSubs = Math.max(input.subscriberCount, 100);
  const outlierScore = Number((input.viewCount / safeSubs).toFixed(2));
  const publishedMs = Date.parse(input.publishedAt) || Date.now();
  const hoursElapsed = Math.max(((input.nowMs ?? Date.now()) - publishedMs) / 3_600_000, 1);
  const viewsPerHour = Math.round(input.viewCount / hoursElapsed);
  const engagementRate =
    input.viewCount > 0
      ? Number((((input.likeCount + input.commentCount) / input.viewCount) * 100).toFixed(2))
      : 0;
  const estimatedRevenueUsd = Number(((input.viewCount / 1000) * input.estimatedRpmUsd).toFixed(2));

  return {
    outlierScore,
    viewsPerHour,
    engagementRate,
    estimatedRevenueUsd,
  };
}

export function extractChannelId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{20,})/);
  if (urlMatch) return urlMatch[1];
  const feedMatch = trimmed.match(/channel_id=(UC[a-zA-Z0-9_-]{20,})/);
  if (feedMatch) return feedMatch[1];
  if (/^UC[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  throw new Error('Informe um Channel ID válido (começando com UC...) ou URL youtube.com/channel/UC...');
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function parseYouTubeRssXml(xml: string, fallbackChannelId: string): RssFeedVideo[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const results: RssFeedVideo[] = [];

  for (const entry of entries) {
    const videoId = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const channelId = entry.match(/<yt:channelId>([^<]+)<\/yt:channelId>/)?.[1]?.trim() || fallbackChannelId;
    const titleRaw = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || 'Sem título';
    const authorRaw = entry.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/)?.[1]?.trim() || '';
    const publishedAt = entry.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || new Date().toISOString();

    if (!videoId) continue;
    results.push({
      videoId,
      title: decodeXmlEntities(titleRaw),
      channelId,
      channelTitle: decodeXmlEntities(authorRaw),
      publishedAt,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    });
  }
  return results;
}

export class NicheService {
  private readonly filePath: string;

  constructor(userDataDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.filePath = path.join(userDataDir, 'niche-finder.json');
  }

  private readStorage(): NicheStorage {
    if (!fs.existsSync(this.filePath)) {
      return { trackedRss: [], savedIdeas: [], catalog: [] };
    }
    try {
      const data = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as Partial<NicheStorage>;
      return {
        trackedRss: data.trackedRss || [],
        savedIdeas: data.savedIdeas || [],
        catalog: data.catalog || [],
      };
    } catch {
      return { trackedRss: [], savedIdeas: [], catalog: [] };
    }
  }

  private writeStorage(data: NicheStorage): void {
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  async searchYouTubeOutliers(
    params: NicheSearchParams,
    apiKey: string,
    defaultRpmUsd: number
  ): Promise<OutlierVideoResult[]> {
    const key = apiKey.trim();
    if (!key) {
      throw new Error(
        'Configure sua chave gratuita da YouTube Data API v3 em Configurações para buscar outliers ao vivo.'
      );
    }
    const query = params.query.trim();
    if (!query) throw new Error('Informe um termo ou subnicho para pesquisar.');

    const days = params.publishedAfterDays ?? 30;
    const publishedAfter = new Date(Date.now() - days * 86_400_000).toISOString();
    const maxResults = Math.min(Math.max(params.maxResults ?? 20, 5), 30);

    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('order', 'viewCount');
    searchUrl.searchParams.set('q', query);
    searchUrl.searchParams.set('publishedAfter', publishedAfter);
    searchUrl.searchParams.set('maxResults', String(maxResults));
    searchUrl.searchParams.set('key', key);
    if (params.regionCode) searchUrl.searchParams.set('regionCode', params.regionCode);
    if (params.relevanceLanguage) searchUrl.searchParams.set('relevanceLanguage', params.relevanceLanguage);
    if (params.videoDuration && params.videoDuration !== 'any') {
      searchUrl.searchParams.set('videoDuration', params.videoDuration);
    }

    const searchRes = await fetch(searchUrl.toString());
    if (!searchRes.ok) {
      const errText = await searchRes.text();
      throw new Error(`YouTube API (${searchRes.status}): ${errText.slice(0, 240)}`);
    }
    const searchJson = (await searchRes.json()) as {
      items?: Array<{ id?: { videoId?: string }; snippet?: { channelId?: string } }>;
    };

    const videoIds = (searchJson.items || [])
      .map((i) => i.id?.videoId)
      .filter((id): id is string => Boolean(id));
    if (videoIds.length === 0) return [];

    // 2. Estatísticas e duração dos vídeos
    const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videosUrl.searchParams.set('part', 'snippet,statistics,contentDetails');
    videosUrl.searchParams.set('id', videoIds.join(','));
    videosUrl.searchParams.set('key', key);

    const videosRes = await fetch(videosUrl.toString());
    if (!videosRes.ok) {
      throw new Error(`Falha ao buscar estatísticas dos vídeos (${videosRes.status}).`);
    }
    const videosJson = (await videosRes.json()) as {
      items?: Array<{
        id: string;
        snippet: {
          title: string;
          channelId: string;
          channelTitle: string;
          publishedAt: string;
          thumbnails?: { high?: { url: string }; medium?: { url: string } };
        };
        statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
        contentDetails?: { duration?: string };
      }>;
    };

    const items = videosJson.items || [];
    const channelIds = Array.from(new Set(items.map((v) => v.snippet.channelId)));

    // 3. Inscritos de cada canal para calcular o Outlier Score real
    const subsByChannel = new Map<string, number>();
    if (channelIds.length > 0) {
      const chUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
      chUrl.searchParams.set('part', 'statistics');
      chUrl.searchParams.set('id', channelIds.join(','));
      chUrl.searchParams.set('key', key);
      const chRes = await fetch(chUrl.toString());
      if (chRes.ok) {
        const chJson = (await chRes.json()) as {
          items?: Array<{ id: string; statistics?: { subscriberCount?: string } }>;
        };
        for (const ch of chJson.items || []) {
          subsByChannel.set(ch.id, Number(ch.statistics?.subscriberCount || 0));
        }
      }
    }

    const nowMs = Date.now();
    const results: OutlierVideoResult[] = items.map((v) => {
      const viewCount = Number(v.statistics?.viewCount || 0);
      const likeCount = Number(v.statistics?.likeCount || 0);
      const commentCount = Number(v.statistics?.commentCount || 0);
      const subscriberCount = subsByChannel.get(v.snippet.channelId) ?? 0;

      const metrics = computeOutlierMetrics({
        viewCount,
        likeCount,
        commentCount,
        subscriberCount,
        publishedAt: v.snippet.publishedAt,
        estimatedRpmUsd: defaultRpmUsd,
        nowMs,
      });

      return {
        videoId: v.id,
        title: v.snippet.title,
        channelId: v.snippet.channelId,
        channelTitle: v.snippet.channelTitle,
        thumbnailUrl:
          v.snippet.thumbnails?.high?.url ||
          v.snippet.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
        publishedAt: v.snippet.publishedAt,
        viewCount,
        likeCount,
        commentCount,
        subscriberCount,
        ...metrics,
        estimatedRpmUsd: defaultRpmUsd,
        durationSec: parseIsoDurationToSec(v.contentDetails?.duration),
        url: `https://www.youtube.com/watch?v=${v.id}`,
      };
    });

    return results.sort((a, b) => b.outlierScore - a.outlierScore);
  }

  listTrackedRss(): TrackedRssChannel[] {
    return this.readStorage().trackedRss;
  }

  addTrackedRss(input: { channelIdOrUrl: string; name: string; niche: string }): TrackedRssChannel[] {
    const channelId = extractChannelId(input.channelIdOrUrl);
    const data = this.readStorage();
    if (!data.trackedRss.some((c) => c.channelId === channelId)) {
      data.trackedRss.unshift({
        channelId,
        name: input.name.trim() || channelId,
        niche: input.niche.trim() || 'Geral',
        addedAt: new Date().toISOString(),
      });
      this.writeStorage(data);
    }
    return data.trackedRss;
  }

  removeTrackedRss(channelId: string): TrackedRssChannel[] {
    const data = this.readStorage();
    data.trackedRss = data.trackedRss.filter((c) => c.channelId !== channelId);
    this.writeStorage(data);
    return data.trackedRss;
  }

  async fetchRssVideos(channelId: string): Promise<RssFeedVideo[]> {
    const cleanId = extractChannelId(channelId);
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(cleanId)}`);
    if (!res.ok) {
      throw new Error(`Feed RSS indisponível para ${cleanId} (${res.status}).`);
    }
    const xml = await res.text();
    return parseYouTubeRssXml(xml, cleanId);
  }

  listSavedIdeas(): SavedNicheIdea[] {
    return this.readStorage().savedIdeas;
  }

  saveIdea(idea: Omit<SavedNicheIdea, 'id' | 'createdAt'>): SavedNicheIdea[] {
    const data = this.readStorage();
    data.savedIdeas.unshift({
      ...idea,
      id: uuidv4(),
      createdAt: new Date().toISOString(),
    });
    this.writeStorage(data);
    return data.savedIdeas;
  }

  deleteIdea(id: string): SavedNicheIdea[] {
    const data = this.readStorage();
    data.savedIdeas = data.savedIdeas.filter((i) => i.id !== id);
    this.writeStorage(data);
    return data.savedIdeas;
  }

  listCatalog(): NicheChannelCard[] {
    return this.readStorage().catalog;
  }

  toggleFavoriteChannel(channelId: string): NicheChannelCard[] {
    const data = this.readStorage();
    data.catalog = data.catalog.map((c) => (c.channelId === channelId ? { ...c, favorite: !c.favorite } : c));
    this.writeStorage(data);
    return data.catalog;
  }

  removeCatalogChannel(channelId: string): NicheChannelCard[] {
    const data = this.readStorage();
    data.catalog = data.catalog.filter((c) => c.channelId !== channelId);
    this.writeStorage(data);
    return data.catalog;
  }

  importCatalog(channels: NicheChannelCard[]): NicheChannelCard[] {
    const data = this.readStorage();
    const map = new Map(data.catalog.map((c) => [c.channelId, c]));
    for (const ch of channels) {
      if (!ch?.channelId) continue;
      map.set(ch.channelId, { ...map.get(ch.channelId), ...ch });
    }
    data.catalog = Array.from(map.values()).sort((a, b) => b.outlierRatio - a.outlierRatio);
    this.writeStorage(data);
    return data.catalog;
  }

  /**
   * Descobre canais via YouTube Data API v3 (BYOK), agrega até 3 vídeos de destaque por canal,
   * calcula métricas (idade, vid/mês, views/mês, outlier ratio) e persiste no catálogo local.
   */
  async discoverChannels(params: NicheSearchParams, apiKey: string, defaultRpmUsd: number): Promise<NicheChannelCard[]> {
    const videos = await this.searchYouTubeOutliers(params, apiKey, defaultRpmUsd);
    if (videos.length === 0) return this.listCatalog();

    const byChannel = new Map<string, OutlierVideoResult[]>();
    for (const v of videos) {
      const arr = byChannel.get(v.channelId) || [];
      arr.push(v);
      byChannel.set(v.channelId, arr);
    }

    const channelIds = Array.from(byChannel.keys());
    const chUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
    chUrl.searchParams.set('part', 'snippet,statistics');
    chUrl.searchParams.set('id', channelIds.join(','));
    chUrl.searchParams.set('key', apiKey.trim());

    const chRes = await fetch(chUrl.toString());
    if (!chRes.ok) {
      throw new Error(`Falha ao buscar metadados dos canais (${chRes.status}).`);
    }
    const chJson = (await chRes.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          publishedAt?: string;
          defaultLanguage?: string;
          thumbnails?: { default?: { url: string }; medium?: { url: string } };
        };
        statistics?: {
          subscriberCount?: string;
          viewCount?: string;
          videoCount?: string;
        };
      }>;
    };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const data = this.readStorage();
    const existingMap = new Map(data.catalog.map((c) => [c.channelId, c]));

    for (const ch of chJson.items || []) {
      const chVideos = (byChannel.get(ch.id) || []).sort((a, b) => b.viewCount - a.viewCount);
      const subscriberCount = Number(ch.statistics?.subscriberCount || 0);
      const totalViews = Number(ch.statistics?.viewCount || 0);
      const videoCount = Math.max(1, Number(ch.statistics?.videoCount || chVideos.length || 1));
      const publishedAt = ch.snippet?.publishedAt || nowIso;
      const daysActive = Math.max(1, (nowMs - (Date.parse(publishedAt) || nowMs)) / 86_400_000);
      const monthsActive = Math.max(1, daysActive / 30.4375);
      const videosPerMonth = Number((videoCount / monthsActive).toFixed(2));
      const viewsPerMonth = Math.round(totalViews / monthsActive);
      const avgViewsPerVideo = Math.max(1, totalViews / videoCount);
      const bestVideoViews = chVideos[0]?.viewCount || 0;
      const outlierRatio = Number((bestVideoViews / avgViewsPerVideo).toFixed(2));

      // Fórmulas exatas mapeadas do vídeo #09 (IXkUIPsv1UA)
      const tags: NicheTag[] = [];
      if (daysActive < 15 && totalViews > 100_000) tags.push('explodindo');
      if (daysActive < 15 && totalViews >= 50_000 && totalViews <= 100_000) tags.push('subindo');
      if (daysActive >= 15 && daysActive <= 60 && totalViews > 500_000) tags.push('alta_tracao');
      if (daysActive >= 15 && daysActive <= 60 && totalViews >= 100_000 && totalViews <= 500_000) tags.push('potencial');
      if (daysActive > 60 && daysActive <= 90 && totalViews > 200_000) tags.push('tracao');
      if (daysActive >= 90 && daysActive <= 180) tags.push('idade_3_6m');
      if (daysActive > 180 && daysActive <= 365) tags.push('idade_6_12m');
      if (outlierRatio >= 5 && videoCount >= 8 && bestVideoViews >= 50_000) tags.push('outlier');
      if (daysActive <= 365) tags.push('novo');

      const prev = existingMap.get(ch.id);
      const mergedTop = [...chVideos.map((v) => ({
        videoId: v.videoId,
        title: v.title,
        thumbnailUrl: v.thumbnailUrl,
        viewCount: v.viewCount,
        url: v.url,
      })), ...(prev?.topVideos || [])]
        .filter((v, idx, arr) => arr.findIndex((x) => x.videoId === v.videoId) === idx)
        .sort((a, b) => b.viewCount - a.viewCount)
        .slice(0, 3);

      existingMap.set(ch.id, {
        channelId: ch.id,
        title: ch.snippet?.title || chVideos[0]?.channelTitle || ch.id,
        avatarUrl: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url || '',
        niche: params.query.trim() || prev?.niche || 'Geral',
        language: params.relevanceLanguage || ch.snippet?.defaultLanguage || prev?.language || 'pt',
        publishedAt,
        subscriberCount,
        totalViews,
        videoCount,
        videosPerMonth,
        viewsPerMonth,
        outlierRatio,
        topVideos: mergedTop,
        tags,
        favorite: prev?.favorite || false,
        addedAt: prev?.addedAt || nowIso,
        updatedAt: nowIso,
      });
    }

    data.catalog = Array.from(existingMap.values()).sort((a, b) => b.outlierRatio - a.outlierRatio);
    this.writeStorage(data);
    return data.catalog;
  }
}
