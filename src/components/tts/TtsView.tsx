import React, { useEffect, useState } from 'react';
import { groupSrtIntoScenes, parseSrt } from '../../lib/srtParser';
import { StudioClip, TtsGenerateResult } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface TtsViewProps {
  onOpenInStudio: (projectId: string) => void;
}

const OPENAI_VOICES = ['onyx', 'alloy', 'echo', 'fable', 'nova', 'shimmer'];

export const TtsView: React.FC<TtsViewProps> = ({ onOpenInStudio }) => {
  const [title, setTitle] = useState('Narração Dark');
  const [text, setText] = useState('');
  const [provider, setProvider] = useState<'windows-offline' | 'openai'>('windows-offline');
  const [winVoices, setWinVoices] = useState<string[]>([]);
  const [voice, setVoice] = useState('');
  const [rate, setRate] = useState(0);
  const [openaiKey, setOpenaiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TtsGenerateResult | null>(null);

  useEffect(() => {
    window.darkplanner.listTtsVoices().then((v) => {
      setWinVoices(v);
      if (v[0]) setVoice(v[0]);
    });
  }, []);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const estSeconds = Math.round((wordCount / 145) * 60);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await window.darkplanner.generateTts({
        title,
        text,
        provider,
        voice: provider === 'openai' ? voice || 'onyx' : voice || undefined,
        rate: provider === 'openai' ? 1.0 : rate,
        openaiApiKey: provider === 'openai' ? openaiKey : undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendToStudio = async () => {
    if (!result) return;
    const proj = await window.darkplanner.createStudioProject({
      name: title.trim() || 'Projeto TTS',
      aspectRatio: '16:9',
      fps: 30,
    });
    const scenes = groupSrtIntoScenes(parseSrt(result.srtContent), 5);
    const clips: StudioClip[] = [
      {
        id: crypto.randomUUID(),
        track: 'narration',
        name: result.audioPath.split(/[\\/]/).pop() || 'Narração',
        startSec: 0,
        durationSec: result.durationSec,
        sourcePath: result.audioPath,
        mediaKind: 'audio',
        volume: 1,
      },
      ...scenes.map<StudioClip>((s) => ({
        id: crypto.randomUUID(),
        track: 'text',
        name: `Cena ${String(s.sceneNumber).padStart(2, '0')}`,
        startSec: s.startSec,
        durationSec: Math.max(0.5, s.durationSec),
        mediaKind: 'text',
        text: s.text.slice(0, 90),
        textPreset: 'editorial',
        fontSize: 44,
        textColor: '#FFFFFF',
        positionY: 82,
      })),
    ];
    await window.darkplanner.saveStudioProject({ ...proj, clips });
    onOpenInStudio(proj.id);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <MaterialIcon name="record_voice_over" size={20} className="text-accent-400" />
          <h1 className="text-base font-semibold text-white">Text to Speech + SRT Automático</h1>
        </div>
        <span className="text-xs font-mono text-zinc-400">
          {wordCount} palavras · ~{estSeconds}s estimados
        </span>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <form onSubmit={handleGenerate} className="lg:col-span-7 border-r border-surface-700/70 p-6 flex flex-col gap-4 overflow-y-auto text-xs">
          {error && <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300">{error}</div>}

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-zinc-400">Título da narração</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-zinc-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Motor de Voz</span>
              <select
                value={provider}
                onChange={(e) => {
                  const next = e.target.value as 'windows-offline' | 'openai';
                  setProvider(next);
                  setVoice(next === 'openai' ? 'onyx' : winVoices[0] || '');
                }}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-zinc-100"
              >
                <option value="windows-offline">Windows Speech (100% Grátis / Offline)</option>
                <option value="openai">OpenAI TTS (API Oficial BYOK)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-zinc-400">Voz</span>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-zinc-100"
              >
                {provider === 'openai'
                  ? OPENAI_VOICES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))
                  : winVoices.length > 0
                  ? winVoices.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))
                  : <option value="">Voz padrão do Windows</option>}
              </select>
            </label>

            {provider === 'windows-offline' ? (
              <label className="space-y-1">
                <span className="text-zinc-400">Velocidade ({rate})</span>
                <input
                  type="range"
                  min="-4"
                  max="4"
                  step="1"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="w-full accent-accent-500 mt-2"
                />
              </label>
            ) : (
              <label className="space-y-1">
                <span className="text-zinc-400">OpenAI API Key (BYOK)</span>
                <input
                  type="password"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 font-mono text-zinc-100"
                />
              </label>
            )}
          </div>

          <label className="flex-1 flex flex-col gap-1 min-h-[220px]">
            <span className="text-zinc-400">Roteiro para narrar</span>
            <textarea
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Cole aqui o roteiro do vídeo. O áudio e o arquivo .SRT sincronizado serão gerados automaticamente..."
              className="flex-1 w-full bg-surface-900 border border-surface-700 rounded-xl p-3.5 text-sm text-zinc-100 leading-relaxed resize-none"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading || !text.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent-500 hover:bg-accent-600 disabled:opacity-50 text-xs font-medium text-white"
            >
              <MaterialIcon name="graphic_eq" size={17} />
              {loading ? 'Gerando áudio e SRT...' : 'Gerar Narração + SRT'}
            </button>
          </div>
        </form>

        {/* Resultado */}
        <div className="lg:col-span-5 p-6 overflow-y-auto space-y-4">
          {!result ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
              <MaterialIcon name="spatial_audio_off" size={38} className="text-zinc-600" />
              <p className="text-sm text-zinc-300">Pronto para gerar sua narração</p>
              <p className="text-xs text-zinc-500 max-w-sm">
                O modo Windows Speech funciona 100% offline e grátis. Ao concluir, você pode jogar o áudio + legendas
                sincronizadas direto na timeline do Studio.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-surface-900 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-emerald-300">Narração gerada!</span>
                  <span className="font-mono text-xs text-zinc-400">{result.durationSec.toFixed(1)}s</span>
                </div>
                <audio controls src={window.darkplanner.mediaToUrl(result.audioPath)} className="w-full" />
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSendToStudio}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
                  >
                    <MaterialIcon name="movie_edit" size={16} />
                    Abrir no Studio com SRT
                  </button>
                  <button
                    onClick={() => window.darkplanner.openPath(result.audioPath)}
                    className="px-3 py-2 rounded-lg bg-surface-800 border border-surface-700 text-xs text-zinc-200"
                  >
                    Abrir Áudio
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-zinc-400">Preview do .SRT gerado automaticamente</div>
                <pre className="p-3.5 rounded-xl bg-surface-900 border border-surface-700 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {result.srtContent}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
