import React, { useEffect, useState } from 'react';
import {
  ChannelRecord,
  OutlierVideoResult,
  RssFeedVideo,
  SavedNicheIdea,
  TrackedRssChannel,
} from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface NicheFinderViewProps {
  onGoToSettings: () => void;
}

type TabId = 'outliers' | 'rss' | 'ideas';

function fmtCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export const NicheFinderView: React.FC<NicheFinderViewProps> = ({ onGoToSettings }) => {
  const [tab, setTab] = useState<TabId>('outliers');
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [targetChannelId, setTargetChannelId] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Outliers search
  const [query, setQuery] = useState('');
  const [days, setDays] = useState<7 | 30 | 90 | 365>(30);
  const [duration, setDuration] = useState<'any' | 'short' | 'medium' | 'long'>('any');
  const [lang, setLang] = useState('pt');
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<OutlierVideoResult[]>([]);

  // RSS monitor
  const [rssChannels, setRssChannels] = useState<TrackedRssChannel[]>([]);
  const [rssInput, setRssInput] = useState('');
  const [rssName, setRssName] = useState('');
  const [rssNiche, setRssNiche] = useState('');
  const [rssVideos, setRssVideos] = useState<RssFeedVideo[]>([]);
  const [rssLoading, setRssLoading] = useState(false);
  const [rssError, setRssError] = useState<string | null>(null);

  // Saved ideas
  const [ideas, setIdeas] = useState<SavedNicheIdea[]>([]);
  const [ideaNiche, setIdeaNiche] = useState('');
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaNotes, setIdeaNotes] = useState('');

  useEffect(() => {
    (async () => {
      const [ch, tracked, saved] = await Promise.all([
        window.darkplanner.listChannels(),
        window.darkplanner.listTrackedRss(),
        window.darkplanner.listSavedIdeas(),
      ]);
      setChannels(ch);
      if (ch[0]) setTargetChannelId(ch[0].id);
      setRssChannels(tracked);
      setIdeas(saved);
    })();
  }, []);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    setLoadingSearch(true);
    try {
      const res = await window.darkplanner.searchYouTubeOutliers({
        query,
        publishedAfterDays: days,
        videoDuration: duration,
        relevanceLanguage: lang || undefined,
        maxResults: 20,
      });
      setResults(res);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleSendToChannel = async (title: string) => {
    if (!targetChannelId) {
      flash('Crie um canal primeiro na aba Canais para enviar títulos.');
      return;
    }
    await window.darkplanner.addVideosBatch(targetChannelId, [title]);
    const chName = channels.find((c) => c.id === targetChannelId)?.name || 'canal';
    flash(`Título enviado para a fila de "${chName}".`);
  };

  const handleSaveOutlierIdea = async (v: OutlierVideoResult) => {
    const updated = await window.darkplanner.saveNicheIdea({
      niche: query || 'Geral',
      subniche: v.channelTitle,
      titleIdea: v.title,
      referenceUrl: v.url,
      outlierScore: v.outlierScore,
      estimatedRpmUsd: v.estimatedRpmUsd,
      notes: `${fmtCompact(v.viewCount)} views · ${fmtCompact(v.subscriberCount)} inscritos · ${v.outlierScore}x`,
    });
    setIdeas(updated);
    flash('Ideia salva no Banco de Ideias.');
  };

  const handleAddRss = async (e: React.FormEvent) => {
    e.preventDefault();
    setRssError(null);
    try {
      const updated = await window.darkplanner.addTrackedRss({
        channelIdOrUrl: rssInput,
        name: rssName,
        niche: rssNiche,
      });
      setRssChannels(updated);
      setRssInput('');
      setRssName('');
      setRssNiche('');
    } catch (err) {
      setRssError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleLoadRssFeed = async (channelId: string) => {
    setRssError(null);
    setRssLoading(true);
    try {
      const list = await window.darkplanner.fetchRssVideos(channelId);
      setRssVideos(list);
    } catch (err) {
      setRssError(err instanceof Error ? err.message : String(err));
    } finally {
      setRssLoading(false);
    }
  };

  const handleManualIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaTitle.trim()) return;
    const updated = await window.darkplanner.saveNicheIdea({
      niche: ideaNiche.trim() || 'Geral',
      subniche: '',
      titleIdea: ideaTitle.trim(),
      notes: ideaNotes.trim(),
    });
    setIdeas(updated);
    setIdeaTitle('');
    setIdeaNotes('');
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-base font-semibold text-white">Niche Finder</h1>
          <div className="flex bg-surface-900 border border-surface-700 rounded-lg p-0.5 text-xs">
            {(
              [
                ['outliers', 'Outliers (YouTube API)'],
                ['rss', 'Monitor RSS (Sem API Key)'],
                ['ideas', `Banco de Ideias (${ideas.length})`],
              ] as [TabId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1 rounded-md transition-colors ${
                  tab === id ? 'bg-surface-700 text-white font-medium' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-500">Enviar para:</span>
          <select
            value={targetChannelId}
            onChange={(e) => setTargetChannelId(e.target.value)}
            className="bg-surface-900 border border-surface-700 rounded-md px-2.5 py-1.5 text-zinc-200"
          >
            {channels.length === 0 ? (
              <option value="">Nenhum canal</option>
            ) : (
              channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))
            )}
          </select>
        </div>
      </header>

      {feedback && (
        <div className="px-6 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-xs text-emerald-300">
          {feedback}
        </div>
      )}

      {/* TAB 1: OUTLIERS */}
      {tab === 'outliers' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <form onSubmit={handleSearch} className="px-6 py-4 bg-surface-900/50 border-b border-surface-700/60 flex flex-wrap items-center gap-2.5">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar nicho ou subnicho (ex.: curiosidades históricas, filosofia estoica)..."
              className="flex-1 min-w-[260px] bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-xs text-zinc-100"
            />
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90 | 365)}
              className="bg-surface-850 border border-surface-700 rounded-md px-2.5 py-2 text-xs text-zinc-200"
            >
              <option value={7}>Últimos 7 dias</option>
              <option value={30}>Últimos 30 dias</option>
              <option value={90}>Últimos 90 dias</option>
              <option value={365}>Último ano</option>
            </select>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value as 'any' | 'short' | 'medium' | 'long')}
              className="bg-surface-850 border border-surface-700 rounded-md px-2.5 py-2 text-xs text-zinc-200"
            >
              <option value="any">Qualquer duração</option>
              <option value="short">Curtos (&lt; 4 min)</option>
              <option value="medium">Médios (4–20 min)</option>
              <option value="long">Longos (&gt; 20 min)</option>
            </select>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="bg-surface-850 border border-surface-700 rounded-md px-2.5 py-2 text-xs text-zinc-200"
            >
              <option value="pt">Português</option>
              <option value="en">Inglês</option>
              <option value="es">Espanhol</option>
              <option value="">Qualquer idioma</option>
            </select>
            <button
              type="submit"
              disabled={loadingSearch}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-accent-500 hover:bg-accent-600 disabled:opacity-50 text-xs font-medium text-white"
            >
              <MaterialIcon name="search" size={16} />
              {loadingSearch ? 'Buscando...' : 'Buscar Outliers'}
            </button>
          </form>

          <div className="flex-1 overflow-y-auto p-6">
            {searchError && (
              <div className="mb-4 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4 text-xs text-amber-200">
                <span>{searchError}</span>
                <button
                  onClick={onGoToSettings}
                  className="px-3 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-medium shrink-0"
                >
                  Configurar API Key
                </button>
              </div>
            )}

            {results.length === 0 ? (
              <div className="p-10 rounded-xl border border-dashed border-surface-700 text-center space-y-2">
                <MaterialIcon name="insights" size={34} className="text-zinc-600" />
                <p className="text-sm text-zinc-300">Encontre vídeos outliers em canais pequenos</p>
                <p className="text-xs text-zinc-500 max-w-lg mx-auto">
                  O Outlier Score calcula <code className="text-zinc-300">Views / Inscritos</code> para destacar temas
                  que estão furando a bolha. Usa sua chave gratuita da YouTube Data API v3 (10.000 unidades/dia).
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {results.map((v) => (
                  <div
                    key={v.videoId}
                    className="p-3 rounded-lg bg-surface-900 border border-surface-700/70 flex gap-3 hover:border-surface-700"
                  >
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      className="w-40 h-24 object-cover rounded-md bg-surface-850 shrink-0"
                    />
                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <button
                            onClick={() => window.darkplanner.openExternal(v.url)}
                            className="text-left text-xs font-semibold text-white hover:text-accent-400 line-clamp-2"
                          >
                            {v.title}
                          </button>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold shrink-0 ${
                              v.outlierScore >= 5
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : v.outlierScore >= 1.5
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-surface-800 text-zinc-300'
                            }`}
                          >
                            {v.outlierScore}x
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-zinc-400 truncate">
                          {v.channelTitle} · {fmtCompact(v.subscriberCount)} inscritos
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-400">
                          <span>{fmtCompact(v.viewCount)} views</span>
                          <span>{fmtCompact(v.viewsPerHour)}/h</span>
                          <span>~${v.estimatedRevenueUsd}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleSaveOutlierIdea(v)}
                            className="px-2 py-1 rounded bg-surface-800 hover:bg-surface-700 text-[11px] text-zinc-200"
                          >
                            Salvar
                          </button>
                          <button
                            onClick={() => handleSendToChannel(v.title)}
                            className="px-2 py-1 rounded bg-accent-500/20 hover:bg-accent-500/30 text-[11px] text-accent-300 font-medium"
                          >
                            + Fila
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MONITOR RSS (SEM API KEY) */}
      {tab === 'rss' && (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-80 border-r border-surface-700/70 p-4 flex flex-col gap-4 bg-surface-900/40">
            <form onSubmit={handleAddRss} className="space-y-2.5 text-xs">
              <div className="font-medium text-zinc-200">Acompanhar canal concorrente</div>
              {rssError && <div className="p-2 rounded bg-rose-500/15 text-rose-300">{rssError}</div>}
              <input
                required
                value={rssInput}
                onChange={(e) => setRssInput(e.target.value)}
                placeholder="Channel ID (UC...) ou URL /channel/UC..."
                className="w-full bg-surface-850 border border-surface-700 rounded px-2.5 py-1.5 text-zinc-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={rssName}
                  onChange={(e) => setRssName(e.target.value)}
                  placeholder="Nome"
                  className="bg-surface-850 border border-surface-700 rounded px-2.5 py-1.5 text-zinc-100"
                />
                <input
                  value={rssNiche}
                  onChange={(e) => setRssNiche(e.target.value)}
                  placeholder="Nicho"
                  className="bg-surface-850 border border-surface-700 rounded px-2.5 py-1.5 text-zinc-100"
                />
              </div>
              <button
                type="submit"
                className="w-full py-1.5 rounded bg-accent-500 hover:bg-accent-600 text-white font-medium"
              >
                Adicionar ao Monitor RSS
              </button>
            </form>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {rssChannels.map((c) => (
                <div
                  key={c.channelId}
                  className="p-2.5 rounded-lg bg-surface-900 border border-surface-700/70 flex items-center justify-between gap-2"
                >
                  <button onClick={() => handleLoadRssFeed(c.channelId)} className="text-left min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate">{c.name}</div>
                    <div className="text-[11px] text-zinc-500 truncate">{c.niche}</div>
                  </button>
                  <button
                    onClick={async () => setRssChannels(await window.darkplanner.removeTrackedRss(c.channelId))}
                    className="text-zinc-500 hover:text-rose-400"
                  >
                    <MaterialIcon name="close" size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {rssLoading ? (
              <p className="text-xs text-zinc-400">Carregando feed RSS oficial do YouTube...</p>
            ) : rssVideos.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Selecione um canal monitorado à esquerda para carregar os últimos vídeos publicados (sem consumir cota
                de API).
              </p>
            ) : (
              <div className="space-y-2.5">
                {rssVideos.map((v) => (
                  <div
                    key={v.videoId}
                    className="p-3 rounded-lg bg-surface-900 border border-surface-700/70 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={v.thumbnailUrl} alt={v.title} className="w-28 h-16 object-cover rounded shrink-0" />
                      <div className="min-w-0">
                        <button
                          onClick={() => window.darkplanner.openExternal(v.url)}
                          className="text-xs font-medium text-white hover:text-accent-400 text-left line-clamp-2"
                        >
                          {v.title}
                        </button>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {v.channelTitle} · {v.publishedAt.slice(0, 10)}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleSendToChannel(v.title)}
                      className="px-2.5 py-1.5 rounded bg-accent-500/20 hover:bg-accent-500/30 text-xs text-accent-300 shrink-0"
                    >
                      + Fila do Canal
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BANCO DE IDEIAS */}
      {tab === 'ideas' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <form onSubmit={handleManualIdea} className="p-4 rounded-lg bg-surface-900 border border-surface-700/70 grid grid-cols-12 gap-2.5 text-xs">
            <input
              value={ideaNiche}
              onChange={(e) => setIdeaNiche(e.target.value)}
              placeholder="Nicho"
              className="col-span-3 bg-surface-850 border border-surface-700 rounded px-2.5 py-2 text-zinc-100"
            />
            <input
              required
              value={ideaTitle}
              onChange={(e) => setIdeaTitle(e.target.value)}
              placeholder="Ideia de título vencedor..."
              className="col-span-5 bg-surface-850 border border-surface-700 rounded px-2.5 py-2 text-zinc-100"
            />
            <input
              value={ideaNotes}
              onChange={(e) => setIdeaNotes(e.target.value)}
              placeholder="Notas / gancho"
              className="col-span-2 bg-surface-850 border border-surface-700 rounded px-2.5 py-2 text-zinc-100"
            />
            <button
              type="submit"
              className="col-span-2 rounded bg-accent-500 hover:bg-accent-600 text-white font-medium"
            >
              Salvar Ideia
            </button>
          </form>

          <div className="space-y-2">
            {ideas.map((idea) => (
              <div
                key={idea.id}
                className="p-3.5 rounded-lg bg-surface-900 border border-surface-700/70 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] px-2 py-0.5 rounded bg-surface-800 text-zinc-300">{idea.niche}</span>
                    {idea.outlierScore !== undefined && (
                      <span className="text-[11px] font-mono text-emerald-400">{idea.outlierScore}x</span>
                    )}
                  </div>
                  <div className="text-sm font-medium text-white mt-1">{idea.titleIdea}</div>
                  {idea.notes && <div className="text-xs text-zinc-400 mt-0.5">{idea.notes}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleSendToChannel(idea.titleIdea)}
                    className="px-2.5 py-1.5 rounded bg-accent-500/20 hover:bg-accent-500/30 text-xs text-accent-300"
                  >
                    + Enviar p/ Canal
                  </button>
                  <button
                    onClick={async () => setIdeas(await window.darkplanner.deleteNicheIdea(idea.id))}
                    className="p-1.5 text-zinc-500 hover:text-rose-400"
                  >
                    <MaterialIcon name="delete_outline" size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
