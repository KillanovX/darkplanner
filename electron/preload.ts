import { contextBridge, ipcRenderer } from 'electron';

const api = {
  // System & Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch: unknown) => ipcRenderer.invoke('settings:save', patch),
  getFfmpegStatus: () => ipcRenderer.invoke('ffmpeg:status'),
  selectFolder: (title?: string) => ipcRenderer.invoke('dialog:select-folder', title),
  selectFiles: (filters?: { name: string; extensions: string[] }[]) => ipcRenderer.invoke('dialog:select-files', filters),
  openPath: (targetPath: string) => ipcRenderer.invoke('shell:open-path', targetPath),
  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  mediaToUrl: (filePath: string) => `dp-media://file?path=${encodeURIComponent(filePath)}`,

  // Bloco A: Channels
  listChannels: () => ipcRenderer.invoke('channels:list'),
  createChannel: (input: unknown) => ipcRenderer.invoke('channels:create', input),
  deleteChannel: (channelId: string) => ipcRenderer.invoke('channels:delete', channelId),
  addVideosBatch: (channelId: string, titles: string[]) => ipcRenderer.invoke('channels:add-videos', channelId, titles),
  updateVideo: (channelId: string, videoId: string, patch: unknown) =>
    ipcRenderer.invoke('channels:update-video', channelId, videoId, patch),
  updateChannelEditStyle: (channelId: string, patch: unknown) =>
    ipcRenderer.invoke('channels:update-style', channelId, patch),
  addChannelShortcut: (channelId: string, name: string, url: string) =>
    ipcRenderer.invoke('channels:shortcut-add', channelId, name, url),
  removeChannelShortcut: (channelId: string, shortcutId: string) =>
    ipcRenderer.invoke('channels:shortcut-remove', channelId, shortcutId),
  readVideoScript: (channelId: string, videoId: string) =>
    ipcRenderer.invoke('channels:script-read', channelId, videoId),
  saveVideoScript: (channelId: string, videoId: string, content: string) =>
    ipcRenderer.invoke('channels:script-save', channelId, videoId, content),

  // Niche Finder
  searchYouTubeOutliers: (params: unknown) => ipcRenderer.invoke('niche:search', params),
  listTrackedRss: () => ipcRenderer.invoke('niche:rss-list'),
  addTrackedRss: (input: unknown) => ipcRenderer.invoke('niche:rss-add', input),
  removeTrackedRss: (channelId: string) => ipcRenderer.invoke('niche:rss-remove', channelId),
  fetchRssVideos: (channelId: string) => ipcRenderer.invoke('niche:rss-fetch', channelId),
  listSavedIdeas: () => ipcRenderer.invoke('niche:ideas-list'),
  saveNicheIdea: (idea: unknown) => ipcRenderer.invoke('niche:ideas-save', idea),
  deleteNicheIdea: (id: string) => ipcRenderer.invoke('niche:ideas-delete', id),
  listNicheCatalog: () => ipcRenderer.invoke('niche:catalog-list'),
  discoverNicheChannels: (params: unknown) => ipcRenderer.invoke('niche:catalog-discover', params),
  toggleFavoriteNicheChannel: (channelId: string) => ipcRenderer.invoke('niche:catalog-favorite', channelId),
  toggleMonetizedNicheChannel: (channelId: string) => ipcRenderer.invoke('niche:catalog-monetized', channelId),
  removeNicheCatalogChannel: (channelId: string) => ipcRenderer.invoke('niche:catalog-remove', channelId),
  clearDemoNicheCatalog: () => ipcRenderer.invoke('niche:catalog-clear-demo'),
  importNicheCatalog: (channels: unknown[]) => ipcRenderer.invoke('niche:catalog-import', channels),
  listFavoriteVideos: () => ipcRenderer.invoke('niche:fav-videos-list'),
  toggleFavoriteVideo: (video: unknown) => ipcRenderer.invoke('niche:fav-videos-toggle', video),

  // Biblioteca de Skills
  listSkills: () => ipcRenderer.invoke('skills:list'),
  createSkill: (input: unknown) => ipcRenderer.invoke('skills:create', input),
  toggleFavoriteSkill: (id: string) => ipcRenderer.invoke('skills:favorite', id),
  incrementSkillCopy: (id: string) => ipcRenderer.invoke('skills:copy', id),
  deleteSkill: (id: string) => ipcRenderer.invoke('skills:delete', id),

  // Text to Speech
  listTtsVoices: () => ipcRenderer.invoke('tts:voices'),
  generateTts: (req: unknown) => ipcRenderer.invoke('tts:generate', req),

  // Música Ambiente + Logs
  generateAmbientMusic: (req: unknown) => ipcRenderer.invoke('music:generate', req),
  listLogs: () => ipcRenderer.invoke('logs:list'),
  clearLogs: () => ipcRenderer.invoke('logs:clear'),
  onLogsUpdate: (cb: (entries: unknown[]) => void) => {
    const listener = (_e: unknown, entries: unknown[]) => cb(entries);
    ipcRenderer.on('logs:update', listener);
    return () => ipcRenderer.removeListener('logs:update', listener);
  },

  // Bloco B: Studio
  listStudioProjects: () => ipcRenderer.invoke('studio:list'),
  createStudioProject: (input: unknown) => ipcRenderer.invoke('studio:create', input),
  getStudioProject: (projectId: string) => ipcRenderer.invoke('studio:get', projectId),
  saveStudioProject: (project: unknown) => ipcRenderer.invoke('studio:save', project),
  deleteStudioProject: (projectId: string) => ipcRenderer.invoke('studio:delete', projectId),
  probeMedia: (filePath: string) => ipcRenderer.invoke('studio:probe', filePath),
  createStudioSnapshot: (projectId: string, label: string) => ipcRenderer.invoke('studio:snap-create', projectId, label),
  listStudioSnapshots: (projectId: string) => ipcRenderer.invoke('studio:snap-list', projectId),
  restoreStudioSnapshot: (projectId: string, snapshotId: string) =>
    ipcRenderer.invoke('studio:snap-restore', projectId, snapshotId),

  // Export Queue
  listExportJobs: () => ipcRenderer.invoke('export:list'),
  exportMp4: (projectId: string, outputPath?: string) => ipcRenderer.invoke('export:mp4', projectId, outputPath),
  exportCapCut: (projectId: string, targetDir?: string) => ipcRenderer.invoke('export:capcut', projectId, targetDir),
  cancelExportJob: (jobId: string) => ipcRenderer.invoke('export:cancel', jobId),
  clearDoneExports: () => ipcRenderer.invoke('export:clear-done'),
  onExportUpdate: (cb: (jobs: unknown[]) => void) => {
    const listener = (_e: unknown, jobs: unknown[]) => cb(jobs);
    ipcRenderer.on('export:update', listener);
    return () => ipcRenderer.removeListener('export:update', listener);
  },
};

contextBridge.exposeInMainWorld('darkplanner', api);
