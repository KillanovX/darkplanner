import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChannelRecord,
  NicheChannelCard,
  RssFeedVideo,
  SavedNicheIdea,
  TrackedRssChannel,
} from '../../types';
import { MaterialIcon } from '../MaterialIcon';

interface NicheFinderViewProps {
  onGoToSettings: () => void;
}

type FilterPill =
  | 'all'
  | 'potencial'
  | 'tracao'
  | 'idade_3_6m'
  | 'idade_6_12m'
  | 'outlier'
  | 'novo'
  | 'virais'
  | 'favorites'
  | 'dobra'
  | 'rss'
  | 'ideas';

const PILL_DESCRIPTIONS: Partial<Record<FilterPill, string>> = {
  all: 'Todos os canais descobertos e salvos no seu catálogo local.',
  potencial: 'Canais com até 150K inscritos, ritmo ativo (≥ 2 vid/mês) e ≥ 50K views/mês.',
  tracao: 'Canais com forte velocidade de crescimento (≥ 100K views/mês).',
  idade_3_6m: 'Canais jovens entre 3 e 6 meses de atividade validando nichos recentes.',
  idade_6_12m: 'Canais entre 6 e 12 meses de operação com tração consistente.',
  outlier: 'O melhor vídeo fez pelo menos 5x a média de views do canal (mínimo de 8 vídeos e um hit de 50 mil views).',
  novo: 'Canais criados nos últimos 12 meses.',
  favorites: 'Seus canais favoritados para referência rápida.',
  virais: 'Ranking dos vídeos com mais views descobertos em todos os canais do seu catálogo local.',
};

const DOBRA_ANGLES = [
  'Mistérios Não Resolvidos',
  'Histórias Proibidas / Esquecidas',
  'Bastidores Psicológicos',
  'Antes e Depois / Evolução',
  'Erros Fatais e Lições',
  'Fatos que a Escola Não Ensinou',
];

const DOBRA_FORMATS = [
  'Documentário 12-18 min',
  'Top 5 Curiosidades Rápidas',
  'Storytelling em 1ª Pessoa',
  'Linha do Tempo Visual',
  'Shorts / Reels 60s',
];

function fmtCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function fmtChannelAge(iso: string): string {
  const ms = Date.now() - (Date.parse(iso) || Date.now());
  const months = Math.max(1, Math.floor(ms / (30.4375 * 86_400_000)));
  const years = Math.floor(months / 12);
  const rem = months % 12;
  if (years > 0) return `${years}a ${rem}m postando`;
  return `${months}m postando`;
}

export const NicheFinderView: React.FC<NicheFinderViewProps> = ({ onGoToSettings }) => {
  const [pill, setPill] = useState<FilterPill>('all');
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [targetChannelId, setTargetChannelId] = useState<string>('');
  const [catalog, setCatalog] = useState<NicheChannelCard[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros completos
  const [searchText, setSearchText] = useState('');
  const [langFilter, setLangFilter] = useState('');
  const [subsFilter, setSubsFilter] = useState<'all' | 'small' | 'mid' | 'large'>('all');
  const [viewsFilter, setViewsFilter] = useState<'all' | '100k' | '1m' | '10m'>('all');
  const [videosFilter, setVideosFilter] = useState<'all' | 'lt20' | '20_100' | 'gt100'>('all');
  const [nicheFilter, setNicheFilter] = useState('');
  const [sortBy, setSortBy] = useState<'outlier' | 'viewsMonth' | 'subs' | 'newest'>('outlier');
  const [discovering, setDiscovering] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Dobra de Nicho
  const [baseNiche, setBaseNiche] = useState('História Antiga');

  // RSS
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
      const [ch, cat, tracked, saved] = await Promise.all([
        window.darkplanner.listChannels(),
        window.darkplanner.listNicheCatalog(),
        window.darkplanner.listTrackedRss(),
        window.darkplanner.listSavedIdeas(),
      ]);
      setChannels(ch);
      if (ch[0]) setTargetChannelId(ch[0].id);
      setCatalog(cat);
      setRssChannels(tracked);
      setIdeas(saved);
    })();
  }, []);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const uniqueNiches = useMemo(
    () => Array.from(new Set(catalog.map((c) => c.niche).filter(Boolean))).sort(),
    [catalog]
  );

  const counts = useMemo(
    () => ({
      all: catalog.length,
      potencial: catalog.filter((c) => c.tags.includes('potencial')).length,
      tracao: catalog.filter((c) => c.tags.includes('tracao')).length,
      idade_3_6m: catalog.filter((c) => c.tags.includes('idade_3_6m')).length,
      idade_6_12m: catalog.filter((c) => c.tags.includes('idade_6_12m')).length,
      outlier: catalog.filter((c) => c.tags.includes('outlier')).length,
      novo: catalog.filter((c) => c.tags.includes('novo')).length,
      favorites: catalog.filter((c) => c.favorite).length,
    }),
    [catalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return catalog
      .filter((c) => {
        if (pill === 'potencial' && !c.tags.includes('potencial')) return false;
        if (pill === 'tracao' && !c.tags.includes('tracao')) return false;
        if (pill === 'idade_3_6m' && !c.tags.includes('idade_3_6m')) return false;
        if (pill === 'idade_6_12m' && !c.tags.includes('idade_6_12m')) return false;
        if (pill === 'novo' && !c.tags.includes('novo')) return false;
        if (pill === 'outlier' && !c.tags.includes('outlier')) return false;
        if (pill === 'favorites' && !c.favorite) return false;
        if (langFilter && c.language.toLowerCase() !== langFilter) return false;
        if (nicheFilter && c.niche !== nicheFilter) return false;
        if (subsFilter === 'small' && c.subscriberCount > 50_000) return false;
        if (subsFilter === 'mid' && (c.subscriberCount <= 50_000 || c.subscriberCount > 300_000)) return false;
        if (subsFilter === 'large' && c.subscriberCount <= 300_000) return false;
        if (viewsFilter === '100k' && c.totalViews < 100_000) return false;
        if (viewsFilter === '1m' && c.totalViews < 1_000_000) return false;
        if (viewsFilter === '10m' && c.totalViews < 10_000_000) return false;
        if (videosFilter === 'lt20' && c.videoCount >= 20) return false;
        if (videosFilter === '20_100' && (c.videoCount < 20 || c.videoCount > 100)) return false;
        if (videosFilter === 'gt100' && c.videoCount <= 100) return false;
        if (q && !`${c.title} ${c.niche} ${c.language}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'viewsMonth') return b.viewsPerMonth - a.viewsPerMonth;
        if (sortBy === 'subs') return b.subscriberCount - a.subscriberCount;
        if (sortBy === 'newest') return b.publishedAt.localeCompare(a.publishedAt);
        return b.outlierRatio - a.outlierRatio;
      });
  }, [catalog, pill, searchText, langFilter, nicheFilter, subsFilter, viewsFilter, videosFilter, sortBy]);

  const viralVideos = useMemo(() => {
    const rows: Array<{
      videoId: string;
      title: string;
      thumbnailUrl: string;
      viewCount: number;
      url: string;
      channelTitle: string;
      niche: string;
      outlierRatio: number;
    }> = [];
    for (const ch of catalog) {
      for (const v of ch.topVideos) {
        rows.push({
          ...v,
          channelTitle: ch.title,
          niche: ch.niche,
          outlierRatio: ch.outlierRatio,
        });
      }
    }
    return rows.sort((a, b) => b.viewCount - a.viewCount).slice(0, 60);
  }, [catalog]);

  const handleDiscover = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchText).trim();
    if (!q) {
      setDiscoverError('Digite um nicho ou palavra-chave no campo de busca para descobrir canais via YouTube API.');
      return;
    }
    setDiscoverError(null);
    setDiscovering(true);
    try {
      const updated = await window.darkplanner.discoverNicheChannels({
        query: q,
        relevanceLanguage: langFilter || undefined,
        publishedAfterDays: 90,
        maxResults: 20,
      });
      setCatalog(updated);
      setPill('all');
      flash(`Catálogo atualizado (${updated.length} canais salvos localmente).`);
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : String(err));
    } finally {
      setDiscovering(false);
    }
  };

  const handleExportCatalogJson = () => {
    const blob = new Blob([JSON.stringify(catalog, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `darkplanner-niche-catalog-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCatalogFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as NicheChannelCard[];
      if (!Array.isArray(parsed)) throw new Error('JSON inválido (esperado array de canais).');
      const updated = await window.darkplanner.importNicheCatalog(parsed);
      setCatalog(updated);
      flash(`${parsed.length} canal(is) importado(s) para o catálogo local.`);
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : String(err));
    } finally {
      e.target.value = '';
    }
  };

  const handleSendToChannel = async (title: string) => {
    if (!targetChannelId) {
      flash('Crie um canal primeiro na aba Gestão de Canais.');
      return;
    }
    await window.darkplanner.addVideosBatch(targetChannelId, [title]);
    const chName = channels.find((c) => c.id === targetChannelId)?.name || 'canal';
    flash(`Título enviado para a fila de "${chName}".`);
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
      setRssVideos(await window.darkplanner.fetchRssVideos(channelId));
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

  const isCatalogView =
    pill === 'all' ||
    pill === 'potencial' ||
    pill === 'tracao' ||
    pill === 'idade_3_6m' ||
    pill === 'idade_6_12m' ||
    pill === 'novo' ||
    pill === 'outlier' ||
    pill === 'favorites';

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      {/* Header estilo v2.0.20 */}
      <header className="px-6 pt-5 pb-3 border-b border-surface-700/60 space-y-3.5 shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-500 flex items-center justify-center text-white shadow-lg shadow-accent-500/20">
              <MaterialIcon name="radar" size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-semibold text-white tracking-tight">Niche Finder</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-accent-500/15 text-accent-300 border border-accent-500/30">
                  {catalog.length} canais locais
                </span>
              </div>
              <p className="text-xs text-zinc-500">Descubra nichos e canais outliers em crescimento no YouTube</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-500">Enviar títulos para:</span>
            <select
              value={targetChannelId}
              onChange={(e) => setTargetChannelId(e.target.value)}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-200"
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
        </div>

        {/* Pills de Descoberta (paridade com v2.0.20) */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            {(
              [
                ['all', 'Todos', 'apps', counts.all],
                ['potencial', 'Potencial Forte', 'rocket_launch', counts.potencial],
                ['tracao', 'Tração Recente', 'trending_up', counts.tracao],
                ['idade_3_6m', '3–6m', 'schedule', counts.idade_3_6m],
                ['idade_6_12m', '6–12m', 'workspace_premium', counts.idade_6_12m],
                ['outlier', 'Outliers', 'bolt', counts.outlier],
                ['novo', 'Canais Novos', 'auto_awesome', counts.novo],
                ['virais', 'Vídeos Virais', 'whatshot', viralVideos.length || undefined],
                ['dobra', 'Dobra de Nicho', 'account_tree', undefined],
                ['rss', 'Monitor RSS', 'rss_feed', rssChannels.length || undefined],
                ['ideas', 'Ideias', 'lightbulb', ideas.length || undefined],
              ] as [FilterPill, string, string, number | undefined][]
            ).map(([id, label, icon, count]) => {
              const active = pill === id;
              const isOutlier = id === 'outlier';
              return (
                <button
                  key={id}
                  onClick={() => setPill(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors ${
                    active
                      ? isOutlier
                        ? 'bg-pink-500/15 border-pink-500/50 text-pink-300 font-medium'
                        : 'bg-accent-500/15 border-accent-500/40 text-white font-medium'
                      : 'bg-surface-900/60 border-surface-700/60 text-zinc-400 hover:text-zinc-200 hover:bg-surface-850'
                  }`}
                >
                  <MaterialIcon name={icon} size={14} />
                  <span>{label}</span>
                  {count !== undefined && (
                    <span
                      className={`px-1.5 rounded text-[10px] font-mono ${
                        isOutlier && active ? 'bg-pink-500/30 text-pink-200' : 'bg-surface-800 text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setPill(pill === 'favorites' ? 'all' : 'favorites')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors ${
              pill === 'favorites'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 font-medium'
                : 'bg-surface-900 border-surface-700 text-zinc-300 hover:text-white'
            }`}
          >
            <MaterialIcon name="favorite_border" size={15} />
            Favoritos ({counts.favorites})
          </button>
        </div>

        {/* Linha explicativa da aba ativa (como no print da v2.0.20) */}
        {PILL_DESCRIPTIONS[pill] && (
          <div className="text-[11px] text-zinc-400 pt-0.5">{PILL_DESCRIPTIONS[pill]}</div>
        )}
      </header>

      {feedback && (
        <div className="px-6 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-xs text-emerald-300 shrink-0">
          {feedback}
        </div>
      )}

      {/* VIEW: CATÁLOGO DE CANAIS (CARDS 3 COLUNAS) */}
      {isCatalogView && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Barra de busca e filtros completos */}
          <div className="px-6 py-3 bg-surface-900/40 border-b border-surface-700/60 flex flex-wrap items-center gap-2 text-xs shrink-0">
            <div className="flex-1 min-w-[220px] relative">
              <MaterialIcon name="search" size={16} className="text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleDiscover()}
                placeholder="Buscar por nome, nicho ou descobrir novos canais..."
                className="w-full bg-surface-900 border border-surface-700 rounded-lg pl-9 pr-3 py-2 text-zinc-100"
              />
            </div>

            <select
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-2 text-zinc-300"
            >
              <option value="">Idioma</option>
              <option value="pt">PT</option>
              <option value="en">EN</option>
              <option value="es">ES</option>
            </select>

            <select
              value={subsFilter}
              onChange={(e) => setSubsFilter(e.target.value as 'all' | 'small' | 'mid' | 'large')}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-2 text-zinc-300"
            >
              <option value="all">Inscritos</option>
              <option value="small">&lt; 50K</option>
              <option value="mid">50K – 300K</option>
              <option value="large">&gt; 300K</option>
            </select>

            <select
              value={viewsFilter}
              onChange={(e) => setViewsFilter(e.target.value as 'all' | '100k' | '1m' | '10m')}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-2 text-zinc-300"
            >
              <option value="all">Views</option>
              <option value="100k">100K+</option>
              <option value="1m">1M+</option>
              <option value="10m">10M+</option>
            </select>

            <select
              value={videosFilter}
              onChange={(e) => setVideosFilter(e.target.value as 'all' | 'lt20' | '20_100' | 'gt100')}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-2 text-zinc-300"
            >
              <option value="all">Vídeos</option>
              <option value="lt20">&lt; 20</option>
              <option value="20_100">20 – 100</option>
              <option value="gt100">&gt; 100</option>
            </select>

            {uniqueNiches.length > 0 && (
              <select
                value={nicheFilter}
                onChange={(e) => setNicheFilter(e.target.value)}
                className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-2 text-zinc-300 max-w-[140px]"
              >
                <option value="">Categoria</option>
                {uniqueNiches.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'outlier' | 'viewsMonth' | 'subs' | 'newest')}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-2 text-zinc-300"
            >
              <option value="outlier">Ordenar: Outlier</option>
              <option value="viewsMonth">Views / mês</option>
              <option value="subs">Inscritos</option>
              <option value="newest">Mais novos</option>
            </select>

            <button
              onClick={() => handleDiscover()}
              disabled={discovering}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-500 hover:bg-accent-600 disabled:opacity-50 text-white font-medium"
            >
              <MaterialIcon name="travel_explore" size={16} />
              {discovering ? 'Buscando...' : 'Descobrir'}
            </button>

            <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportCatalogFile} className="hidden" />
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Importar catálogo JSON"
              className="p-2 rounded-lg bg-surface-900 border border-surface-700 text-zinc-400 hover:text-white"
            >
              <MaterialIcon name="upload_file" size={16} />
            </button>
            {catalog.length > 0 && (
              <button
                onClick={handleExportCatalogJson}
                title="Exportar catálogo JSON"
                className="p-2 rounded-lg bg-surface-900 border border-surface-700 text-zinc-400 hover:text-white"
              >
                <MaterialIcon name="download" size={16} />
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {discoverError && (
              <div className="mb-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4 text-xs text-amber-200">
                <span>{discoverError}</span>
                <button
                  onClick={onGoToSettings}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-medium shrink-0"
                >
                  Configurar YouTube API Key
                </button>
              </div>
            )}

            {filteredCatalog.length === 0 ? (
              <div className="p-12 rounded-xl border border-dashed border-surface-700 text-center space-y-2.5">
                <MaterialIcon name="radar" size={38} className="text-zinc-600" />
                <p className="text-sm font-medium text-zinc-200">Nenhum canal neste filtro ainda</p>
                <p className="text-xs text-zinc-500 max-w-lg mx-auto">
                  Digite um nicho acima e clique em <strong>Descobrir</strong> (YouTube Data API v3 gratuita) para
                  alimentar seu catálogo local de canais, ou importe um arquivo JSON da comunidade.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredCatalog.map((ch) => (
                  <div
                    key={ch.channelId}
                    className="rounded-xl bg-surface-900 border border-surface-700/80 hover:border-accent-500/40 transition-colors p-4 flex flex-col gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          {ch.avatarUrl ? (
                            <img src={ch.avatarUrl} alt={ch.title} className="w-10 h-10 rounded-full object-cover bg-surface-800" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-surface-800 flex items-center justify-center text-xs font-bold text-accent-400">
                              {ch.title.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-surface-950 border border-surface-700 text-[8px] font-mono text-zinc-300 uppercase">
                            {ch.language.slice(0, 2)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <button
                            onClick={() => window.darkplanner.openExternal(`https://www.youtube.com/channel/${ch.channelId}`)}
                            className="text-sm font-semibold text-white hover:text-accent-400 truncate block text-left"
                          >
                            {ch.title}
                          </button>
                          <div className="text-[11px] text-zinc-500 truncate">{ch.niche}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {ch.tags.includes('outlier') && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-pink-500/15 text-pink-300 border border-pink-500/30">
                            Outlier
                          </span>
                        )}
                        <button
                          onClick={async () => setCatalog(await window.darkplanner.toggleFavoriteNicheChannel(ch.channelId))}
                          className={`p-1 rounded hover:bg-surface-800 ${ch.favorite ? 'text-rose-400' : 'text-zinc-500 hover:text-zinc-200'}`}
                        >
                          <MaterialIcon name={ch.favorite ? 'favorite' : 'favorite_border'} size={17} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {ch.topVideos.slice(0, 3).map((v) => (
                        <button
                          key={v.videoId}
                          onClick={() => handleSendToChannel(v.title)}
                          title={`Enviar "${v.title}" para a fila do canal`}
                          className="relative aspect-video rounded-md overflow-hidden bg-surface-850 group"
                        >
                          <img src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white">
                            {fmtCompact(v.viewCount)}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                      <div>
                        <div className="text-sm font-bold text-white font-mono">{fmtCompact(ch.subscriberCount)}</div>
                        <div className="text-[9px] uppercase tracking-wider text-zinc-500">Inscritos</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white font-mono">{fmtCompact(ch.totalViews)}</div>
                        <div className="text-[9px] uppercase tracking-wider text-zinc-500">Views</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white font-mono">{ch.videoCount}</div>
                        <div className="text-[9px] uppercase tracking-wider text-zinc-500">Vídeos</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-amber-400 font-mono">{ch.outlierRatio}x</div>
                        <div className="text-[9px] uppercase tracking-wider text-zinc-500">Outlier</div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-surface-700/60 flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="truncate">
                        {fmtChannelAge(ch.publishedAt)} · {ch.videosPerMonth} vid/mês · {fmtCompact(ch.viewsPerMonth)}/mês
                      </span>
                      <button
                        onClick={async () => setCatalog(await window.darkplanner.removeNicheCatalogChannel(ch.channelId))}
                        title="Remover do catálogo local"
                        className="text-zinc-600 hover:text-rose-400 shrink-0 ml-2"
                      >
                        <MaterialIcon name="close" size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW: VÍDEOS VIRAIS */}
      {pill === 'virais' && (
        <div className="flex-1 overflow-y-auto p-6">
          {viralVideos.length === 0 ? (
            <div className="p-10 rounded-xl border border-dashed border-surface-700 text-center text-xs text-zinc-500">
              Descubra canais na aba Todos para listar automaticamente os vídeos mais virais do seu catálogo local.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {viralVideos.map((v) => (
                <div key={v.videoId} className="rounded-xl bg-surface-900 border border-surface-700/80 overflow-hidden flex flex-col">
                  <div className="relative aspect-video bg-surface-850">
                    <img src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-xs font-mono font-semibold text-white">
                      {fmtCompact(v.viewCount)} views
                    </span>
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                    <div>
                      <button
                        onClick={() => window.darkplanner.openExternal(v.url)}
                        className="text-xs font-semibold text-white hover:text-accent-400 text-left line-clamp-2"
                      >
                        {v.title}
                      </button>
                      <div className="text-[11px] text-zinc-500 mt-1">
                        {v.channelTitle} · {v.niche}
                      </div>
                    </div>
                    <button
                      onClick={() => handleSendToChannel(v.title)}
                      className="w-full py-1.5 rounded-lg bg-accent-500/15 hover:bg-accent-500/25 border border-accent-500/30 text-xs text-accent-300 font-medium"
                    >
                      + Enviar título para fila do canal
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW: DOBRA DE NICHO */}
      {pill === 'dobra' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="p-4 rounded-xl bg-surface-900 border border-surface-700/80 flex items-center gap-3">
            <input
              value={baseNiche}
              onChange={(e) => setBaseNiche(e.target.value)}
              placeholder="Digite um nicho amplo (ex.: História, Finanças, Psicologia, Espaço)..."
              className="flex-1 bg-surface-850 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white"
            />
            <span className="text-xs text-zinc-500">Gera combinações de micro-nichos automaticamente</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {DOBRA_ANGLES.map((angle, idx) => {
              const format = DOBRA_FORMATS[idx % DOBRA_FORMATS.length];
              const combo = `${baseNiche.trim() || 'Nicho'} — ${angle}`;
              return (
                <div key={angle} className="p-4 rounded-xl bg-surface-900 border border-surface-700/70 space-y-3">
                  <div className="text-[11px] font-mono text-accent-400">{format}</div>
                  <div className="text-sm font-semibold text-white">{combo}</div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => {
                        setSearchText(combo);
                        setPill('all');
                        handleDiscover(combo);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-accent-500/15 hover:bg-accent-500/25 text-xs text-accent-300 font-medium"
                    >
                      Pesquisar Outliers
                    </button>
                    <button
                      onClick={async () => {
                        setIdeas(
                          await window.darkplanner.saveNicheIdea({
                            niche: baseNiche.trim() || 'Geral',
                            subniche: angle,
                            titleIdea: combo,
                            notes: `Formato sugerido: ${format}`,
                          })
                        );
                        flash('Subnicho salvo no Banco de Ideias.');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-800 hover:bg-surface-700 text-xs text-zinc-300"
                    >
                      Salvar Ideia
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW: MONITOR RSS */}
      {pill === 'rss' && (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-80 border-r border-surface-700/70 p-4 flex flex-col gap-4 bg-surface-900/40">
            <form onSubmit={handleAddRss} className="space-y-2.5 text-xs">
              <div className="font-medium text-zinc-200">Monitorar canal via RSS (sem API Key)</div>
              {rssError && <div className="p-2 rounded bg-rose-500/15 text-rose-300">{rssError}</div>}
              <input
                required
                value={rssInput}
                onChange={(e) => setRssInput(e.target.value)}
                placeholder="Channel ID (UC...) ou URL /channel/UC..."
                className="w-full bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={rssName}
                  onChange={(e) => setRssName(e.target.value)}
                  placeholder="Nome"
                  className="bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
                />
                <input
                  value={rssNiche}
                  onChange={(e) => setRssNiche(e.target.value)}
                  placeholder="Nicho"
                  className="bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
                />
              </div>
              <button type="submit" className="w-full py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-white font-medium">
                Adicionar Canal RSS
              </button>
            </form>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {rssChannels.map((c) => (
                <div key={c.channelId} className="p-2.5 rounded-lg bg-surface-900 border border-surface-700/70 flex items-center justify-between gap-2">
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
              <p className="text-xs text-zinc-500">Selecione um canal à esquerda para listar os vídeos recentes.</p>
            ) : (
              <div className="space-y-2.5">
                {rssVideos.map((v) => (
                  <div key={v.videoId} className="p-3 rounded-lg bg-surface-900 border border-surface-700/70 flex items-center justify-between gap-4">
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
                      className="px-2.5 py-1.5 rounded-lg bg-accent-500/20 hover:bg-accent-500/30 text-xs text-accent-300 shrink-0"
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

      {/* VIEW: BANCO DE IDEIAS */}
      {pill === 'ideas' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <form onSubmit={handleManualIdea} className="p-4 rounded-xl bg-surface-900 border border-surface-700/70 grid grid-cols-12 gap-2.5 text-xs">
            <input
              value={ideaNiche}
              onChange={(e) => setIdeaNiche(e.target.value)}
              placeholder="Nicho"
              className="col-span-3 bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-100"
            />
            <input
              required
              value={ideaTitle}
              onChange={(e) => setIdeaTitle(e.target.value)}
              placeholder="Ideia de título vencedor..."
              className="col-span-5 bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-100"
            />
            <input
              value={ideaNotes}
              onChange={(e) => setIdeaNotes(e.target.value)}
              placeholder="Notas / gancho"
              className="col-span-2 bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-100"
            />
            <button type="submit" className="col-span-2 rounded-lg bg-accent-500 hover:bg-accent-600 text-white font-medium">
              Salvar Ideia
            </button>
          </form>

          <div className="space-y-2">
            {ideas.map((idea) => (
              <div key={idea.id} className="p-3.5 rounded-xl bg-surface-900 border border-surface-700/70 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="text-[11px] px-2 py-0.5 rounded bg-surface-800 text-zinc-300">{idea.niche}</span>
                  <div className="text-sm font-medium text-white mt-1">{idea.titleIdea}</div>
                  {idea.notes && <div className="text-xs text-zinc-400 mt-0.5">{idea.notes}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleSendToChannel(idea.titleIdea)}
                    className="px-2.5 py-1.5 rounded-lg bg-accent-500/20 hover:bg-accent-500/30 text-xs text-accent-300"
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
