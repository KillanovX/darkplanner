import React, { useEffect, useState } from 'react';
import { ChannelRecord, ChannelVideo } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface ScriptEditorDrawerProps {
  channel: ChannelRecord;
  video: ChannelVideo;
  onClose: () => void;
  onSendToTts?: (title: string, script: string) => void;
}

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export const ScriptEditorDrawer: React.FC<ScriptEditorDrawerProps> = ({
  channel,
  video,
  onClose,
  onSendToTts,
}) => {
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    window.darkplanner.readVideoScript(channel.id, video.id).then(setContent);
  }, [channel.id, video.id]);

  // Auto-save com debounce de 800ms
  useEffect(() => {
    const timer = setTimeout(async () => {
      setSaving(true);
      await window.darkplanner.saveVideoScript(channel.id, video.id, content);
      setSaving(false);
      setSavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 800);
    return () => clearTimeout(timer);
  }, [content, channel.id, video.id]);

  const chars = content.length;
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const paragraphs = content.trim()
    ? content
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;

  // 3 velocidades de leitura (Lento 120 wpm, Normal 150 wpm, Rápido 180 wpm)
  const slowSec = (words / 120) * 60;
  const normalSec = (words / 150) * 60;
  const fastSec = (words / 180) * 60;

  const handleDownloadTxt = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${video.slug}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveNow = async () => {
    setSaving(true);
    await window.darkplanner.saveVideoScript(channel.id, video.id, content);
    setSaving(false);
    setSavedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  };

  return (
    <div className="fixed inset-0 bg-black/65 z-50 flex justify-end">
      <div className="w-full max-w-3xl h-full bg-surface-900 border-l border-surface-700 flex flex-col shadow-2xl">
        {/* Header estilo vídeo #18 */}
        <header className="px-5 py-3.5 border-b border-surface-700/70 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-800 text-zinc-400">
                {video.slug}
              </span>
              <h2 className="text-sm font-semibold text-white truncate">{video.title}</h2>
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Editor de Roteiro · {channel.name}</div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] text-emerald-400">
              {saving ? 'Salvando...' : savedAt ? `Auto-save ${savedAt}` : 'Auto-save ativo'}
            </span>
            <button
              onClick={handleSaveNow}
              className="px-3 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
            >
              Salvar Roteiro
            </button>
            <button
              onClick={handleDownloadTxt}
              className="px-2.5 py-1.5 rounded-lg bg-surface-850 hover:bg-surface-800 border border-surface-700 text-xs text-zinc-200"
            >
              ↓ TXT
            </button>
            {onSendToTts && (
              <button
                onClick={() => onSendToTts(video.title, content)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs text-emerald-300 font-medium"
              >
                <MaterialIcon name="record_voice_over" size={14} />
                Enviar p/ TTS
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-surface-800">
              <MaterialIcon name="close" size={18} />
            </button>
          </div>
        </header>

        {/* Barra de métricas + 3 velocidades */}
        <div className="px-5 py-2.5 bg-surface-950/70 border-b border-surface-700/60 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
          <div className="flex items-center gap-4 text-zinc-400">
            <span>
              Caracteres: <strong className="text-zinc-200">{chars.toLocaleString('pt-BR')}</strong>
            </span>
            <span>
              Palavras: <strong className="text-zinc-200">{words.toLocaleString('pt-BR')}</strong>
            </span>
            <span>
              Parágrafos: <strong className="text-zinc-200">{paragraphs}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-zinc-400">Lento: {fmtDuration(slowSec)}</span>
            <span className="text-accent-300 font-semibold">Normal: {fmtDuration(normalSec)}</span>
            <span className="text-zinc-400">Rápido: {fmtDuration(fastSec)}</span>
          </div>
        </div>

        {/* Área do Roteiro */}
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Escreva ou cole o roteiro completo aqui..."
          className="flex-1 w-full bg-surface-950 p-6 text-sm text-zinc-100 leading-relaxed font-sans resize-none focus:outline-none"
        />
      </div>
    </div>
  );
};
