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
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handleTestKey = async () => {
    if (!settings?.youtubeApiKey.trim()) {
      setKeyTestResult({ ok: false, message: 'Cole sua YouTube API Key antes de testar.' });
      return;
    }
    setTestingKey(true);
    setKeyTestResult(null);
    try {
      await window.darkplanner.saveSettings(settings);
      const url = new URL('https://www.googleapis.com/youtube/v3/videos');
      url.searchParams.set('part', 'id');
      url.searchParams.set('chart', 'mostPopular');
      url.searchParams.set('maxResults', '1');
      url.searchParams.set('key', settings.youtubeApiKey.trim());
      const res = await fetch(url.toString());
      if (!res.ok) {
        const text = await res.text();
        setKeyTestResult({ ok: false, message: `Erro YouTube API (${res.status}): ${text.slice(0, 180)}` });
      } else {
        setKeyTestResult({
          ok: true,
          message: 'Chave válida e salva! Você já pode usar o botão Descobrir no Niche Finder.',
        });
        onSettingsChanged();
      }
    } catch (err) {
      setKeyTestResult({ ok: false, message: err instanceof Error ? err.message : String(err) });
    } finally {
      setTestingKey(false);
    }
  };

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
              <div className="flex gap-1.5">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={settings.youtubeApiKey}
                  onChange={(e) => setSettings({ ...settings, youtubeApiKey: e.target.value })}
                  placeholder="AIza..."
                  className="flex-1 bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  title={showKey ? 'Ocultar chave' : 'Mostrar chave'}
                  className="px-2.5 rounded-md bg-surface-800 border border-surface-700 text-zinc-300 hover:text-white"
                >
                  <MaterialIcon name={showKey ? 'visibility_off' : 'visibility'} size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleTestKey}
                  disabled={testingKey}
                  className="px-3 rounded-md bg-accent-500/20 hover:bg-accent-500/30 border border-accent-500/40 text-accent-300 font-medium shrink-0 disabled:opacity-50"
                >
                  {testingKey ? 'Testando...' : 'Testar chave'}
                </button>
              </div>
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
          {keyTestResult && (
            <div
              className={`p-2.5 rounded-lg border text-xs ${
                keyTestResult.ok
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
              }`}
            >
              {keyTestResult.message}
            </div>
          )}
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
