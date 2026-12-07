import React, { useEffect, useState } from 'react';
import { AppSettings, FfmpegStatus } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface SettingsViewProps {
  onSettingsChanged: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onSettingsChanged }) => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [ffmpeg, setFfmpeg] = useState<FfmpegStatus | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      const [s, f] = await Promise.all([window.darkplanner.getSettings(), window.darkplanner.getFfmpegStatus()]);
      setSettings(s);
      setFfmpeg(f);
    })();
  }, []);

  if (!settings) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await window.darkplanner.saveSettings(settings);
    setSettings(updated);
    setFfmpeg(await window.darkplanner.getFfmpegStatus());
    onSettingsChanged();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between">
        <h1 className="text-base font-semibold text-white">Configurações</h1>
        {saved && <span className="text-xs text-emerald-400">Configurações salvas.</span>}
      </header>

      <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 max-w-2xl space-y-5 text-xs">
        <div className="p-4 rounded-xl bg-surface-900 border border-surface-700/70 space-y-3">
          <div className="text-sm font-medium text-white">Pastas locais</div>

          <div className="space-y-1">
            <span className="text-zinc-400">Workspace padrão (Canais e Projetos Studio)</span>
            <div className="flex gap-2">
              <input
                value={settings.workspaceRoot}
                onChange={(e) => setSettings({ ...settings, workspaceRoot: e.target.value })}
                className="flex-1 bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100 font-mono"
              />
              <button
                type="button"
                onClick={async () => {
                  const dir = await window.darkplanner.selectFolder('Escolher pasta do Workspace');
                  if (dir) setSettings({ ...settings, workspaceRoot: dir });
                }}
                className="px-3 rounded-md bg-surface-800 border border-surface-700 text-zinc-300"
              >
                <MaterialIcon name="folder_open" size={16} />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-zinc-400">Pasta de rascunhos do CapCut Desktop</span>
            <div className="flex gap-2">
              <input
                value={settings.capcutDraftsDir}
                onChange={(e) => setSettings({ ...settings, capcutDraftsDir: e.target.value })}
                className="flex-1 bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100 font-mono"
              />
              <button
                type="button"
                onClick={async () => {
                  const dir = await window.darkplanner.selectFolder('Escolher pasta com.lveditor.draft do CapCut');
                  if (dir) setSettings({ ...settings, capcutDraftsDir: dir });
                }}
                className="px-3 rounded-md bg-surface-800 border border-surface-700 text-zinc-300"
              >
                <MaterialIcon name="folder_open" size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-900 border border-surface-700/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-white">Niche Finder (YouTube Data API v3 — BYOK)</div>
            <button
              type="button"
              onClick={() => window.darkplanner.openExternal('https://console.cloud.google.com/apis/library/youtube.googleapis.com')}
              className="text-[11px] text-accent-400 hover:underline"
            >
              Abrir Google Cloud Console
            </button>
          </div>
          <p className="text-zinc-400">
            Passo rápido: crie um projeto no Google Cloud → ative <strong>YouTube Data API v3</strong> → Credenciais →
            Criar Chave de API (gratuita: 10.000 unidades/dia). O Monitor RSS funciona mesmo sem chave.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 space-y-1">
              <span className="text-zinc-400">YouTube API Key</span>
              <input
                type="password"
                value={settings.youtubeApiKey}
                onChange={(e) => setSettings({ ...settings, youtubeApiKey: e.target.value })}
                placeholder="AIza..."
                className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">RPM padrão (US$)</span>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={settings.defaultRpmUsd}
                onChange={(e) => setSettings({ ...settings, defaultRpmUsd: Number(e.target.value) })}
                className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100 font-mono"
              />
            </label>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-900 border border-surface-700/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-white">FFmpeg (Renderização MP4)</div>
            <span className={`font-mono text-xs ${ffmpeg?.available ? 'text-emerald-400' : 'text-amber-400'}`}>
              {ffmpeg?.available ? 'Detectado' : 'Não encontrado no PATH'}
            </span>
          </div>
          {ffmpeg?.version && <div className="text-[11px] font-mono text-zinc-400 truncate">{ffmpeg.version}</div>}
          <label className="block space-y-1">
            <span className="text-zinc-400">Caminho customizado do ffmpeg.exe (opcional)</span>
            <input
              value={settings.ffmpegCustomPath}
              onChange={(e) => setSettings({ ...settings, ffmpegCustomPath: e.target.value })}
              placeholder="Deixe vazio para usar o FFmpeg do sistema"
              className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100 font-mono"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 rounded-md bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
          >
            Salvar Configurações
          </button>
        </div>
      </form>
    </div>
  );
};
