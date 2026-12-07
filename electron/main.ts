import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { v4 as uuidv4 } from 'uuid';
import { SettingsStore, AppSettings } from './services/settingsStore';
import { ChannelStore, ChannelEditStyle, ChannelVideo } from './services/channelStore';
import {
  NicheService,
  NicheSearchParams,
  SavedNicheIdea,
  NicheChannelCard,
  FavoriteVideoRecord,
} from './services/nicheService';
import { SkillsStore, SkillRecord } from './services/skillsStore';
import { StudioStore, StudioProject } from './services/studioStore';
import { FfmpegService } from './services/ffmpegService';
import { TtsService, TtsGenerateRequest } from './services/ttsService';
import { AmbientMusicService, AmbientMusicRequest } from './services/ambientMusicService';
import { LogStore } from './services/logStore';
import { buildCapCutDraftFiles } from './services/capcutExporter';

interface ExportJob {
  id: string;
  projectId: string;
  projectName: string;
  format: 'mp4' | 'capcut';
  outputPath: string;
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  progress: number;
  message?: string;
  error?: string;
  createdAt: string;
  finishedAt?: string;
}

// Isola userData da v3 para não colidir com o cache do Dark Planner v2.1.23
app.setName('darkplanner-v3');
app.setPath('userData', path.join(app.getPath('appData'), 'darkplanner-v3'));

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'dp-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

let mainWindow: BrowserWindow | null = null;
const exportJobs: ExportJob[] = [];
const activeCancellers = new Map<string, () => void>();

function broadcastExportJobs(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('export:update', [...exportJobs]);
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#090B0F',
    title: 'Dark Planner',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (!app.isPackaged && process.env.NODE_ENV !== 'production') {
    mainWindow.loadURL('http://localhost:5173').catch(() => {
      mainWindow?.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  // Protocolo local seguro para preview de mídia no Studio
  protocol.handle('dp-media', (request) => {
    const url = new URL(request.url);
    const filePath = url.searchParams.get('path');
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Arquivo não encontrado', { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).href);
  });

  const userDataDir = app.getPath('userData');
  const settingsStore = new SettingsStore(userDataDir);
  const channelStore = new ChannelStore(userDataDir, () => settingsStore.get().workspaceRoot);
  const nicheService = new NicheService(userDataDir);
  const skillsStore = new SkillsStore(userDataDir);
  const studioStore = new StudioStore(() => settingsStore.get().workspaceRoot);
  const ffmpegService = new FfmpegService(() => settingsStore.get().ffmpegCustomPath);
  const ttsService = new TtsService(() => settingsStore.get().workspaceRoot, ffmpegService);
  const ambientMusicService = new AmbientMusicService(() => settingsStore.get().workspaceRoot);
  const logStore = new LogStore();
  logStore.setListener((entries) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('logs:update', entries);
    }
  });
  logStore.add('info', 'app', 'Dark Planner v3 iniciado.');

  // Garante workspace padrão
  fs.mkdirSync(settingsStore.get().workspaceRoot, { recursive: true });

  // ─── System & Settings ─────────────────────────────────────────────────────
  ipcMain.handle('settings:get', () => settingsStore.get());
  ipcMain.handle('settings:save', (_e, patch: Partial<AppSettings>) => settingsStore.save(patch));
  ipcMain.handle('ffmpeg:status', () => ffmpegService.getStatus());

  ipcMain.handle('dialog:select-folder', async (_e, title?: string) => {
    const res = await dialog.showOpenDialog({
      title: title || 'Selecionar pasta',
      properties: ['openDirectory', 'createDirectory'],
    });
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('dialog:select-files', async (_e, filters?: { name: string; extensions: string[] }[]) => {
    const res = await dialog.showOpenDialog({
      title: 'Selecionar arquivos',
      properties: ['openFile', 'multiSelections'],
      filters: filters || [
        { name: 'Mídia', extensions: ['mp4', 'mov', 'mkv', 'webm', 'jpg', 'jpeg', 'png', 'webp', 'mp3', 'wav', 'm4a'] },
      ],
    });
    return res.canceled ? [] : res.filePaths;
  });

  ipcMain.handle('shell:open-path', async (_e, targetPath: string) => {
    await shell.openPath(targetPath);
  });

  ipcMain.handle('shell:open-external', async (_e, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
  });

  // ─── Bloco A: Channels ─────────────────────────────────────────────────────
  ipcMain.handle('channels:list', () => channelStore.list());
  ipcMain.handle(
    'channels:create',
    (_e, input: { name: string; niche: string; language?: string; folderPath?: string; aspectRatio?: '16:9' | '9:16' | '1:1' }) => {
      const created = channelStore.create(input);
      logStore.add('info', 'canais', `Canal criado: ${created.name} (${created.folderPath})`);
      return created;
    }
  );
  ipcMain.handle('channels:delete', (_e, channelId: string) => channelStore.delete(channelId));
  ipcMain.handle('channels:add-videos', (_e, channelId: string, titles: string[]) =>
    channelStore.addVideosBatch(channelId, titles)
  );
  ipcMain.handle(
    'channels:update-video',
    (
      _e,
      channelId: string,
      videoId: string,
      patch: Partial<
        Pick<ChannelVideo, 'title' | 'stage' | 'notes' | 'studioProjectId' | 'scriptPath' | 'narrationPath' | 'exportPath'>
      >
    ) => channelStore.updateVideo(channelId, videoId, patch)
  );
  ipcMain.handle('channels:update-style', (_e, channelId: string, patch: Partial<ChannelEditStyle>) =>
    channelStore.updateEditStyle(channelId, patch)
  );
  ipcMain.handle('channels:shortcut-add', (_e, channelId: string, name: string, url: string) =>
    channelStore.addShortcut(channelId, name, url)
  );
  ipcMain.handle('channels:shortcut-remove', (_e, channelId: string, shortcutId: string) =>
    channelStore.removeShortcut(channelId, shortcutId)
  );
  ipcMain.handle('channels:script-read', (_e, channelId: string, videoId: string) =>
    channelStore.readVideoScript(channelId, videoId)
  );
  ipcMain.handle('channels:script-save', (_e, channelId: string, videoId: string, content: string) =>
    channelStore.saveVideoScript(channelId, videoId, content)
  );

  // ─── Niche Finder ──────────────────────────────────────────────────────────
  ipcMain.handle('niche:search', (_e, params: NicheSearchParams) => {
    const cfg = settingsStore.get();
    return nicheService.searchYouTubeOutliers(params, cfg.youtubeApiKey, cfg.defaultRpmUsd);
  });
  ipcMain.handle('niche:rss-list', () => nicheService.listTrackedRss());
  ipcMain.handle('niche:rss-add', (_e, input: { channelIdOrUrl: string; name: string; niche: string }) =>
    nicheService.addTrackedRss(input)
  );
  ipcMain.handle('niche:rss-remove', (_e, channelId: string) => nicheService.removeTrackedRss(channelId));
  ipcMain.handle('niche:rss-fetch', (_e, channelId: string) => nicheService.fetchRssVideos(channelId));
  ipcMain.handle('niche:ideas-list', () => nicheService.listSavedIdeas());
  ipcMain.handle('niche:ideas-save', (_e, idea: Omit<SavedNicheIdea, 'id' | 'createdAt'>) =>
    nicheService.saveIdea(idea)
  );
  ipcMain.handle('niche:ideas-delete', (_e, id: string) => nicheService.deleteIdea(id));
  ipcMain.handle('niche:catalog-list', () => nicheService.listCatalog());
  ipcMain.handle('niche:catalog-discover', (_e, params: NicheSearchParams) => {
    const cfg = settingsStore.get();
    return nicheService.discoverChannels(params, cfg.youtubeApiKey, cfg.defaultRpmUsd);
  });
  ipcMain.handle('niche:catalog-favorite', (_e, channelId: string) => nicheService.toggleFavoriteChannel(channelId));
  ipcMain.handle('niche:catalog-monetized', (_e, channelId: string) => nicheService.toggleMonetizedChannel(channelId));
  ipcMain.handle('niche:catalog-remove', (_e, channelId: string) => nicheService.removeCatalogChannel(channelId));
  ipcMain.handle('niche:catalog-clear-demo', () => nicheService.clearDemoCatalog());
  ipcMain.handle('niche:catalog-import', (_e, channels: NicheChannelCard[]) => nicheService.importCatalog(channels));
  ipcMain.handle('niche:fav-videos-list', () => nicheService.listFavoriteVideos());
  ipcMain.handle('niche:fav-videos-toggle', (_e, video: Omit<FavoriteVideoRecord, 'savedAt'>) =>
    nicheService.toggleFavoriteVideo(video)
  );

  // ─── Biblioteca de Skills ──────────────────────────────────────────────────
  ipcMain.handle('skills:list', () => skillsStore.list());
  ipcMain.handle(
    'skills:create',
    (_e, input: { title: string; category: SkillRecord['category']; badge?: string; description: string; content: string }) =>
      skillsStore.create(input)
  );
  ipcMain.handle('skills:favorite', (_e, id: string) => skillsStore.toggleFavorite(id));
  ipcMain.handle('skills:copy', (_e, id: string) => skillsStore.incrementCopy(id));
  ipcMain.handle('skills:delete', (_e, id: string) => skillsStore.delete(id));

  // ─── Text to Speech + SRT automático ───────────────────────────────────────
  ipcMain.handle('tts:voices', () => ttsService.listWindowsVoices());
  ipcMain.handle('tts:generate', async (_e, req: TtsGenerateRequest) => {
    logStore.add('info', 'tts', `Gerando narração (${req.provider})...`);
    const res = await ttsService.generate(req);
    logStore.add('info', 'tts', `Narração pronta (${res.durationSec.toFixed(1)}s): ${res.audioPath}`);
    return res;
  });

  // ─── Música Ambiente WAV + Logs ────────────────────────────────────────────
  ipcMain.handle('music:generate', (_e, req: AmbientMusicRequest) => {
    const res = ambientMusicService.generate(req);
    logStore.add('info', 'musica', `Trilha ambiente gerada (${res.mood}, ${res.durationSec}s): ${res.name}`);
    return res;
  });
  ipcMain.handle('logs:list', () => logStore.list());
  ipcMain.handle('logs:clear', () => logStore.clear());

  // ─── Bloco B: Studio ───────────────────────────────────────────────────────
  ipcMain.handle('studio:list', () => studioStore.list());
  ipcMain.handle(
    'studio:create',
    (_e, input: { name: string; aspectRatio?: '16:9' | '9:16' | '1:1'; fps?: 24 | 30 | 60; channelId?: string; videoSlug?: string }) =>
      studioStore.create(input)
  );
  ipcMain.handle('studio:get', (_e, projectId: string) => studioStore.get(projectId));
  ipcMain.handle('studio:save', (_e, project: StudioProject) => studioStore.save(project));
  ipcMain.handle('studio:delete', (_e, projectId: string) => studioStore.delete(projectId));
  ipcMain.handle('studio:probe', (_e, filePath: string) => ffmpegService.probeMedia(filePath));
  ipcMain.handle('studio:snap-create', (_e, projectId: string, label: string) =>
    studioStore.createSnapshot(projectId, label)
  );
  ipcMain.handle('studio:snap-list', (_e, projectId: string) => studioStore.listSnapshots(projectId));
  ipcMain.handle('studio:snap-restore', (_e, projectId: string, snapshotId: string) =>
    studioStore.restoreSnapshot(projectId, snapshotId)
  );

  // ─── Export Queue (FFmpeg MP4 + CapCut Draft) ──────────────────────────────
  ipcMain.handle('export:list', () => [...exportJobs]);

  ipcMain.handle('export:mp4', async (_e, projectId: string, customOutputPath?: string) => {
    const project = studioStore.get(projectId);
    const exportsDir = path.join(settingsStore.get().workspaceRoot, '_studio', 'exports');
    fs.mkdirSync(exportsDir, { recursive: true });
    const safeName = project.name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'video';
    const outputPath = customOutputPath || path.join(exportsDir, `${safeName}_${Date.now()}.mp4`);

    const job: ExportJob = {
      id: uuidv4(),
      projectId: project.id,
      projectName: project.name,
      format: 'mp4',
      outputPath,
      status: 'running',
      progress: 0,
      message: 'Na fila...',
      createdAt: new Date().toISOString(),
    };
    exportJobs.unshift(job);
    broadcastExportJobs();

    const { promise, cancel } = ffmpegService.renderProjectToMp4(project, outputPath, (pct, msg) => {
      job.progress = pct;
      job.message = msg;
      broadcastExportJobs();
    });
    activeCancellers.set(job.id, cancel);

    promise
      .then(() => {
        job.status = 'done';
        job.progress = 100;
        job.finishedAt = new Date().toISOString();
      })
      .catch((err: Error) => {
        job.status = err.message.includes('cancelada') ? 'cancelled' : 'error';
        job.error = err.message;
        job.finishedAt = new Date().toISOString();
      })
      .finally(() => {
        activeCancellers.delete(job.id);
        broadcastExportJobs();
      });

    return job;
  });

  ipcMain.handle('export:capcut', async (_e, projectId: string, customTargetDir?: string) => {
    const project = studioStore.get(projectId);
    const cfg = settingsStore.get();
    const targetDir = customTargetDir || cfg.capcutDraftsDir || path.join(cfg.workspaceRoot, '_studio', 'capcut-drafts');

    const job: ExportJob = {
      id: uuidv4(),
      projectId: project.id,
      projectName: project.name,
      format: 'capcut',
      outputPath: targetDir,
      status: 'running',
      progress: 25,
      message: 'Gerando rascunho CapCut Desktop...',
      createdAt: new Date().toISOString(),
    };
    exportJobs.unshift(job);
    broadcastExportJobs();

    try {
      const res = buildCapCutDraftFiles(project, targetDir);
      job.outputPath = res.draftFolder;
      job.status = 'done';
      job.progress = 100;
      job.message = `Draft CapCut criado (${res.segmentCount} segmentos).`;
      job.finishedAt = new Date().toISOString();
    } catch (err) {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : String(err);
      job.finishedAt = new Date().toISOString();
    }
    broadcastExportJobs();
    return job;
  });

  ipcMain.handle('export:cancel', (_e, jobId: string) => {
    const fn = activeCancellers.get(jobId);
    if (fn) fn();
  });

  ipcMain.handle('export:clear-done', () => {
    for (let i = exportJobs.length - 1; i >= 0; i--) {
      if (exportJobs[i].status !== 'running' && exportJobs[i].status !== 'queued') {
        exportJobs.splice(i, 1);
      }
    }
    broadcastExportJobs();
    return [...exportJobs];
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
