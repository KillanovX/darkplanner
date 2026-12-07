import React, { useEffect, useState } from 'react';
import { ChannelRecord, ChannelVideo, ExportJob } from './types';
import { NavSection, Sidebar } from './components/Sidebar';
import { ChannelsView } from './components/channels/ChannelsView';
import { NicheFinderView } from './components/niche/NicheFinderView';
import { StudioView } from './components/studio/StudioView';
import { ExportQueueView } from './components/export/ExportQueueView';
import { SettingsView } from './components/settings/SettingsView';
import { isWebPreviewMode } from './lib/webFallback';

export const App: React.FC = () => {
  const [section, setSection] = useState<NavSection>('channels');
  const [activeStudioProjectId, setActiveStudioProjectId] = useState<string | null>(null);
  const [exportJobs, setExportJobs] = useState<ExportJob[]>([]);
  const [ffmpegAvailable, setFfmpegAvailable] = useState(false);

  const refreshSystem = async () => {
    const [ff, jobs] = await Promise.all([
      window.darkplanner.getFfmpegStatus(),
      window.darkplanner.listExportJobs(),
    ]);
    setFfmpegAvailable(ff.available);
    setExportJobs(jobs);
  };

  useEffect(() => {
    refreshSystem();
    return window.darkplanner.onExportUpdate((jobs) => setExportJobs(jobs));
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
        runningExports={runningExports}
        ffmpegAvailable={ffmpegAvailable}
      />

      <main className="flex-1 min-w-0 h-full overflow-hidden flex flex-col">
        {isWebPreviewMode() && (
          <div className="px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/30 text-[11px] text-amber-200 shrink-0">
            Modo Preview Web (navegador) — para acesso às pastas locais, FFmpeg e CapCut, use a janela do app desktop Electron aberta pelo <code className="font-mono">npm.cmd run dev</code>.
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-hidden">
          {section === 'channels' && <ChannelsView onOpenInStudio={handleOpenInStudio} />}
          {section === 'niche' && <NicheFinderView onGoToSettings={() => setSection('settings')} />}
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
          {section === 'settings' && <SettingsView onSettingsChanged={refreshSystem} />}
        </div>
      </main>
    </div>
  );
};

export default App;
