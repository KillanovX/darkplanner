import {
  AppSettings,
  ChannelRecord,
  DarkPlannerAPI,
  FavoriteVideoRecord,
  NicheChannelCard,
  NicheSearchParams,
  OutlierVideoResult,
  SavedNicheIdea,
  SkillRecord,
  StudioProject,
  StudioSnapshot,
  TrackedRssChannel,
} from '../types';
import { classifyChannelTags } from './nicheClassifier';
import { buildDemoNicheCatalog } from './nicheSeed';

const KEYS = {
  settings: 'dp3_settings',
  channels: 'dp3_channels',
  rss: 'dp3_rss',
  ideas: 'dp3_ideas',
  catalog: 'dp3_catalog',
  favVideos: 'dp3_fav_videos',
  demoDismissed: 'dp3_demo_dismissed',
  skills: 'dp3_skills',
  projects: 'dp3_projects',
};

function normalizeWebChannel(ch: Partial<NicheChannelCard> & { channelId: string }): NicheChannelCard {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const publishedAt = ch.publishedAt || nowIso;
  const daysActive = Math.max(1, (nowMs - (Date.parse(publishedAt) || nowMs)) / 86_400_000);
  const totalViews = Number(ch.totalViews || 0);
  const videoCount = Math.max(1, Number(ch.videoCount || 1));
  const topVideos = ch.topVideos || [];
  const bestVideoViews = topVideos.reduce((m, v) => Math.max(m, v.viewCount || 0), 0);
  const monetized = Boolean(ch.monetized);
  const { tags, outlierRatio } = classifyChannelTags({
    daysActive,
    totalViews,
    videoCount,
    bestVideoViews,
    monetized,
  });

  return {
    channelId: ch.channelId,
    title: ch.title || ch.channelId,
    avatarUrl: ch.avatarUrl || '',
    category: ch.category || 'Documentary',
    niche: ch.niche || 'Geral',
    language: ch.language || 'pt',
    publishedAt,
    subscriberCount: Number(ch.subscriberCount || 0),
    totalViews,
    videoCount,
    videosPerMonth: Number(ch.videosPerMonth || 0),
    viewsPerMonth: Number(ch.viewsPerMonth || 0),
    outlierRatio: bestVideoViews > 0 ? outlierRatio : Number(ch.outlierRatio || 0),
    monetized,
    facelessPct: typeof ch.facelessPct === 'number' ? ch.facelessPct : 75,
    isDemo: ch.isDemo,
    topVideos,
    tags,
    favorite: Boolean(ch.favorite),
    addedAt: ch.addedAt || nowIso,
    updatedAt: ch.updatedAt || nowIso,
  };
}

function readWebCatalog(): NicheChannelCard[] {
  const raw = localStorage.getItem(KEYS.catalog);
  if (raw === null && localStorage.getItem(KEYS.demoDismissed) !== '1') {
    const seed = buildDemoNicheCatalog();
    writeJson(KEYS.catalog, seed);
    return seed;
  }
  const parsed = readJson<NicheChannelCard[]>(KEYS.catalog, []);
  return parsed.filter((c) => Boolean(c?.channelId)).map(normalizeWebChannel);
}

async function fetchYouTubeOutliersWeb(
  params: NicheSearchParams,
  apiKey: string,
  defaultRpmUsd: number
): Promise<OutlierVideoResult[]> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Configure sua chave gratuita da YouTube Data API v3 em Configurações para descobrir canais reais.');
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
  if (params.relevanceLanguage) searchUrl.searchParams.set('relevanceLanguage', params.relevanceLanguage.split('-')[0]);
  if (params.videoDuration && params.videoDuration !== 'any') {
    searchUrl.searchParams.set('videoDuration', params.videoDuration);
  }

  const searchRes = await fetch(searchUrl.toString());
  if (!searchRes.ok) {
    throw new Error(`YouTube API (${searchRes.status}): ${(await searchRes.text()).slice(0, 220)}`);
  }
  const searchJson = (await searchRes.json()) as {
    items?: Array<{ id?: { videoId?: string } }>;
  };
  const videoIds = (searchJson.items || []).map((i) => i.id?.videoId).filter((id): id is string => Boolean(id));
  if (videoIds.length === 0) return [];

  const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
  videosUrl.searchParams.set('part', 'snippet,statistics');
  videosUrl.searchParams.set('id', videoIds.join(','));
  videosUrl.searchParams.set('key', key);
  const videosRes = await fetch(videosUrl.toString());
  if (!videosRes.ok) throw new Error(`Falha ao buscar vídeos (${videosRes.status}).`);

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
    }>;
  };
  const items = videosJson.items || [];
  const nowMs = Date.now();

  return items.map((v) => {
    const viewCount = Number(v.statistics?.viewCount || 0);
    const likeCount = Number(v.statistics?.likeCount || 0);
    const commentCount = Number(v.statistics?.commentCount || 0);
    const hours = Math.max((nowMs - (Date.parse(v.snippet.publishedAt) || nowMs)) / 3_600_000, 1);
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
      subscriberCount: 0,
      outlierScore: Number((viewCount / 1000).toFixed(2)),
      viewsPerHour: Math.round(viewCount / hours),
      engagementRate: viewCount > 0 ? Number((((likeCount + commentCount) / viewCount) * 100).toFixed(2)) : 0,
      estimatedRpmUsd: defaultRpmUsd,
      estimatedRevenueUsd: Number(((viewCount / 1000) * defaultRpmUsd).toFixed(2)),
      url: `https://www.youtube.com/watch?v=${v.id}`,
    };
  });
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function isWebPreviewMode(): boolean {
  return typeof window !== 'undefined' && Boolean((window as unknown as { __dpWebPreview?: boolean }).__dpWebPreview);
}

/**
 * Fallback leve em localStorage quando o usuário abre http://localhost:5173/ no navegador
 * comum (fora da janela do Electron), evitando tela preta por `window.darkplanner` indefinido.
 */
export function installWebFallbackIfNeeded(): void {
  if (typeof window === 'undefined' || window.darkplanner) return;

  (window as unknown as { __dpWebPreview?: boolean }).__dpWebPreview = true;

  const defaultSettings: AppSettings = {
    workspaceRoot: 'Modo Navegador (localStorage)',
    youtubeApiKey: '',
    capcutDraftsDir: 'Disponível apenas no app Electron',
    defaultRpmUsd: 4.5,
    ffmpegCustomPath: '',
  };

  const fallbackApi: DarkPlannerAPI = {
    getSettings: async () => ({ ...defaultSettings, ...readJson<Partial<AppSettings>>(KEYS.settings, {}) }),
    saveSettings: async (patch) => {
      const next = { ...defaultSettings, ...readJson<Partial<AppSettings>>(KEYS.settings, {}), ...patch };
      writeJson(KEYS.settings, next);
      return next;
    },
    getFfmpegStatus: async () => ({ available: false, ffmpegPath: null, ffprobePath: null, version: null }),
    selectFolder: async () => null,
    selectFiles: async () => [],
    openPath: async () => {},
    openExternal: async (url) => {
      window.open(url, '_blank', 'noopener,noreferrer');
    },
    mediaToUrl: (filePath) => filePath,

    listChannels: async () => readJson<ChannelRecord[]>(KEYS.channels, []),
    createChannel: async (input) => {
      const list = readJson<ChannelRecord[]>(KEYS.channels, []);
      const now = new Date().toISOString();
      const ch: ChannelRecord = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        niche: input.niche.trim() || 'Geral',
        language: input.language || 'pt-BR',
        folderPath: input.folderPath || `/canais/${input.name.toLowerCase().replace(/\s+/g, '-')}`,
        editStyle: {
          aspectRatio: input.aspectRatio || '16:9',
          fps: 30,
          kenBurnsIntensity: 'suave',
          defaultTransition: 'fade',
          highlightPreset: 'editorial',
          fontFamily: 'Inter',
          accentColor: '#7C5CFF',
          notes: 'Modo Preview Web',
        },
        videos: [],
        createdAt: now,
        updatedAt: now,
      };
      list.unshift(ch);
      writeJson(KEYS.channels, list);
      return ch;
    },
    deleteChannel: async (channelId) => {
      const list = readJson<ChannelRecord[]>(KEYS.channels, []).filter((c) => c.id !== channelId);
      writeJson(KEYS.channels, list);
    },
    addVideosBatch: async (channelId, titles) => {
      const list = readJson<ChannelRecord[]>(KEYS.channels, []);
      const ch = list.find((c) => c.id === channelId);
      if (!ch) throw new Error('Canal não encontrado');
      const now = new Date().toISOString();
      let order = ch.videos.reduce((m, v) => Math.max(m, v.order), 0);
      for (const title of titles.map((t) => t.trim()).filter(Boolean)) {
        order += 1;
        ch.videos.push({
          id: crypto.randomUUID(),
          slug: `${String(order).padStart(2, '0')}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`,
          order,
          title,
          stage: 'ideia',
          folderPath: `${ch.folderPath}/videos/${order}`,
          createdAt: now,
          updatedAt: now,
        });
      }
      ch.updatedAt = now;
      writeJson(KEYS.channels, list);
      return ch;
    },
    updateVideo: async (channelId, videoId, patch) => {
      const list = readJson<ChannelRecord[]>(KEYS.channels, []);
      const ch = list.find((c) => c.id === channelId);
      if (!ch) throw new Error('Canal não encontrado');
      ch.videos = ch.videos.map((v) => (v.id === videoId ? { ...v, ...patch, updatedAt: new Date().toISOString() } : v));
      writeJson(KEYS.channels, list);
      return ch;
    },
    updateChannelEditStyle: async (channelId, patch) => {
      const list = readJson<ChannelRecord[]>(KEYS.channels, []);
      const ch = list.find((c) => c.id === channelId);
      if (!ch) throw new Error('Canal não encontrado');
      ch.editStyle = { ...ch.editStyle, ...patch };
      writeJson(KEYS.channels, list);
      return ch;
    },
    addChannelShortcut: async (channelId, name, url) => {
      const list = readJson<ChannelRecord[]>(KEYS.channels, []);
      const ch = list.find((c) => c.id === channelId);
      if (!ch) throw new Error('Canal não encontrado');
      ch.shortcuts = [...(ch.shortcuts || []), { id: crypto.randomUUID(), name, url }];
      writeJson(KEYS.channels, list);
      return ch;
    },
    removeChannelShortcut: async (channelId, shortcutId) => {
      const list = readJson<ChannelRecord[]>(KEYS.channels, []);
      const ch = list.find((c) => c.id === channelId);
      if (!ch) throw new Error('Canal não encontrado');
      ch.shortcuts = (ch.shortcuts || []).filter((s) => s.id !== shortcutId);
      writeJson(KEYS.channels, list);
      return ch;
    },
    readVideoScript: async (_channelId, videoId) => localStorage.getItem(`dp3_script_${videoId}`) || '',
    saveVideoScript: async (_channelId, videoId, content) => {
      localStorage.setItem(`dp3_script_${videoId}`, content);
    },

    searchYouTubeOutliers: async (params) => {
      const cfg = { ...defaultSettings, ...readJson<Partial<AppSettings>>(KEYS.settings, {}) };
      return fetchYouTubeOutliersWeb(params, cfg.youtubeApiKey, cfg.defaultRpmUsd);
    },
    listTrackedRss: async () => readJson<TrackedRssChannel[]>(KEYS.rss, []),
    addTrackedRss: async (input) => {
      const list = readJson<TrackedRssChannel[]>(KEYS.rss, []);
      list.unshift({
        channelId: input.channelIdOrUrl.trim(),
        name: input.name.trim() || input.channelIdOrUrl.trim(),
        niche: input.niche.trim() || 'Geral',
        addedAt: new Date().toISOString(),
      });
      writeJson(KEYS.rss, list);
      return list;
    },
    removeTrackedRss: async (channelId) => {
      const list = readJson<TrackedRssChannel[]>(KEYS.rss, []).filter((c) => c.channelId !== channelId);
      writeJson(KEYS.rss, list);
      return list;
    },
    fetchRssVideos: async () => {
      throw new Error('Feed RSS do YouTube requer abrir o app pela janela do Electron (CORS bloqueado no navegador).');
    },
    listSavedIdeas: async () => readJson<SavedNicheIdea[]>(KEYS.ideas, []),
    saveNicheIdea: async (idea) => {
      const list = readJson<SavedNicheIdea[]>(KEYS.ideas, []);
      list.unshift({ ...idea, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
      writeJson(KEYS.ideas, list);
      return list;
    },
    deleteNicheIdea: async (id) => {
      const list = readJson<SavedNicheIdea[]>(KEYS.ideas, []).filter((i) => i.id !== id);
      writeJson(KEYS.ideas, list);
      return list;
    },
    listNicheCatalog: async () => readWebCatalog(),
    discoverNicheChannels: async (params) => {
      const cfg = { ...defaultSettings, ...readJson<Partial<AppSettings>>(KEYS.settings, {}) };
      const videos = await fetchYouTubeOutliersWeb(params, cfg.youtubeApiKey, cfg.defaultRpmUsd);
      if (videos.length === 0) return readWebCatalog();

      const byChannel = new Map<string, OutlierVideoResult[]>();
      for (const v of videos) {
        const arr = byChannel.get(v.channelId) || [];
        arr.push(v);
        byChannel.set(v.channelId, arr);
      }

      const chUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
      chUrl.searchParams.set('part', 'snippet,statistics');
      chUrl.searchParams.set('id', Array.from(byChannel.keys()).join(','));
      chUrl.searchParams.set('key', cfg.youtubeApiKey.trim());
      const chRes = await fetch(chUrl.toString());
      if (!chRes.ok) throw new Error(`Falha ao consultar canais na YouTube API (${chRes.status}).`);
      const chJson = (await chRes.json()) as {
        items?: Array<{
          id: string;
          snippet?: {
            title?: string;
            publishedAt?: string;
            defaultLanguage?: string;
            thumbnails?: { default?: { url: string }; medium?: { url: string } };
          };
          statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string };
        }>;
      };

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const map = new Map(readWebCatalog().map((c) => [c.channelId, c]));

      for (const ch of chJson.items || []) {
        const chVideos = (byChannel.get(ch.id) || []).sort((a, b) => b.viewCount - a.viewCount);
        const subscriberCount = Number(ch.statistics?.subscriberCount || 0);
        const totalViews = Number(ch.statistics?.viewCount || 0);
        const videoCount = Math.max(1, Number(ch.statistics?.videoCount || chVideos.length || 1));
        const publishedAt = ch.snippet?.publishedAt || nowIso;
        const daysActive = Math.max(1, (nowMs - (Date.parse(publishedAt) || nowMs)) / 86_400_000);
        const monthsActive = Math.max(1, daysActive / 30.4375);
        const bestVideoViews = chVideos[0]?.viewCount || 0;
        const prev = map.get(ch.id);
        const monetized = prev?.monetized ?? false;
        const { tags, outlierRatio } = classifyChannelTags({
          daysActive,
          totalViews,
          videoCount,
          bestVideoViews,
          monetized,
        });

        const mergedTop = [
          ...chVideos.map((v) => ({
            videoId: v.videoId,
            title: v.title,
            thumbnailUrl: v.thumbnailUrl,
            viewCount: v.viewCount,
            url: v.url,
          })),
          ...(prev?.topVideos || []),
        ]
          .filter((v, idx, arr) => arr.findIndex((x) => x.videoId === v.videoId) === idx)
          .sort((a, b) => b.viewCount - a.viewCount)
          .slice(0, 3);

        map.set(ch.id, {
          channelId: ch.id,
          title: ch.snippet?.title || chVideos[0]?.channelTitle || ch.id,
          avatarUrl: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url || '',
          category: prev?.category || 'Documentary',
          niche: params.query.trim() || prev?.niche || 'Geral',
          language: params.relevanceLanguage || ch.snippet?.defaultLanguage || prev?.language || 'pt',
          publishedAt,
          subscriberCount,
          totalViews,
          videoCount,
          videosPerMonth: Number((videoCount / monthsActive).toFixed(1)),
          viewsPerMonth: Math.round(totalViews / monthsActive),
          outlierRatio,
          monetized,
          facelessPct: prev?.facelessPct ?? 75,
          isDemo: false,
          topVideos: mergedTop,
          tags,
          favorite: prev?.favorite || false,
          addedAt: prev?.addedAt || nowIso,
          updatedAt: nowIso,
        });
      }

      const next = Array.from(map.values()).sort((a, b) => b.outlierRatio - a.outlierRatio);
      writeJson(KEYS.catalog, next);
      return next;
    },
    toggleFavoriteNicheChannel: async (channelId) => {
      const list = readWebCatalog().map((c) => (c.channelId === channelId ? { ...c, favorite: !c.favorite } : c));
      writeJson(KEYS.catalog, list);
      return list;
    },
    toggleMonetizedNicheChannel: async (channelId) => {
      const list = readWebCatalog().map((c) =>
        c.channelId === channelId ? normalizeWebChannel({ ...c, monetized: !c.monetized }) : c
      );
      writeJson(KEYS.catalog, list);
      return list;
    },
    removeNicheCatalogChannel: async (channelId) => {
      const list = readWebCatalog().filter((c) => c.channelId !== channelId);
      writeJson(KEYS.catalog, list);
      return list;
    },
    clearDemoNicheCatalog: async () => {
      localStorage.setItem(KEYS.demoDismissed, '1');
      const list = readWebCatalog().filter((c) => !c.isDemo);
      writeJson(KEYS.catalog, list);
      return list;
    },
    importNicheCatalog: async (channels) => {
      const map = new Map(readWebCatalog().map((c) => [c.channelId, c]));
      for (const ch of channels) {
        if (!ch?.channelId) continue;
        map.set(ch.channelId, normalizeWebChannel({ ...map.get(ch.channelId), ...ch }));
      }
      const next = Array.from(map.values()).sort((a, b) => b.outlierRatio - a.outlierRatio);
      writeJson(KEYS.catalog, next);
      return next;
    },
    listFavoriteVideos: async () => readJson<FavoriteVideoRecord[]>(KEYS.favVideos, []),
    toggleFavoriteVideo: async (video) => {
      const list = readJson<FavoriteVideoRecord[]>(KEYS.favVideos, []);
      const exists = list.some((v) => v.videoId === video.videoId);
      const next = exists
        ? list.filter((v) => v.videoId !== video.videoId)
        : [{ ...video, savedAt: new Date().toISOString() }, ...list];
      writeJson(KEYS.favVideos, next);
      return next;
    },

    listSkills: async () => readJson<SkillRecord[]>(KEYS.skills, []),
    createSkill: async (input) => {
      const list = readJson<SkillRecord[]>(KEYS.skills, []);
      list.unshift({
        id: crypto.randomUUID(),
        title: input.title,
        category: input.category,
        badge: (input.badge || input.category).toUpperCase().slice(0, 14),
        description: input.description,
        content: input.content,
        favorite: false,
        copyCount: 0,
        builtIn: false,
        createdAt: new Date().toISOString(),
      });
      writeJson(KEYS.skills, list);
      return list;
    },
    toggleFavoriteSkill: async (id) => {
      const list = readJson<SkillRecord[]>(KEYS.skills, []).map((s) =>
        s.id === id ? { ...s, favorite: !s.favorite } : s
      );
      writeJson(KEYS.skills, list);
      return list;
    },
    incrementSkillCopy: async (id) => {
      const list = readJson<SkillRecord[]>(KEYS.skills, []).map((s) =>
        s.id === id ? { ...s, copyCount: s.copyCount + 1 } : s
      );
      writeJson(KEYS.skills, list);
      return list;
    },
    deleteSkill: async (id) => {
      const list = readJson<SkillRecord[]>(KEYS.skills, []).filter((s) => s.id !== id);
      writeJson(KEYS.skills, list);
      return list;
    },
    listTtsVoices: async () => [],
    generateTts: async () => {
      throw new Error('Geração de TTS offline/local disponível apenas na janela desktop do Electron.');
    },
    generateAmbientMusic: async () => {
      throw new Error('Síntese de trilha .WAV disponível apenas na janela desktop do Electron.');
    },
    listLogs: async () => [],
    clearLogs: async () => [],
    onLogsUpdate: () => () => {},

    listStudioProjects: async () =>
      readJson<StudioProject[]>(KEYS.projects, []).map((p) => ({
        id: p.id,
        name: p.name,
        channelId: p.channelId,
        videoSlug: p.videoSlug,
        aspectRatio: p.aspectRatio,
        fps: p.fps,
        durationSec: p.durationSec,
        clipCount: p.clips.length,
        updatedAt: p.updatedAt,
      })),
    createStudioProject: async (input) => {
      const list = readJson<StudioProject[]>(KEYS.projects, []);
      const aspectRatio = input.aspectRatio || '16:9';
      const now = new Date().toISOString();
      const proj: StudioProject = {
        id: crypto.randomUUID(),
        name: input.name,
        channelId: input.channelId,
        videoSlug: input.videoSlug,
        aspectRatio,
        fps: input.fps || 30,
        width: aspectRatio === '16:9' ? 1920 : 1080,
        height: aspectRatio === '16:9' ? 1080 : 1920,
        durationSec: 0,
        clipCount: 0,
        clips: [],
        createdAt: now,
        updatedAt: now,
      };
      list.unshift(proj);
      writeJson(KEYS.projects, list);
      return proj;
    },
    getStudioProject: async (projectId) => {
      const proj = readJson<StudioProject[]>(KEYS.projects, []).find((p) => p.id === projectId);
      if (!proj) throw new Error('Projeto não encontrado');
      return proj;
    },
    saveStudioProject: async (project) => {
      const list = readJson<StudioProject[]>(KEYS.projects, []).map((p) =>
        p.id === project.id ? { ...project, updatedAt: new Date().toISOString() } : p
      );
      writeJson(KEYS.projects, list);
      return project;
    },
    deleteStudioProject: async (projectId) => {
      const list = readJson<StudioProject[]>(KEYS.projects, []).filter((p) => p.id !== projectId);
      writeJson(KEYS.projects, list);
    },
    probeMedia: async () => ({ durationSec: 5, mediaKind: 'image' }),
    createStudioSnapshot: async (): Promise<StudioSnapshot[]> => [],
    listStudioSnapshots: async (): Promise<StudioSnapshot[]> => [],
    restoreStudioSnapshot: async (projectId) => fallbackApi.getStudioProject(projectId),

    listExportJobs: async () => [],
    exportMp4: async () => {
      throw new Error('Exportação FFmpeg MP4 disponível apenas na janela desktop do Electron.');
    },
    exportCapCut: async () => {
      throw new Error('Exportação CapCut Draft disponível apenas na janela desktop do Electron.');
    },
    cancelExportJob: async () => {},
    clearDoneExports: async () => [],
    onExportUpdate: () => () => {},
  };

  window.darkplanner = fallbackApi;
}
