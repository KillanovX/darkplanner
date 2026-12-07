import React, { useEffect, useState } from 'react';
import { ChannelRecord, ChannelVideo, ExportJob, LogEntry } from './types';
import { NavSection, Sidebar } from './components/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { ChannelsView } from './components/channels/ChannelsView';
import { NicheFinderView } from './components/niche/NicheFinderView';
import { StudioView } from './components/studio/StudioView';
import { SrtSyncView } from './components/srt/SrtSyncView';
import { TtsView } from './components/tts/TtsView';
import { SkillsLibraryView } from './components/skills/SkillsLibraryView';
import { PromptsAssetsView } from './components/assets/PromptsAssetsView';
import { ExportQueueView } from './components/export/ExportQueueView';
import { LogsView } from './components/logs/LogsView';
import { SettingsView } from './components/settings/SettingsView';
import { isWebPreviewMode } from './lib/webFallback';

export const App: React.FC = () => {
  const [section, setSection] = useState<NavSection>('dashboard');
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [createChannelToken, setCreateChannelToken] = useState(0);
  const [activeStudioProjectId, setActiveStudioProjectId] = useState<string | null>(null);
  const [ttsDraft, setTtsDraft] = useState<{ title: string; script: string } | null>(null);
  const [exportJobs, setExportJobs] = useState<ExportJob[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [ffmpegAvailable, setFfmpegAvailable] = useState(false);

  const refreshSystem = async () => {
    const [ff, jobs, ch, logList] = await Promise.all([
      window.darkplanner.getFfmpegStatus(),
      window.darkplanner.listExportJobs(),
      window.darkplanner.listChannels(),
      window.darkplanner.listLogs(),
    ]);
    setFfmpegAvailable(ff.available);
    setExportJobs(jobs);
    setChannels(ch);
    setLogs(logList);
  };

  useEffect(() => {
    refreshSystem();
    const unsubExp = window.darkplanner.onExportUpdate((jobs) => setExportJobs(jobs));
    const unsubLogs = window.darkplanner.onLogsUpdate((entries) => setLogs(entries));
    return () => {
      unsubExp();
      unsubLogs();
    };
  }, []);

  const handleOpenInStudio = async (channel: ChannelRecord, video: ChannelVideo) => {
    let projectId = video.studioProjectId;
    if (!projectId) {
      const created = await window.darkplanner.createStudioProject({
        name: `${channel.name} — ${video.title}`.slice(0, 60),
        aspectRatio: channel.editStyle.aspectRatio,
        fps: channel.editStyle.fps,
        channelId: channel.id,
        videoSlug: video.slug,
      });
      projectId = created.id;
      await window.darkplanner.updateVideo(channel.id, video.id, {
        studioProjectId: projectId,
        stage: video.stage === 'ideia' ? 'edicao' : video.stage,
      });
      setChannels(await window.darkplanner.listChannels());
    }
    setActiveStudioProjectId(projectId);
    setSection('studio');
  };

  const runningExports = exportJobs.filter((j) => j.status === 'running' || j.status === 'queued').length;

  return (
    <div className="h-screen w-screen flex bg-surface-950 text-zinc-100 overflow-hidden">
      <Sidebar
        active={section}
        onSelect={setSection}
        channels={channels}
        selectedChannelId={selectedChannelId}
        onSelectChannel={(id) => {
          setSelectedChannelId(id);
          setSection('channels');
        }}
        onQuickNewChannel={() => {
          setSection('channels');
          setCreateChannelToken((n) => n + 1);
        }}
        runningExports={runningExports}
        ffmpegAvailable={ffmpegAvailable}
      />

      <main className="flex-1 min-w-0 h-full overflow-hidden flex flex-col">
        {isWebPreviewMode() && (
          <div className="px-4 py-1.5 bg-sky-500/10 border-b border-sky-500/30 text-[11px] text-sky-200 shrink-0">
            Modo Navegador — Niche Finder (YouTube API), Canais, Roteiros, Skills e Favoritos funcionam aqui. Pastas
            locais, Monitor RSS, TTS offline, FFmpeg e CapCut exigem o app desktop Electron (
            <code className="font-mono">npm.cmd run dev</code>).
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-hidden">
          {section === 'dashboard' && (
            <DashboardView
              channels={channels}
              exportJobs={exportJobs}
              ffmpegAvailable={ffmpegAvailable}
              onNavigate={setSection}
              onOpenChannel={(id) => {
                setSelectedChannelId(id);
                setSection('channels');
              }}
            />
          )}
          {section === 'channels' && (
            <ChannelsView
              onOpenInStudio={handleOpenInStudio}
              onSendScriptToTts={(title, script) => {
                setTtsDraft({ title, script });
                setSection('tts');
              }}
              initialSelectedId={selectedChannelId}
              openCreateToken={createChannelToken}
              onChannelsChanged={async () => setChannels(await window.darkplanner.listChannels())}
            />
          )}
          {section === 'niche' && <NicheFinderView onGoToSettings={() => setSection('settings')} />}
          {section === 'srt' && (
            <SrtSyncView
              onProjectCreated={(projectId) => {
                setActiveStudioProjectId(projectId);
                setSection('studio');
              }}
              onExportStarted={() => setSection('exports')}
            />
          )}
          {section === 'tts' && (
            <TtsView
              initialTitle={ttsDraft?.title}
              initialScript={ttsDraft?.script}
              onOpenInStudio={(projectId) => {
                setActiveStudioProjectId(projectId);
                setSection('studio');
              }}
            />
          )}
          {section === 'skills' && <SkillsLibraryView />}
          {section === 'assets' && <PromptsAssetsView />}
          {section === 'studio' && (
            <StudioView
              initialProjectId={activeStudioProjectId}
              onExportStarted={() => setSection('exports')}
            />
          )}
          {section === 'exports' && (
            <ExportQueueView
              jobs={exportJobs}
              onClearDone={async () => setExportJobs(await window.darkplanner.clearDoneExports())}
            />
          )}
          {section === 'logs' && (
            <LogsView logs={logs} onClear={async () => setLogs(await window.darkplanner.clearLogs())} />
          )}
          {section === 'settings' && <SettingsView onSettingsChanged={refreshSystem} />}
        </div>
      </main>
    </div>
  );
};

export default App;
