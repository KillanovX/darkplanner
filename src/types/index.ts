export type VideoStage = 'ideia' | 'roteiro' | 'narracao' | 'midia' | 'edicao' | 'exportado';

export type AspectRatio = '16:9' | '9:16' | '1:1';
export type TextCase = 'normal' | 'upper' | 'lower' | 'title';
export type AmbientMood = 'dark-drone' | 'suspense' | 'doc-calmo' | 'misterio';

export interface AmbientMusicRequest {
  title?: string;
  mood: AmbientMood;
  durationSec: number;
}

export interface AmbientMusicResult {
  audioPath: string;
  durationSec: number;
  mood: AmbientMood;
  name: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  source: string;
  message: string;
}

export interface ChannelShortcut {
  id: string;
  name: string;
  url: string;
}

export interface ChannelEditStyle {
  aspectRatio: AspectRatio;
  fps: 24 | 30 | 60;
  kenBurnsIntensity: 'suave' | 'medio' | 'intenso';
  defaultTransition: 'none' | 'fade' | 'dissolve' | 'wipe';
  highlightPreset: string;
  fontFamily: string;
  accentColor: string;
  officialVoice?: string;
  notes: string;
}

export interface ChannelVideo {
  id: string;
  slug: string;
  order: number;
  title: string;
  stage: VideoStage;
  folderPath: string;
  studioProjectId?: string;
  scriptPath?: string;
  narrationPath?: string;
  exportPath?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelRecord {
  id: string;
  name: string;
  niche: string;
  language: string;
  folderPath: string;
  editStyle: ChannelEditStyle;
  shortcuts?: ChannelShortcut[];
  videos: ChannelVideo[];
  createdAt: string;
  updatedAt: string;
}

// ─── Niche Finder ────────────────────────────────────────────────────────────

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
  outlierScore: number; // views / max(subscribers, 100)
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
  | 'monetizado_3_6m'
  | 'monetizado_6_12m'
  | 'outlier'
  | 'novo';

export interface NicheChannelCard {
  channelId: string;
  title: string;
  avatarUrl: string;
  category: string;
  niche: string;
  language: string;
  publishedAt: string;
  subscriberCount: number;
  totalViews: number;
  videoCount: number;
  videosPerMonth: number;
  viewsPerMonth: number;
  outlierRatio: number;
  monetized: boolean;
  facelessPct: number;
  isDemo?: boolean;
  topVideos: NicheChannelTopVideo[];
  tags: NicheTag[];
  favorite: boolean;
  addedAt: string;
  updatedAt: string;
}

export interface FavoriteVideoRecord {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  viewCount: number;
  url: string;
  channelId: string;
  channelTitle: string;
  niche: string;
  savedAt: string;
}

export interface SkillRecord {
  id: string;
  title: string;
  category: 'Estilos' | 'Prompts SRT' | 'Roteiro' | 'Personagens' | 'Direção' | 'Personalizada';
  badge: string;
  description: string;
  content: string;
  favorite: boolean;
  copyCount: number;
  builtIn: boolean;
  createdAt: string;
}

export interface TtsGenerateRequest {
  text: string;
  title?: string;
  provider: 'windows-offline' | 'openai';
  voice?: string;
  rate?: number;
  openaiApiKey?: string;
}

export interface TtsGenerateResult {
  audioPath: string;
  srtPath: string;
  srtContent: string;
  durationSec: number;
  provider: 'windows-offline' | 'openai';
}

// ─── Studio Visual ───────────────────────────────────────────────────────────

export type TrackKind = 'video' | 'text' | 'narration' | 'music';
export type KenBurnsMode = 'none' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';
export type TransitionKind = 'none' | 'fade' | 'dissolve' | 'wipe';
export type StudioLook = 'neutro' | 'cinema-sombrio' | 'doc-quente' | 'noir' | 'arquivo-vintage';
export type StudioPlanStepId = 'narracao' | 'sincronia' | 'direcao' | 'destaques' | 'conferencia' | 'export';

export interface StudioProjectConfig {
  look: StudioLook;
  intensity: number;
  accentColor?: string;
  karaokeCaptions?: boolean;
  watermarkText?: string;
  watermarkOpacity?: number;
  exportResolution?: '720p' | '1080p';
  exportCpuProfile?: 'leve' | 'equilibrado' | 'maximo';
  mutedTracks: TrackKind[];
  planSteps: Record<StudioPlanStepId, boolean>;
}

export interface StudioClip {
  id: string;
  track: TrackKind;
  name: string;
  startSec: number;
  durationSec: number;
  sourcePath?: string;
  mediaKind?: 'image' | 'video' | 'audio' | 'text';
  trimStartSec?: number;
  volume?: number; // 0..2
  kenBurns?: KenBurnsMode;
  transitionIn?: TransitionKind;
  transitionDurationSec?: number;
  // Texto / Destaque
  text?: string;
  textPreset?: 'editorial' | 'impacto' | 'citacao' | 'selo' | 'lower-third';
  textCase?: TextCase;
  fontSize?: number;
  textColor?: string;
  bgColor?: string;
  positionY?: number; // 0..100 (%)
}

export interface StudioProjectSummary {
  id: string;
  name: string;
  channelId?: string;
  videoSlug?: string;
  aspectRatio: AspectRatio;
  fps: 24 | 30 | 60;
  durationSec: number;
  clipCount: number;
  updatedAt: string;
}

export interface StudioProject extends StudioProjectSummary {
  width: number;
  height: number;
  clips: StudioClip[];
  config?: StudioProjectConfig;
  createdAt: string;
}

export interface StudioSnapshot {
  id: string;
  label: string;
  createdAt: string;
  clipCount: number;
}

// ─── Export Queue ────────────────────────────────────────────────────────────

export type ExportFormat = 'mp4' | 'capcut';
export type ExportStatus = 'queued' | 'running' | 'done' | 'error' | 'cancelled';

export interface ExportJob {
  id: string;
  projectId: string;
  projectName: string;
  format: ExportFormat;
  outputPath: string;
  status: ExportStatus;
  progress: number; // 0..100
  message?: string;
  error?: string;
  createdAt: string;
  finishedAt?: string;
}

// ─── Settings & Environment ──────────────────────────────────────────────────

export interface AppSettings {
  workspaceRoot: string;
  youtubeApiKey: string;
  capcutDraftsDir: string;
  defaultRpmUsd: number;
  ffmpegCustomPath: string;
}

export interface FfmpegStatus {
  available: boolean;
  ffmpegPath: string | null;
  ffprobePath: string | null;
  version: string | null;
}

// ─── Electron Bridge ─────────────────────────────────────────────────────────

export interface DarkPlannerAPI {
  // System & Settings
  getSettings: () => Promise<AppSettings>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  getFfmpegStatus: () => Promise<FfmpegStatus>;
  selectFolder: (title?: string) => Promise<string | null>;
  selectFiles: (filters?: { name: string; extensions: string[] }[]) => Promise<string[]>;
  openPath: (targetPath: string) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  mediaToUrl: (filePath: string) => string;

  // Bloco A: Channels
  listChannels: () => Promise<ChannelRecord[]>;
  createChannel: (input: {
    name: string;
    niche: string;
    language?: string;
    folderPath?: string;
    aspectRatio?: AspectRatio;
  }) => Promise<ChannelRecord>;
  deleteChannel: (channelId: string) => Promise<void>;
  addVideosBatch: (channelId: string, titles: string[]) => Promise<ChannelRecord>;
  updateVideo: (
    channelId: string,
    videoId: string,
    patch: Partial<Pick<ChannelVideo, 'title' | 'stage' | 'notes' | 'studioProjectId' | 'scriptPath' | 'narrationPath' | 'exportPath'>>
  ) => Promise<ChannelRecord>;
  updateChannelEditStyle: (channelId: string, patch: Partial<ChannelEditStyle>) => Promise<ChannelRecord>;
  addChannelShortcut: (channelId: string, name: string, url: string) => Promise<ChannelRecord>;
  removeChannelShortcut: (channelId: string, shortcutId: string) => Promise<ChannelRecord>;
  readVideoScript: (channelId: string, videoId: string) => Promise<string>;
  saveVideoScript: (channelId: string, videoId: string, content: string) => Promise<void>;

  // Niche Finder
  searchYouTubeOutliers: (params: NicheSearchParams) => Promise<OutlierVideoResult[]>;
  listTrackedRss: () => Promise<TrackedRssChannel[]>;
  addTrackedRss: (input: { channelIdOrUrl: string; name: string; niche: string }) => Promise<TrackedRssChannel[]>;
  removeTrackedRss: (channelId: string) => Promise<TrackedRssChannel[]>;
  fetchRssVideos: (channelId: string) => Promise<RssFeedVideo[]>;
  listSavedIdeas: () => Promise<SavedNicheIdea[]>;
  saveNicheIdea: (idea: Omit<SavedNicheIdea, 'id' | 'createdAt'>) => Promise<SavedNicheIdea[]>;
  deleteNicheIdea: (id: string) => Promise<SavedNicheIdea[]>;
  listNicheCatalog: () => Promise<NicheChannelCard[]>;
  discoverNicheChannels: (params: NicheSearchParams) => Promise<NicheChannelCard[]>;
  toggleFavoriteNicheChannel: (channelId: string) => Promise<NicheChannelCard[]>;
  toggleMonetizedNicheChannel: (channelId: string) => Promise<NicheChannelCard[]>;
  removeNicheCatalogChannel: (channelId: string) => Promise<NicheChannelCard[]>;
  clearDemoNicheCatalog: () => Promise<NicheChannelCard[]>;
  importNicheCatalog: (channels: NicheChannelCard[]) => Promise<NicheChannelCard[]>;
  listFavoriteVideos: () => Promise<FavoriteVideoRecord[]>;
  toggleFavoriteVideo: (video: Omit<FavoriteVideoRecord, 'savedAt'>) => Promise<FavoriteVideoRecord[]>;

  // Biblioteca de Skills
  listSkills: () => Promise<SkillRecord[]>;
  createSkill: (input: {
    title: string;
    category: SkillRecord['category'];
    badge?: string;
    description: string;
    content: string;
  }) => Promise<SkillRecord[]>;
  toggleFavoriteSkill: (id: string) => Promise<SkillRecord[]>;
  incrementSkillCopy: (id: string) => Promise<SkillRecord[]>;
  deleteSkill: (id: string) => Promise<SkillRecord[]>;

  // Text to Speech
  listTtsVoices: () => Promise<string[]>;
  generateTts: (req: TtsGenerateRequest) => Promise<TtsGenerateResult>;

  // Música Ambiente + Logs
  generateAmbientMusic: (req: AmbientMusicRequest) => Promise<AmbientMusicResult>;
  listLogs: () => Promise<LogEntry[]>;
  clearLogs: () => Promise<LogEntry[]>;
  onLogsUpdate: (cb: (entries: LogEntry[]) => void) => () => void;

  // Bloco B: Studio
  listStudioProjects: () => Promise<StudioProjectSummary[]>;
  createStudioProject: (input: {
    name: string;
    aspectRatio?: AspectRatio;
    fps?: 24 | 30 | 60;
    channelId?: string;
    videoSlug?: string;
  }) => Promise<StudioProject>;
  getStudioProject: (projectId: string) => Promise<StudioProject>;
  saveStudioProject: (project: StudioProject) => Promise<StudioProject>;
  deleteStudioProject: (projectId: string) => Promise<void>;
  probeMedia: (filePath: string) => Promise<{ durationSec: number; width?: number; height?: number; mediaKind: 'image' | 'video' | 'audio' }>;
  createStudioSnapshot: (projectId: string, label: string) => Promise<StudioSnapshot[]>;
  listStudioSnapshots: (projectId: string) => Promise<StudioSnapshot[]>;
  restoreStudioSnapshot: (projectId: string, snapshotId: string) => Promise<StudioProject>;

  // Export Queue
  listExportJobs: () => Promise<ExportJob[]>;
  exportMp4: (projectId: string, outputPath?: string) => Promise<ExportJob>;
  exportCapCut: (projectId: string, targetDir?: string) => Promise<ExportJob>;
  cancelExportJob: (jobId: string) => Promise<void>;
  clearDoneExports: () => Promise<ExportJob[]>;
  onExportUpdate: (cb: (jobs: ExportJob[]) => void) => () => void;
}

declare global {
  interface Window {
    darkplanner: DarkPlannerAPI;
  }
}
