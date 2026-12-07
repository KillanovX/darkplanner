import React, { useEffect, useMemo, useState } from 'react';
import {
  buildSmartSrt,
  parseMultiVoiceScript,
  remapSpeakerSlug,
  serializeSrt,
} from '../../lib/srtParser';
import { ChannelRecord, StudioClip, TtsGenerateResult } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface TtsViewProps {
  initialTitle?: string;
  initialScript?: string;
  onOpenInStudio: (projectId: string) => void;
}

const OPENAI_VOICES = ['onyx', 'alloy', 'echo', 'fable', 'nova', 'shimmer'];

export const TtsView: React.FC<TtsViewProps> = ({ initialTitle, initialScript, onOpenInStudio }) => {
  const [title, setTitle] = useState(initialTitle || 'Narração Dark');
  const [text, setText] = useState(initialScript || '');
  const [provider, setProvider] = useState<'windows-offline' | 'openai'>('windows-offline');
  const [winVoices, setWinVoices] = useState<string[]>([]);
  const [voice, setVoice] = useState('');
  const [rate, setRate] = useState(0);
  const [openaiKey, setOpenaiKey] = useState('');
  const [multiVoice, setMultiVoice] = useState(false);

  // Smart SRT 2 fases
  const [hookBlocks, setHookBlocks] = useState(10);
  const [hookMinSec, setHookMinSec] = useState(2);
  const [hookMaxSec, setHookMaxSec] = useState(3);
  const [bodyMinSec, setBodyMinSec] = useState(4);
  const [bodyMaxSec, setBodyMaxSec] = useState(6);
  const [legendaMaxWords, setLegendaMaxWords] = useState(5);
  const [fixedWords, setFixedWords] = useState(5);

  // Carregar roteiro direto de um Canal
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TtsGenerateResult | null>(null);

  useEffect(() => {
    if (initialTitle) setTitle(initialTitle);
    if (initialScript) setText(initialScript);
  }, [initialTitle, initialScript]);

  useEffect(() => {
    window.darkplanner.listTtsVoices().then((v) => {
      setWinVoices(v);
      if (v[0]) setVoice(v[0]);
    });
    window.darkplanner.listChannels().then(setChannels);
  }, []);

  const multiVoiceParsed = useMemo(() => parseMultiVoiceScript(text), [text]);
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const estSeconds = Math.round((wordCount / 145) * 60);

  const srtOutputs = useMemo(() => {
    if (!result) return null;
    const tempoCues = buildSmartSrt(text, result.durationSec, {
      mode: 'tempo',
      hookBlocks,
      hookMinSec,
      hookMaxSec,
      minSec: bodyMinSec,
      maxSec: bodyMaxSec,
      antiPattern: true,
    });
    const legendaCues = buildSmartSrt(text, result.durationSec, {
      mode: 'legenda',
      maxWords: legendaMaxWords,
    });
    const palavraCues = buildSmartSrt(text, result.durationSec, {
      mode: 'palavra',
      fixedWords,
    });
    return {
      tempoCues,
      tempoSrt: serializeSrt(tempoCues),
      legendaSrt: serializeSrt(legendaCues),
      palavraSrt: serializeSrt(palavraCues),
    };
  }, [result, text, hookBlocks, hookMinSec, hookMaxSec, bodyMinSec, bodyMaxSec, legendaMaxWords, fixedWords]);

  const downloadText = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const insertPause = (sec: string) => {
    setText((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}[break ${sec}s] `);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const cleanForTts = text.replace(/\[[^\]]+\]/g, ' ').replace(/\s+/g, ' ').trim();
      const res = await window.darkplanner.generateTts({
        title,
        text: cleanForTts,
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
    if (!result || !srtOutputs) return;
    const proj = await window.darkplanner.createStudioProject({
      name: title.trim() || 'Projeto TTS',
      aspectRatio: '16:9',
      fps: 30,
    });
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
      ...srtOutputs.tempoCues.map<StudioClip>((c) => ({
        id: crypto.randomUUID(),
        track: 'text',
        name: `Bloco ${String(c.index).padStart(2, '0')}`,
        startSec: c.startSec,
        durationSec: Math.max(0.4, c.durationSec),
        mediaKind: 'text',
        text: c.text.slice(0, 90),
        textPreset: 'editorial',
        fontSize: 44,
        textColor: '#FFFFFF',
        positionY: 82,
      })),
    ];
    await window.darkplanner.saveStudioProject({ ...proj, clips });
    onOpenInStudio(proj.id);
  };

  const selectedChannel = channels.find((c) => c.id === selectedChannelId);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <MaterialIcon name="record_voice_over" size={20} className="text-accent-400" />
          <h1 className="text-base font-semibold text-white">Gerador de Áudio · Smart SRT · MultiVoz</h1>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-300">
            <input
              type="checkbox"
              checked={multiVoice}
              onChange={(e) => setMultiVoice(e.target.checked)}
              className="accent-accent-500"
            />
            Modo MultiVoz ([slug])
          </label>
          <span className="font-mono text-zinc-400">
            {wordCount} palavras · ~{estSeconds}s
          </span>
        </div>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <form onSubmit={handleGenerate} className="lg:col-span-7 border-r border-surface-700/70 p-5 flex flex-col gap-3.5 overflow-y-auto text-xs">
          {error && <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300">{error}</div>}

          {/* Puxar roteiro de um Canal */}
          {channels.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-lg bg-surface-900 border border-surface-700/70">
              <select
                value={selectedChannelId}
                onChange={(e) => setSelectedChannelId(e.target.value)}
                className="bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-200"
              >
                <option value="">Puxar roteiro de um Canal...</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                disabled={!selectedChannel}
                onChange={async (e) => {
                  const vidId = e.target.value;
                  if (!selectedChannel || !vidId) return;
                  const vid = selectedChannel.videos.find((v) => v.id === vidId);
                  if (vid) {
                    setTitle(vid.title);
                    setText(await window.darkplanner.readVideoScript(selectedChannel.id, vid.id));
                  }
                }}
                className="bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-200 disabled:opacity-40"
              >
                <option value="">Selecionar roteiro do canal...</option>
                {(selectedChannel?.videos || []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.slug} — {v.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Detector MultiVoz + Remapeamento em massa */}
          {multiVoice && (
            <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-purple-200">
                  Vozes detectadas ({multiVoiceParsed.speakers.length}) — use [slug] antes de cada fala
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setText('[narrador] Abertura dramática do episódio. [personagem] Mas ninguém esperava o que viria depois.')
                  }
                  className="text-[11px] text-purple-300 hover:underline"
                >
                  Inserir exemplo
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {multiVoiceParsed.speakers.map((spk) => (
                  <div
                    key={spk}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-surface-900 border border-purple-500/30"
                  >
                    <span className="font-mono text-purple-300">[{spk}]</span>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        setText((prev) => remapSpeakerSlug(prev, spk, e.target.value));
                      }}
                      className="bg-surface-850 border border-surface-700 rounded px-1 py-0.5 text-[10px] text-zinc-300"
                    >
                      <option value="">Trocar todos...</option>
                      {OPENAI_VOICES.map((v) => (
                        <option key={v} value={v}>
                          → [{v}]
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-zinc-400">Título</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Motor</span>
              <select
                value={provider}
                onChange={(e) => {
                  const next = e.target.value as 'windows-offline' | 'openai';
                  setProvider(next);
                  setVoice(next === 'openai' ? 'onyx' : winVoices[0] || '');
                }}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-2 py-1.5 text-zinc-100"
              >
                <option value="windows-offline">Windows Speech (Grátis)</option>
                <option value="openai">OpenAI TTS (BYOK)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Voz</span>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-2 py-1.5 text-zinc-100"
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
                  : <option value="">Padrão do Windows</option>}
              </select>
            </label>
          </div>

          {provider === 'openai' && (
            <input
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder="OpenAI API Key (sk-...) — BYOK"
              className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-1.5 font-mono text-zinc-100"
            />
          )}

          {/* Smart SRT 2 Fases (Hook vs Corpo) */}
          <div className="p-3 rounded-lg bg-surface-900 border border-surface-700/70 space-y-2">
            <div className="text-[11px] font-semibold text-accent-300">Smart SRT — 2 Fases (Gancho + Corpo) & 3 Modos</div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
              <span>Primeiros</span>
              <input
                type="number"
                min={0}
                max={30}
                value={hookBlocks}
                onChange={(e) => setHookBlocks(Number(e.target.value))}
                className="w-12 bg-surface-850 border border-surface-700 rounded px-1.5 py-0.5 font-mono text-center"
              />
              <span>blocos:</span>
              <input
                type="number"
                min={1}
                max={15}
                value={hookMinSec}
                onChange={(e) => setHookMinSec(Number(e.target.value))}
                className="w-11 bg-surface-850 border border-surface-700 rounded px-1.5 py-0.5 font-mono text-center"
              />
              <span>a</span>
              <input
                type="number"
                min={1}
                max={20}
                value={hookMaxSec}
                onChange={(e) => setHookMaxSec(Number(e.target.value))}
                className="w-11 bg-surface-850 border border-surface-700 rounded px-1.5 py-0.5 font-mono text-center"
              />
              <span>s · Restante:</span>
              <input
                type="number"
                min={1}
                max={25}
                value={bodyMinSec}
                onChange={(e) => setBodyMinSec(Number(e.target.value))}
                className="w-11 bg-surface-850 border border-surface-700 rounded px-1.5 py-0.5 font-mono text-center"
              />
              <span>a</span>
              <input
                type="number"
                min={1}
                max={30}
                value={bodyMaxSec}
                onChange={(e) => setBodyMaxSec(Number(e.target.value))}
                className="w-11 bg-surface-850 border border-surface-700 rounded px-1.5 py-0.5 font-mono text-center"
              />
              <span>s</span>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-zinc-400">
              <label className="inline-flex items-center gap-1.5">
                Legenda máx. palavras:
                <input
                  type="number"
                  min={2}
                  max={15}
                  value={legendaMaxWords}
                  onChange={(e) => setLegendaMaxWords(Number(e.target.value))}
                  className="w-11 bg-surface-850 border border-surface-700 rounded px-1 py-0.5 font-mono text-center text-zinc-200"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                SRT Palavra fixa:
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={fixedWords}
                  onChange={(e) => setFixedWords(Number(e.target.value))}
                  className="w-11 bg-surface-850 border border-surface-700 rounded px-1 py-0.5 font-mono text-center text-zinc-200"
                />
              </label>
            </div>
          </div>

          <div className="flex-1 flex flex-col gap-1.5 min-h-[180px]">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Roteiro</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => insertPause('0.5')}
                  className="px-2 py-0.5 rounded bg-surface-850 hover:bg-surface-800 border border-surface-700 text-[11px] text-zinc-300"
                >
                  + Pausa 0.5s
                </button>
                <button
                  type="button"
                  onClick={() => insertPause('1.0')}
                  className="px-2 py-0.5 rounded bg-surface-850 hover:bg-surface-800 border border-surface-700 text-[11px] text-zinc-300"
                >
                  + Pausa 1s
                </button>
              </div>
            </div>
            <textarea
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Cole aqui o roteiro (ou use [slug] no Modo MultiVoz)..."
              className="flex-1 w-full bg-surface-900 border border-surface-700 rounded-xl p-3 text-sm text-zinc-100 leading-relaxed resize-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading || !text.trim()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-accent-500 hover:bg-accent-600 disabled:opacity-50 text-xs font-medium text-white"
            >
              <MaterialIcon name="graphic_eq" size={17} />
              {loading ? 'Gerando áudio + 3 SRTs...' : 'Gerar Narração + Smart SRT'}
            </button>
          </div>
        </form>

        {/* Resultados + 3 Downloads SRT */}
        <div className="lg:col-span-5 p-5 overflow-y-auto space-y-4">
          {!result || !srtOutputs ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
              <MaterialIcon name="spatial_audio_off" size={38} className="text-zinc-600" />
              <p className="text-sm text-zinc-300">Áudio + 3 modos de SRT automáticos</p>
              <p className="text-xs text-zinc-500 max-w-sm">
                Gera simultaneamente <strong>SRT Tempo (2 fases)</strong> para cenas, <strong>SRT Legenda</strong> para
                tela e <strong>SRT Por Palavra</strong> fixo — tudo pronto para baixar ou abrir direto no Studio.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-surface-900 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-emerald-300">Narração pronta!</span>
                  <span className="font-mono text-xs text-zinc-400">
                    {result.durationSec.toFixed(1)}s · {srtOutputs.tempoCues.length} blocos
                  </span>
                </div>
                <audio controls src={window.darkplanner.mediaToUrl(result.audioPath)} className="w-full" />
                <button
                  onClick={handleSendToStudio}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
                >
                  <MaterialIcon name="movie_edit" size={16} />
                  Abrir no Studio com Narração + SRT Tempo
                </button>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  <button
                    onClick={() => downloadText(`${title}_srt_tempo.srt`, srtOutputs.tempoSrt)}
                    className="py-1.5 rounded bg-surface-850 hover:bg-surface-800 border border-surface-700 text-zinc-200"
                  >
                    ↓ SRT Tempo
                  </button>
                  <button
                    onClick={() => downloadText(`${title}_legenda.srt`, srtOutputs.legendaSrt)}
                    className="py-1.5 rounded bg-surface-850 hover:bg-surface-800 border border-surface-700 text-zinc-200"
                  >
                    ↓ Legenda
                  </button>
                  <button
                    onClick={() => downloadText(`${title}_palavras.srt`, srtOutputs.palavraSrt)}
                    className="py-1.5 rounded bg-surface-850 hover:bg-surface-800 border border-surface-700 text-zinc-200"
                  >
                    ↓ Por Palavra
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-zinc-400">Preview do SRT Tempo ({srtOutputs.tempoCues.length} blocos)</div>
                <pre className="p-3 rounded-xl bg-surface-900 border border-surface-700 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {srtOutputs.tempoSrt}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
