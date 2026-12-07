import {
  AppSettings,
  ChannelRecord,
  DarkPlannerAPI,
  NicheChannelCard,
  SavedNicheIdea,
  SkillRecord,
  StudioProject,
  StudioSnapshot,
  TrackedRssChannel,
} from '../types';

const KEYS = {
  settings: 'dp3_settings',
  channels: 'dp3_channels',
  rss: 'dp3_rss',
  ideas: 'dp3_ideas',
  catalog: 'dp3_catalog',
  skills: 'dp3_skills',
  projects: 'dp3_projects',
};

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

    searchYouTubeOutliers: async () => {
      throw new Error('Busca YouTube API requer abrir o app pela janela do Electron (npm run dev).');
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
    listNicheCatalog: async () => readJson<NicheChannelCard[]>(KEYS.catalog, []),
    discoverNicheChannels: async () => {
      throw new Error('Descoberta via YouTube API requer abrir o app desktop Electron (npm.cmd run dev).');
    },
    toggleFavoriteNicheChannel: async (channelId) => {
      const list = readJson<NicheChannelCard[]>(KEYS.catalog, []).map((c) =>
        c.channelId === channelId ? { ...c, favorite: !c.favorite } : c
      );
      writeJson(KEYS.catalog, list);
      return list;
    },
    removeNicheCatalogChannel: async (channelId) => {
      const list = readJson<NicheChannelCard[]>(KEYS.catalog, []).filter((c) => c.channelId !== channelId);
      writeJson(KEYS.catalog, list);
      return list;
    },
    importNicheCatalog: async (channels) => {
      writeJson(KEYS.catalog, channels);
      return channels;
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
