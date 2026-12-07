import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChannelRecord,
  FavoriteVideoRecord,
  NicheChannelCard,
  NicheTag,
  RssFeedVideo,
  SavedNicheIdea,
  TrackedRssChannel,
} from '../../types';
import { buildDemoNicheCatalog } from '../../lib/nicheSeed';
import { matchesMonetizedMenu } from '../../lib/nicheClassifier';
import { MaterialIcon } from '../MaterialIcon';
import { NicheFoldingMap } from './NicheFoldingMap';

interface NicheFinderViewProps {
  onGoToSettings: () => void;
}

type FilterPill =
  | 'explodindo'
  | 'subindo'
  | 'alta_tracao'
  | 'potencial'
  | 'tracao'
  | 'monetizado_3_6m'
  | 'monetizado_6_12m'
  | 'outlier'
  | 'novo'
  | 'all'
  | 'virais'
  | 'favorites'
  | 'dobra'
  | 'rss'
  | 'ideas';

const LANGUAGE_OPTIONS: Array<{ value: string; label: string; short: string }> = [
  { value: 'en', label: 'Inglês (EN)', short: 'EN' },
  { value: 'pt', label: 'Português (PT)', short: 'PT' },
  { value: 'es', label: 'Espanhol (ES)', short: 'ES' },
  { value: 'en-US', label: 'Inglês (US)', short: 'US' },
  { value: 'de', label: 'Alemão (DE)', short: 'DE' },
  { value: 'pl', label: 'Polonês (PL)', short: 'PL' },
  { value: 'fr', label: 'Francês (FR)', short: 'FR' },
  { value: 'ru', label: 'Russo (RU)', short: 'RU' },
  { value: 'it', label: 'Italiano (IT)', short: 'IT' },
];

const PILL_DESCRIPTIONS: Partial<Record<FilterPill, string>> = {
  explodindo: 'Canais com menos de 15 dias e mais de 100 mil views.',
  subindo: 'Canais com menos de 15 dias e entre 50 mil e 100 mil views.',
  alta_tracao: 'Entre 15 e 60 dias e mais de 500 mil views.',
  potencial: 'Entre 15 e 60 dias com 100 mil a 500 mil views.',
  tracao: 'Entre 60 e 90 dias e mais de 200 mil views.',
  monetizado_3_6m:
    'Canais monetizados com 3 a 6 meses de postagem: aprovados no programa de parcerias e ainda no começo.',
  monetizado_6_12m:
    'Canais monetizados com 6 a 12 meses de postagem: receita comprovada e nicho validado.',
  outlier:
    'O melhor vídeo fez pelo menos 5x a média de views do canal (mínimo de 8 vídeos e um hit de 50 mil views).',
  novo: 'Canais com até 12 meses de postagem.',
  all: 'Todos os canais salvos no seu catálogo local.',
  favorites: 'Seus canais e vídeos favoritados para referência rápida.',
  virais: 'Ranking dos vídeos com mais views descobertos nos canais do catálogo.',
};

const TAG_BADGE_MAP: Record<NicheTag, { label: string; className: string }> = {
  explodindo: { label: 'Explodindo', className: 'bg-rose-500/15 text-rose-300 border-rose-500/40' },
  subindo: { label: 'Subindo', className: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
  alta_tracao: { label: 'Alta Tração', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  potencial: { label: 'Potencial', className: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  tracao: { label: 'Tração', className: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40' },
  monetizado_3_6m: { label: 'Monetizado 3–6m', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  monetizado_6_12m: { label: 'Monetizado 6–12m', className: 'bg-teal-500/15 text-teal-300 border-teal-500/40' },
  outlier: { label: 'Outlier', className: 'bg-pink-500/15 text-pink-300 border-pink-500/40' },
  novo: { label: 'Novo', className: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30' },
};

const AUTO_DISCOVER_PACKS: Record<string, Array<{ query: string; days: number }>> = {
  pt: [
    { query: 'documentário história antiga mistérios', days: 15 },
    { query: 'estoicismo psicologia comportamento', days: 30 },
    { query: 'curiosidades ciência espaço oceano', days: 60 },
    { query: 'histórias reais crimes mistérios não resolvidos', days: 90 },
    { query: 'biografia grandes fortunas impérios', days: 30 },
    { query: 'mitologia civilizações perdidas documentário', days: 15 },
    { query: 'psicologia sombria manipulação sinais', days: 60 },
    { query: 'curiosidades bizarras história proibida', days: 90 },
  ],
  en: [
    { query: 'ancient history documentary forgotten civilizations', days: 15 },
    { query: 'stoicism dark psychology self improvement', days: 30 },
    { query: 'unsolved mysteries deep sea space facts', days: 60 },
    { query: 'movie breakdown sci-fi lore explained', days: 90 },
    { query: 'hidden history empires rise and fall', days: 15 },
    { query: 'psychology facts human behavior', days: 30 },
    { query: 'true mystery documentary faceless', days: 60 },
    { query: 'finance history billionaires documentary', days: 90 },
  ],
  es: [
    { query: 'documental historia antigua civilizaciones perdidas', days: 15 },
    { query: 'estoicismo psicología oscura disciplina', days: 30 },
    { query: 'misterios sin resolver ciencia universo', days: 60 },
    { query: 'psicología del dinero historia fortunas', days: 90 },
  ],
  default: [
    { query: 'history documentary', days: 15 },
    { query: 'psychology stoicism', days: 30 },
    { query: 'unsolved mysteries science', days: 60 },
    { query: 'cinema breakdown documentary', days: 90 },
  ],
};

function getAutoDiscoverBatch(langFilter: string, categoryFilter: string, batchIndex: number): Array<{ query: string; days: number }> {
  if (categoryFilter) {
    const suffix = langFilter === 'pt' ? 'documentário canal dark' : langFilter === 'es' ? 'documental historia' : 'documentary';
    return [
      { query: `${categoryFilter} ${suffix}`, days: 15 },
      { query: `${categoryFilter} ${suffix}`, days: 60 },
    ];
  }
  const baseLang = langFilter.toLowerCase().split('-')[0];
  const pool = AUTO_DISCOVER_PACKS[baseLang] || (baseLang ? AUTO_DISCOVER_PACKS.default : [...AUTO_DISCOVER_PACKS.pt.slice(0, 4), ...AUTO_DISCOVER_PACKS.en.slice(0, 4)]);
  const batchSize = Math.min(4, pool.length);
  const start = (batchIndex * batchSize) % pool.length;
  const out: Array<{ query: string; days: number }> = [];
  for (let i = 0; i < batchSize; i++) {
    out.push(pool[(start + i) % pool.length]);
  }
  return out;
}

function fmtCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function getChannelDaysActive(iso: string): number {
  const ms = Date.now() - (Date.parse(iso) || Date.now());
  return Math.max(1, Math.floor(ms / 86_400_000));
}

function fmtChannelAge(iso: string): string {
  const days = getChannelDaysActive(iso);
  if (days < 30) return `${days}d postando`;
  const months = Math.max(1, Math.floor(days / 30.4375));
  const years = Math.floor(months / 12);
  const rem = months % 12;
  if (years > 0) return rem > 0 ? `${years}a ${rem}m postando` : `${years}a postando`;
  return `${months}m postando`;
}

function langShortCode(lang: string): string {
  const lower = lang.toLowerCase();
  if (lower === 'en-us') return 'US';
  return lower.slice(0, 2).toUpperCase();
}

function matchesLanguage(channelLang: string, filterLang: string): boolean {
  if (!filterLang) return true;
  const ch = channelLang.toLowerCase();
  const fl = filterLang.toLowerCase();
  if (fl === 'en') return ch === 'en' || ch.startsWith('en-');
  return ch === fl;
}

function primaryBadgeTag(ch: NicheChannelCard, activePill: FilterPill): NicheTag | null {
  if (
    activePill !== 'all' &&
    activePill !== 'favorites' &&
    activePill !== 'virais' &&
    activePill !== 'dobra' &&
    activePill !== 'rss' &&
    activePill !== 'ideas' &&
    ch.tags.includes(activePill)
  ) {
    return activePill;
  }
  const priority: NicheTag[] = [
    'explodindo',
    'subindo',
    'alta_tracao',
    'potencial',
    'tracao',
    'outlier',
    'monetizado_3_6m',
    'monetizado_6_12m',
    'novo',
  ];
  return priority.find((t) => ch.tags.includes(t)) ?? null;
}

export const NicheFinderView: React.FC<NicheFinderViewProps> = ({ onGoToSettings }) => {
  const [pill, setPill] = useState<FilterPill>('explodindo');
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [targetChannelId, setTargetChannelId] = useState<string>('');
  const [catalog, setCatalog] = useState<NicheChannelCard[]>([]);
  const [favoriteVideos, setFavoriteVideos] = useState<FavoriteVideoRecord[]>([]);
  const [favoritesTab, setFavoritesTab] = useState<'all' | 'channels' | 'videos'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtros principais
  const [searchText, setSearchText] = useState('');
  const [langFilter, setLangFilter] = useState('');
  const [subsFilter, setSubsFilter] = useState<'all' | 'lt10k' | '10k_50k' | '50k_300k' | 'gt300k'>('all');
  const [viewsFilter, setViewsFilter] = useState<'all' | '50k' | '100k' | '500k' | '1m' | '10m'>('all');
  const [videosFilter, setVideosFilter] = useState<'all' | 'lt10' | '10_50' | '50_150' | 'gt150'>('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [monetizedFilter, setMonetizedFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [sortBy, setSortBy] = useState<'views' | 'outlier' | 'viewsMonth' | 'subs' | 'faceless' | 'newest'>('views');

  // Filtro avançado
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [minFaceless, setMinFaceless] = useState<number>(0);
  const [minVideosPerMonth, setMinVideosPerMonth] = useState<number>(0);
  const [maxAgeDays, setMaxAgeDays] = useState<number>(0);
  const [minOutlier, setMinOutlier] = useState<number>(0);
  const [hideDemo, setHideDemo] = useState<boolean>(false);
  const [excludeMonetizedInOtherMenus, setExcludeMonetizedInOtherMenus] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dp3_exclude_monetized_other_menus') !== '0';
    } catch {
      return true;
    }
  });

  const handleToggleExcludeMonetized = () => {
    setExcludeMonetizedInOtherMenus((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('dp3_exclude_monetized_other_menus', next ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const [discovering, setDiscovering] = useState(false);
  const [discoverProgress, setDiscoverProgress] = useState<string | null>(null);
  const [discoverBatchIdx, setDiscoverBatchIdx] = useState(0);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      const [ch, cat, favVids, tracked, saved] = await Promise.all([
        window.darkplanner.listChannels(),
        window.darkplanner.listNicheCatalog(),
        window.darkplanner.listFavoriteVideos(),
        window.darkplanner.listTrackedRss(),
        window.darkplanner.listSavedIdeas(),
      ]);
      setChannels(ch);
      if (ch[0]) setTargetChannelId(ch[0].id);

      // Se o catálogo inicial estiver vazio e o usuário não dispensou o demo, carrega o seed sintético
      if (cat.length === 0 && localStorage.getItem('dp3_demo_dismissed') !== '1') {
        const seeded = await window.darkplanner.importNicheCatalog(buildDemoNicheCatalog());
        setCatalog(seeded);
      } else {
        setCatalog(cat);
      }

      setFavoriteVideos(favVids);
      setRssChannels(tracked);
      setIdeas(saved);
    })();
  }, []);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const favVideoIds = useMemo(() => new Set(favoriteVideos.map((v) => v.videoId)), [favoriteVideos]);
  const hasDemoItems = useMemo(() => catalog.some((c) => c.isDemo), [catalog]);

  const uniqueCategories = useMemo(
    () => Array.from(new Set(catalog.map((c) => c.category).filter(Boolean))).sort(),
    [catalog]
  );

  const activeAdvancedCount = useMemo(() => {
    let n = 0;
    if (minFaceless > 0) n++;
    if (minVideosPerMonth > 0) n++;
    if (maxAgeDays > 0) n++;
    if (minOutlier > 0) n++;
    if (hideDemo) n++;
    return n;
  }, [minFaceless, minVideosPerMonth, maxAgeDays, minOutlier, hideDemo]);

  const counts = useMemo(
    () => ({
      all: catalog.length,
      explodindo: catalog.filter((c) => c.tags.includes('explodindo')).length,
      subindo: catalog.filter((c) => c.tags.includes('subindo')).length,
      alta_tracao: catalog.filter((c) => c.tags.includes('alta_tracao')).length,
      potencial: catalog.filter((c) => c.tags.includes('potencial')).length,
      tracao: catalog.filter((c) => c.tags.includes('tracao')).length,
      monetizado_3_6m: catalog.filter((c) => matchesMonetizedMenu(c, 'monetizado_3_6m', excludeMonetizedInOtherMenus)).length,
      monetizado_6_12m: catalog.filter((c) => matchesMonetizedMenu(c, 'monetizado_6_12m', excludeMonetizedInOtherMenus)).length,
      outlier: catalog.filter((c) => c.tags.includes('outlier')).length,
      novo: catalog.filter((c) => c.tags.includes('novo')).length,
      favChannels: catalog.filter((c) => c.favorite).length,
      favoritesTotal: catalog.filter((c) => c.favorite).length + favoriteVideos.length,
    }),
    [catalog, favoriteVideos, excludeMonetizedInOtherMenus]
  );

  const matchesCommonFilters = (c: NicheChannelCard, q: string): boolean => {
    if (!matchesLanguage(c.language, langFilter)) return false;
    if (categoryFilter && c.category !== categoryFilter) return false;
    if (monetizedFilter === 'yes' && !c.monetized) return false;
    if (monetizedFilter === 'no' && c.monetized) return false;
    if (subsFilter === 'lt10k' && c.subscriberCount >= 10_000) return false;
    if (subsFilter === '10k_50k' && (c.subscriberCount < 10_000 || c.subscriberCount > 50_000)) return false;
    if (subsFilter === '50k_300k' && (c.subscriberCount <= 50_000 || c.subscriberCount > 300_000)) return false;
    if (subsFilter === 'gt300k' && c.subscriberCount <= 300_000) return false;
    if (viewsFilter === '50k' && c.totalViews < 50_000) return false;
    if (viewsFilter === '100k' && c.totalViews < 100_000) return false;
    if (viewsFilter === '500k' && c.totalViews < 500_000) return false;
    if (viewsFilter === '1m' && c.totalViews < 1_000_000) return false;
    if (viewsFilter === '10m' && c.totalViews < 10_000_000) return false;
    if (videosFilter === 'lt10' && c.videoCount >= 10) return false;
    if (videosFilter === '10_50' && (c.videoCount < 10 || c.videoCount > 50)) return false;
    if (videosFilter === '50_150' && (c.videoCount <= 50 || c.videoCount > 150)) return false;
    if (videosFilter === 'gt150' && c.videoCount <= 150) return false;
    if (minFaceless > 0 && (c.facelessPct ?? 0) < minFaceless) return false;
    if (minVideosPerMonth > 0 && c.videosPerMonth < minVideosPerMonth) return false;
    if (maxAgeDays > 0 && getChannelDaysActive(c.publishedAt) > maxAgeDays) return false;
    if (minOutlier > 0 && c.outlierRatio < minOutlier) return false;
    if (hideDemo && c.isDemo) return false;
    if (q && !`${c.title} ${c.category} ${c.niche} ${c.language}`.toLowerCase().includes(q)) return false;
    return true;
  };

  const filteredCatalog = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return catalog
      .filter((c) => {
        if (pill === 'explodindo' && !c.tags.includes('explodindo')) return false;
        if (pill === 'subindo' && !c.tags.includes('subindo')) return false;
        if (pill === 'alta_tracao' && !c.tags.includes('alta_tracao')) return false;
        if (pill === 'potencial' && !c.tags.includes('potencial')) return false;
        if (pill === 'tracao' && !c.tags.includes('tracao')) return false;
        if (pill === 'monetizado_3_6m' && !matchesMonetizedMenu(c, 'monetizado_3_6m', excludeMonetizedInOtherMenus)) return false;
        if (pill === 'monetizado_6_12m' && !matchesMonetizedMenu(c, 'monetizado_6_12m', excludeMonetizedInOtherMenus)) return false;
        if (pill === 'novo' && !c.tags.includes('novo')) return false;
        if (pill === 'outlier' && !c.tags.includes('outlier')) return false;
        if (pill === 'favorites' && !c.favorite) return false;
        return matchesCommonFilters(c, q);
      })
      .sort((a, b) => {
        if (sortBy === 'views') return b.totalViews - a.totalViews;
        if (sortBy === 'viewsMonth') return b.viewsPerMonth - a.viewsPerMonth;
        if (sortBy === 'subs') return b.subscriberCount - a.subscriberCount;
        if (sortBy === 'faceless') return (b.facelessPct ?? 0) - (a.facelessPct ?? 0);
        if (sortBy === 'newest') return b.publishedAt.localeCompare(a.publishedAt);
        return b.outlierRatio - a.outlierRatio;
      });
  }, [
    catalog,
    pill,
    searchText,
    langFilter,
    categoryFilter,
    monetizedFilter,
    subsFilter,
    viewsFilter,
    videosFilter,
    minFaceless,
    minVideosPerMonth,
    maxAgeDays,
    minOutlier,
    hideDemo,
    excludeMonetizedInOtherMenus,
    sortBy,
  ]);

  const viralVideos = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const rows: Array<{
      videoId: string;
      title: string;
      thumbnailUrl: string;
      viewCount: number;
      url: string;
      channelId: string;
      channelTitle: string;
      niche: string;
      category: string;
      language: string;
      monetized: boolean;
      outlierRatio: number;
    }> = [];
    for (const ch of catalog) {
      if (!matchesLanguage(ch.language, langFilter)) continue;
      if (categoryFilter && ch.category !== categoryFilter) continue;
      if (monetizedFilter === 'yes' && !ch.monetized) continue;
      if (monetizedFilter === 'no' && ch.monetized) continue;
      if (hideDemo && ch.isDemo) continue;
      for (const v of ch.topVideos) {
        if (q && !`${v.title} ${ch.title} ${ch.niche} ${ch.category}`.toLowerCase().includes(q)) continue;
        rows.push({
          ...v,
          channelId: ch.channelId,
          channelTitle: ch.title,
          niche: ch.niche,
          category: ch.category,
          language: ch.language,
          monetized: ch.monetized,
          outlierRatio: ch.outlierRatio,
        });
      }
    }
    return rows.sort((a, b) => b.viewCount - a.viewCount).slice(0, 60);
  }, [catalog, searchText, langFilter, categoryFilter, monetizedFilter, hideDemo]);

  const resetAllFilters = () => {
    setSearchText('');
    setLangFilter('');
    setSubsFilter('all');
    setViewsFilter('all');
    setVideosFilter('all');
    setCategoryFilter('');
    setMonetizedFilter('all');
    setMinFaceless(0);
    setMinVideosPerMonth(0);
    setMaxAgeDays(0);
    setMinOutlier(0);
    setHideDemo(false);
  };

  const handleToggleFavoriteVideo = async (
    video: Omit<FavoriteVideoRecord, 'savedAt'>,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const updated = await window.darkplanner.toggleFavoriteVideo(video);
    setFavoriteVideos(updated);
    const isNowFav = updated.some((v) => v.videoId === video.videoId);
    flash(isNowFav ? 'Vídeo adicionado aos Favoritos.' : 'Vídeo removido dos Favoritos.');
  };

  const handleToggleMonetized = async (channelId: string) => {
    const updated = await window.darkplanner.toggleMonetizedNicheChannel(channelId);
    setCatalog(updated);
    flash('Status de monetização atualizado e seções recalculadas.');
  };

  const handleClearDemo = async () => {
    localStorage.setItem('dp3_demo_dismissed', '1');
    const updated = await window.darkplanner.clearDemoNicheCatalog();
    setCatalog(updated);
    flash('Canais de demonstração removidos.');
  };

  const handleRestoreDemo = async () => {
    localStorage.removeItem('dp3_demo_dismissed');
    const updated = await window.darkplanner.importNicheCatalog(buildDemoNicheCatalog());
    setCatalog(updated);
    flash('Catálogo de demonstração restaurado com exemplos em todas as 9 seções.');
  };

  const handleDiscover = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchText).trim();
    setDiscoverError(null);
    setDiscovering(true);
    try {
      if (q) {
        setDiscoverProgress(`Buscando "${q}"...`);
        const updated = await window.darkplanner.discoverNicheChannels({
          query: q,
          relevanceLanguage: langFilter || undefined,
          publishedAfterDays: 90,
          maxResults: 25,
        });
        setCatalog(updated);
        setPill('all');
        const realCount = updated.filter((c) => !c.isDemo).length;
        flash(`Descoberta concluída: ${realCount} canal(is) real(is) no catálogo.`);
      } else {
        const batch = getAutoDiscoverBatch(langFilter, categoryFilter, discoverBatchIdx);
        let latest = catalog;
        for (let i = 0; i < batch.length; i++) {
          const item = batch[i];
          setDiscoverProgress(`Varrendo ${i + 1}/${batch.length}: ${item.query.slice(0, 28)}...`);
          latest = await window.darkplanner.discoverNicheChannels({
            query: item.query,
            relevanceLanguage: langFilter || undefined,
            publishedAfterDays: item.days,
            maxResults: 20,
          });
          setCatalog(latest);
        }
        setDiscoverBatchIdx((n) => n + 1);
        setPill('all');
        const realCount = latest.filter((c) => !c.isDemo).length;
        flash(`Varredura automática concluída (${batch.length} nichos): ${realCount} canal(is) real(is) descoberto(s).`);
      }
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : String(err));
    } finally {
      setDiscovering(false);
      setDiscoverProgress(null);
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
      flash(`${parsed.length} canal(is) importado(s) e classificados no catálogo local.`);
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
    pill === 'explodindo' ||
    pill === 'subindo' ||
    pill === 'alta_tracao' ||
    pill === 'potencial' ||
    pill === 'tracao' ||
    pill === 'monetizado_3_6m' ||
    pill === 'monetizado_6_12m' ||
    pill === 'novo' ||
    pill === 'outlier';

  const renderChannelCard = (ch: NicheChannelCard) => {
    const badgeTag = primaryBadgeTag(ch, pill);
    const badge = badgeTag ? TAG_BADGE_MAP[badgeTag] : null;
    const facelessColor =
      ch.facelessPct >= 80 ? 'text-emerald-400' : ch.facelessPct >= 50 ? 'text-amber-400' : 'text-zinc-300';

    return (
      <div
        key={ch.channelId}
        className="rounded-xl bg-surface-900 border border-surface-700/80 hover:border-accent-500/45 transition-colors p-4 flex flex-col gap-3.5"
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
              <span className="absolute -bottom-1 -right-1 px-1 rounded bg-surface-950 border border-surface-700 text-[8px] font-mono text-zinc-200 uppercase">
                {langShortCode(ch.language)}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                <button
                  onClick={() => window.darkplanner.openExternal(`https://www.youtube.com/channel/${ch.channelId}`)}
                  className="text-sm font-semibold text-white hover:text-accent-400 truncate text-left"
                >
                  {ch.title}
                </button>
                <button
                  onClick={() => handleToggleMonetized(ch.channelId)}
                  title={
                    ch.monetized
                      ? 'Canal monetizado (clique para alternar)'
                      : 'Não monetizado (clique para marcar como monetizado)'
                  }
                  className={`inline-flex items-center justify-center rounded px-0.5 transition-colors shrink-0 ${
                    ch.monetized ? 'text-emerald-400 hover:text-emerald-300' : 'text-rose-400/50 hover:text-zinc-300'
                  }`}
                >
                  <MaterialIcon name="attach_money" size={16} />
                </button>
                {ch.isDemo && (
                  <span className="px-1.5 py-0.5 rounded bg-surface-800 text-[9px] font-mono text-zinc-400 shrink-0">
                    DEMO
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-500 truncate">
                {ch.category} · {ch.niche}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {badge && (
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badge.className}`}>
                {badge.label}
              </span>
            )}
            <button
              onClick={async () => setCatalog(await window.darkplanner.toggleFavoriteNicheChannel(ch.channelId))}
              title={ch.favorite ? 'Remover canal dos favoritos' : 'Favoritar canal'}
              className={`p-1 rounded hover:bg-surface-800 ${
                ch.favorite ? 'text-rose-400' : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <MaterialIcon name={ch.favorite ? 'favorite' : 'favorite_border'} size={17} />
            </button>
          </div>
        </div>

        {/* 3 thumbnails com views + botão de favoritar vídeo */}
        <div className="grid grid-cols-3 gap-1.5">
          {ch.topVideos.slice(0, 3).map((v) => {
            const isVidFav = favVideoIds.has(v.videoId);
            return (
              <div
                key={v.videoId}
                onClick={() => handleSendToChannel(v.title)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleSendToChannel(v.title)}
                title={`Clique para enviar "${v.title}" para a fila do canal`}
                className="relative aspect-video rounded-md overflow-hidden bg-surface-850 group cursor-pointer"
              >
                <img
                  src={v.thumbnailUrl}
                  alt={v.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <button
                  type="button"
                  onClick={(e) =>
                    handleToggleFavoriteVideo(
                      {
                        videoId: v.videoId,
                        title: v.title,
                        thumbnailUrl: v.thumbnailUrl,
                        viewCount: v.viewCount,
                        url: v.url,
                        channelId: ch.channelId,
                        channelTitle: ch.title,
                        niche: ch.niche,
                      },
                      e
                    )
                  }
                  title={isVidFav ? 'Remover vídeo dos favoritos' : 'Favoritar vídeo'}
                  className={`absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center bg-black/70 backdrop-blur-sm transition-opacity ${
                    isVidFav ? 'text-rose-400 opacity-100' : 'text-zinc-200 opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <MaterialIcon name={isVidFav ? 'favorite' : 'favorite_border'} size={13} />
                </button>
                <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white">
                  {fmtCompact(v.viewCount)}
                </span>
              </div>
            );
          })}
        </div>

        {/* 4 KPIs (Inscritos, Views, Vídeos, Faceless %) */}
        <div className="grid grid-cols-4 gap-2 pt-1 text-center bg-surface-950/50 rounded-lg py-2 px-1 border border-surface-800/60">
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
            <div className={`text-sm font-bold font-mono ${facelessColor}`}>{ch.facelessPct}%</div>
            <div className="text-[9px] uppercase tracking-wider text-zinc-500">Faceless</div>
          </div>
        </div>

        <div className="pt-2 border-t border-surface-700/60 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <MaterialIcon name="calendar_today" size={12} className="shrink-0 text-zinc-600" />
            <span className="truncate">
              {fmtChannelAge(ch.publishedAt)} · {ch.videosPerMonth} vid/mês · {fmtCompact(ch.viewsPerMonth)} views/mês
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {ch.outlierRatio >= 5 && (
              <span className="px-1.5 py-0.5 rounded bg-pink-500/15 text-pink-300 font-mono text-[10px]">
                {ch.outlierRatio}x
              </span>
            )}
            <button
              onClick={async () => setCatalog(await window.darkplanner.removeNicheCatalogChannel(ch.channelId))}
              title="Remover do catálogo local"
              className="text-zinc-600 hover:text-rose-400"
            >
              <MaterialIcon name="close" size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      {/* Header */}
      <header className="px-6 pt-5 pb-3 border-b border-surface-700/60 space-y-3 shrink-0">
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
              <p className="text-xs text-zinc-500">Descubra nichos em crescimento no YouTube</p>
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

        {/* Pills das seções com regras exatas */}
        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          {(
            [
              ['explodindo', 'Explodindo Agora', 'local_fire_department', counts.explodindo],
              ['subindo', 'Subindo Rápido', 'trending_up', counts.subindo],
              ['alta_tracao', 'Alta Tração', 'speed', counts.alta_tracao],
              ['potencial', 'Potencial Forte', 'rocket_launch', counts.potencial],
              ['tracao', 'Tração Recente', 'show_chart', counts.tracao],
              ['monetizado_3_6m', 'Monetizados 3–6m', 'attach_money', counts.monetizado_3_6m],
              ['monetizado_6_12m', 'Monetizados 6–12m', 'workspace_premium', counts.monetizado_6_12m],
              ['outlier', 'Outliers', 'bolt', counts.outlier],
              ['novo', 'Canais Novos', 'auto_awesome', counts.novo],
              ['all', 'Todos', 'apps', counts.all],
              ['virais', 'Vídeos Virais', 'whatshot', viralVideos.length || undefined],
              ['dobra', 'Dobra de Nicho', 'account_tree', undefined],
              ['rss', 'Monitor RSS', 'rss_feed', rssChannels.length || undefined],
              ['ideas', 'Ideias', 'lightbulb', ideas.length || undefined],
            ] as [FilterPill, string, string, number | undefined][]
          ).map(([id, label, icon, count]) => {
            const active = pill === id;
            const isOutlier = id === 'outlier';
            const isExploding = id === 'explodindo';
            const isMonetized = id === 'monetizado_3_6m' || id === 'monetizado_6_12m';
            return (
              <button
                key={id}
                onClick={() => setPill(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors ${
                  active
                    ? isOutlier
                      ? 'bg-pink-500/15 border-pink-500/50 text-pink-300 font-medium'
                      : isExploding
                      ? 'bg-rose-500/15 border-rose-500/50 text-rose-300 font-medium'
                      : isMonetized
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 font-medium'
                      : 'bg-accent-500/15 border-accent-500/40 text-white font-medium'
                    : 'bg-surface-900/60 border-surface-700/60 text-zinc-400 hover:text-zinc-200 hover:bg-surface-850'
                }`}
              >
                <MaterialIcon name={icon} size={14} />
                <span>{label}</span>
                {count !== undefined && (
                  <span
                    className={`px-1.5 rounded text-[10px] font-mono ${
                      active ? 'bg-black/30 text-white' : 'bg-surface-800 text-zinc-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Descrição da seção ativa + Toggle Exclusão Monetizados + Favoritos + Filtro Avançado */}
        <div className="flex items-center justify-between gap-3 pt-0.5 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="text-[11px] text-zinc-400">{PILL_DESCRIPTIONS[pill] || ''}</div>

            {(pill === 'monetizado_3_6m' || pill === 'monetizado_6_12m') && (
              <button
                type="button"
                role="switch"
                aria-checked={excludeMonetizedInOtherMenus}
                onClick={handleToggleExcludeMonetized}
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-[11px] transition-colors ${
                  excludeMonetizedInOtherMenus
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-surface-900 border-surface-700 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span
                  className={`w-7 h-4 rounded-full relative transition-colors flex items-center px-0.5 ${
                    excludeMonetizedInOtherMenus ? 'bg-emerald-500' : 'bg-surface-700'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full bg-white transition-transform ${
                      excludeMonetizedInOtherMenus ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>Excluir canais já em outros menus</span>
                <span className="font-mono text-[10px] uppercase">
                  {excludeMonetizedInOtherMenus ? 'ON' : 'OFF'}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setPill(pill === 'favorites' ? 'explodindo' : 'favorites')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors ${
                pill === 'favorites'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 font-medium'
                  : 'bg-surface-900 border-surface-700 text-zinc-300 hover:text-white'
              }`}
            >
              <MaterialIcon name={pill === 'favorites' ? 'favorite' : 'favorite_border'} size={15} />
              <span>Favoritos</span>
              <span className="px-1.5 rounded bg-surface-800 text-[10px] font-mono text-zinc-300">
                {counts.favoritesTotal}
              </span>
            </button>

            <button
              onClick={() => setShowAdvanced((v) => !v)}
              title="Filtro Avançado"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors ${
                showAdvanced || activeAdvancedCount > 0
                  ? 'bg-accent-500/15 border-accent-500/40 text-accent-300 font-medium'
                  : 'bg-surface-900 border-surface-700 text-zinc-300 hover:text-white'
              }`}
            >
              <MaterialIcon name="tune" size={15} />
              <span>Avançado</span>
              {activeAdvancedCount > 0 && (
                <span className="px-1.5 rounded bg-accent-500/30 text-[10px] font-mono text-white">
                  {activeAdvancedCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {feedback && (
        <div className="px-6 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-xs text-emerald-300 shrink-0">
          {feedback}
        </div>
      )}

      {/* Barra de filtros compartilhada entre Catálogo e Vídeos Virais */}
      {(isCatalogView || pill === 'virais') && (
        <div className="bg-surface-900/40 border-b border-surface-700/60 shrink-0">
          <div className="px-6 py-3 flex flex-wrap items-center gap-2 text-xs">
            <div className="flex-1 min-w-[200px] relative">
              <MaterialIcon name="search" size={16} className="text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleDiscover()}
                placeholder="Buscar por nome, nicho, idioma..."
                className="w-full bg-surface-900 border border-surface-700 rounded-lg pl-9 pr-3 py-2 text-zinc-100"
              />
            </div>

            <select
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-300"
            >
              <option value="">Idioma</option>
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {isCatalogView && (
              <>
                <select
                  value={subsFilter}
                  onChange={(e) => setSubsFilter(e.target.value as typeof subsFilter)}
                  className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-300"
                >
                  <option value="all">Inscritos</option>
                  <option value="lt10k">&lt; 10K</option>
                  <option value="10k_50k">10K – 50K</option>
                  <option value="50k_300k">50K – 300K</option>
                  <option value="gt300k">&gt; 300K</option>
                </select>

                <select
                  value={viewsFilter}
                  onChange={(e) => setViewsFilter(e.target.value as typeof viewsFilter)}
                  className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-300"
                >
                  <option value="all">Views</option>
                  <option value="50k">50K+</option>
                  <option value="100k">100K+</option>
                  <option value="500k">500K+</option>
                  <option value="1m">1M+</option>
                  <option value="10m">10M+</option>
                </select>

                <select
                  value={videosFilter}
                  onChange={(e) => setVideosFilter(e.target.value as typeof videosFilter)}
                  className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-300"
                >
                  <option value="all">Vídeos</option>
                  <option value="lt10">&lt; 10</option>
                  <option value="10_50">10 – 50</option>
                  <option value="50_150">50 – 150</option>
                  <option value="gt150">&gt; 150</option>
                </select>
              </>
            )}

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-300 max-w-[150px]"
            >
              <option value="">Categoria</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={monetizedFilter}
              onChange={(e) => setMonetizedFilter(e.target.value as 'all' | 'yes' | 'no')}
              className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-300"
            >
              <option value="all">Monetizados</option>
              <option value="yes">Monetizado: Sim</option>
              <option value="no">Monetizado: Não</option>
            </select>

            {isCatalogView && (
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-2 text-zinc-300"
              >
                <option value="views">Ordenar: Views</option>
                <option value="outlier">Ordenar: Outlier</option>
                <option value="viewsMonth">Ordenar: Views/mês</option>
                <option value="subs">Ordenar: Inscritos</option>
                <option value="faceless">Ordenar: % Faceless</option>
                <option value="newest">Ordenar: Mais novos</option>
              </select>
            )}

            <button
              onClick={() => handleDiscover()}
              disabled={discovering}
              title={
                searchText.trim()
                  ? `Buscar canais para "${searchText.trim()}"`
                  : 'Varredura automática de nichos dark via YouTube API'
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-500 hover:bg-accent-600 disabled:opacity-50 text-white font-medium"
            >
              <MaterialIcon name="travel_explore" size={16} />
              {discovering ? discoverProgress || 'Buscando...' : searchText.trim() ? 'Descobrir' : 'Descobrir Auto'}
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

          {/* Painel de Filtro Avançado */}
          {showAdvanced && (
            <div className="px-6 py-3 border-t border-surface-700/50 bg-surface-950/60 flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 text-zinc-400">
                <span>Faceless min:</span>
                <select
                  value={minFaceless}
                  onChange={(e) => setMinFaceless(Number(e.target.value))}
                  className="bg-surface-900 border border-surface-700 rounded-md px-2 py-1 text-zinc-200"
                >
                  <option value={0}>Qualquer</option>
                  <option value={50}>50%+</option>
                  <option value={70}>70%+</option>
                  <option value={85}>85%+</option>
                  <option value={90}>90%+</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-zinc-400">
                <span>Freq. min:</span>
                <select
                  value={minVideosPerMonth}
                  onChange={(e) => setMinVideosPerMonth(Number(e.target.value))}
                  className="bg-surface-900 border border-surface-700 rounded-md px-2 py-1 text-zinc-200"
                >
                  <option value={0}>Qualquer</option>
                  <option value={4}>4+ vid/mês</option>
                  <option value={10}>10+ vid/mês</option>
                  <option value={20}>20+ vid/mês</option>
                  <option value={30}>30+ vid/mês</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-zinc-400">
                <span>Idade máx:</span>
                <select
                  value={maxAgeDays}
                  onChange={(e) => setMaxAgeDays(Number(e.target.value))}
                  className="bg-surface-900 border border-surface-700 rounded-md px-2 py-1 text-zinc-200"
                >
                  <option value={0}>Qualquer</option>
                  <option value={15}>Até 15 dias</option>
                  <option value={60}>Até 60 dias</option>
                  <option value={90}>Até 90 dias</option>
                  <option value={180}>Até 6 meses</option>
                  <option value={365}>Até 12 meses</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-zinc-400">
                <span>Outlier min:</span>
                <select
                  value={minOutlier}
                  onChange={(e) => setMinOutlier(Number(e.target.value))}
                  className="bg-surface-900 border border-surface-700 rounded-md px-2 py-1 text-zinc-200"
                >
                  <option value={0}>Qualquer</option>
                  <option value={2}>2x+</option>
                  <option value={5}>5x+</option>
                  <option value={10}>10x+</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeMonetizedInOtherMenus}
                  onChange={handleToggleExcludeMonetized}
                  className="rounded border-surface-600 bg-surface-900"
                />
                Monetizados: excluir já listados em outros menus
              </label>

              <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideDemo}
                  onChange={(e) => setHideDemo(e.target.checked)}
                  className="rounded border-surface-600 bg-surface-900"
                />
                Ocultar catálogo demo
              </label>

              <button
                onClick={resetAllFilters}
                className="ml-auto px-2.5 py-1 rounded-md border border-surface-700 text-zinc-300 hover:text-white hover:bg-surface-850"
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>
      )}

      {/* VIEW: CATÁLOGO DE CANAIS */}
      {isCatalogView && (
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {hasDemoItems && (
            <div className="px-4 py-2.5 rounded-xl bg-surface-900 border border-surface-700/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-zinc-300">
                <MaterialIcon name="science" size={16} className="text-accent-400 shrink-0" />
                <span>
                  Catálogo inclui <strong>dados sintéticos de demonstração</strong> para validar todas as seções.
                  Conecte sua YouTube Data API v3 (gratuita) para descobrir canais reais.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={onGoToSettings}
                  className="px-2.5 py-1 rounded-lg bg-accent-500/15 hover:bg-accent-500/25 text-accent-300 border border-accent-500/30"
                >
                  Configurar API Key
                </button>
                <button
                  onClick={handleClearDemo}
                  className="px-2.5 py-1 rounded-lg bg-surface-850 hover:bg-surface-800 text-zinc-300 border border-surface-700"
                >
                  Limpar demo
                </button>
              </div>
            </div>
          )}

          {discoverError && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4 text-xs text-amber-200">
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
            <div className="p-12 rounded-xl border border-dashed border-surface-700 text-center space-y-3">
              <MaterialIcon name="radar" size={38} className="text-zinc-600" />
              <p className="text-sm font-medium text-zinc-200">Nenhum canal corresponde a estes filtros</p>
              <p className="text-xs text-zinc-500 max-w-lg mx-auto">
                Ajuste os filtros acima, pesquise um nicho com a YouTube Data API v3, importe um JSON ou restaure os
                canais de demonstração.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  onClick={resetAllFilters}
                  className="px-3 py-1.5 rounded-lg bg-surface-900 border border-surface-700 text-xs text-zinc-200 hover:text-white"
                >
                  Limpar filtros
                </button>
                {!hasDemoItems && (
                  <button
                    onClick={handleRestoreDemo}
                    className="px-3 py-1.5 rounded-lg bg-accent-500/20 border border-accent-500/40 text-xs text-accent-300 hover:bg-accent-500/30"
                  >
                    Restaurar catálogo demo
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredCatalog.map(renderChannelCard)}
            </div>
          )}
        </div>
      )}

      {/* VIEW: FAVORITOS (CANAIS + VÍDEOS) */}
      {pill === 'favorites' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex items-center gap-2 text-xs">
            {(
              [
                ['all', `Tudo (${counts.favoritesTotal})`],
                ['channels', `Canais Favoritos (${counts.favChannels})`],
                ['videos', `Vídeos Favoritos (${favoriteVideos.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFavoritesTab(id)}
                className={`px-3 py-1.5 rounded-lg border transition-colors ${
                  favoritesTab === id
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 font-medium'
                    : 'bg-surface-900 border-surface-700 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {counts.favoritesTotal === 0 ? (
            <div className="p-12 rounded-xl border border-dashed border-surface-700 text-center space-y-2">
              <MaterialIcon name="favorite_border" size={36} className="text-zinc-600" />
              <p className="text-sm font-medium text-zinc-200">Nenhum canal ou vídeo favoritado ainda</p>
              <p className="text-xs text-zinc-500">
                Clique no coração em qualquer card de canal ou sobre a miniatura de um vídeo para salvar aqui.
              </p>
            </div>
          ) : (
            <>
              {(favoritesTab === 'all' || favoritesTab === 'channels') && counts.favChannels > 0 && (
                <section className="space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Canais Favoritos ({counts.favChannels})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {catalog.filter((c) => c.favorite).map(renderChannelCard)}
                  </div>
                </section>
              )}

              {(favoritesTab === 'all' || favoritesTab === 'videos') && favoriteVideos.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Vídeos Favoritos ({favoriteVideos.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {favoriteVideos.map((v) => (
                      <div
                        key={v.videoId}
                        className="rounded-xl bg-surface-900 border border-surface-700/80 overflow-hidden flex flex-col"
                      >
                        <div className="relative aspect-video bg-surface-850">
                          <img src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                          <button
                            onClick={() => handleToggleFavoriteVideo(v)}
                            title="Remover vídeo dos favoritos"
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 text-rose-400 flex items-center justify-center"
                          >
                            <MaterialIcon name="favorite" size={15} />
                          </button>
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
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* VIEW: VÍDEOS VIRAIS */}
      {pill === 'virais' && (
        <div className="flex-1 overflow-y-auto p-6">
          {viralVideos.length === 0 ? (
            <div className="p-10 rounded-xl border border-dashed border-surface-700 text-center text-xs text-zinc-500">
              Nenhum vídeo corresponde aos filtros atuais.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {viralVideos.map((v) => {
                const isFav = favVideoIds.has(v.videoId);
                return (
                  <div
                    key={v.videoId}
                    className="rounded-xl bg-surface-900 border border-surface-700/80 overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-video bg-surface-850">
                      <img src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                      <button
                        onClick={() =>
                          handleToggleFavoriteVideo({
                            videoId: v.videoId,
                            title: v.title,
                            thumbnailUrl: v.thumbnailUrl,
                            viewCount: v.viewCount,
                            url: v.url,
                            channelId: v.channelId,
                            channelTitle: v.channelTitle,
                            niche: v.niche,
                          })
                        }
                        title={isFav ? 'Remover vídeo dos favoritos' : 'Favoritar vídeo'}
                        className={`absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 flex items-center justify-center ${
                          isFav ? 'text-rose-400' : 'text-zinc-200 hover:text-rose-300'
                        }`}
                      >
                        <MaterialIcon name={isFav ? 'favorite' : 'favorite_border'} size={15} />
                      </button>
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
                        <div className="text-[11px] text-zinc-500 mt-1 flex items-center gap-1">
                          <span className="truncate">
                            {v.channelTitle} · {v.category} · {v.niche}
                          </span>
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
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW: DOBRA DE NICHO (MAPA MENTAL INTERATIVO) */}
      {pill === 'dobra' && (
        <NicheFoldingMap
          onSendTitle={handleSendToChannel}
          onSaveIdea={async (idea) => {
            setIdeas(await window.darkplanner.saveNicheIdea(idea));
            flash('Dobra salva no Banco de Ideias.');
          }}
        />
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
                {rssVideos.map((v) => {
                  const isFav = favVideoIds.has(v.videoId);
                  return (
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
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() =>
                            handleToggleFavoriteVideo({
                              videoId: v.videoId,
                              title: v.title,
                              thumbnailUrl: v.thumbnailUrl,
                              viewCount: 0,
                              url: v.url,
                              channelId: v.channelId,
                              channelTitle: v.channelTitle,
                              niche: 'RSS',
                            })
                          }
                          className={`p-1.5 rounded-lg border border-surface-700 ${
                            isFav ? 'text-rose-400' : 'text-zinc-400 hover:text-white'
                          }`}
                          title={isFav ? 'Remover dos favoritos' : 'Favoritar vídeo'}
                        >
                          <MaterialIcon name={isFav ? 'favorite' : 'favorite_border'} size={15} />
                        </button>
                        <button
                          onClick={() => handleSendToChannel(v.title)}
                          className="px-2.5 py-1.5 rounded-lg bg-accent-500/20 hover:bg-accent-500/30 text-xs text-accent-300"
                        >
                          + Fila do Canal
                        </button>
                      </div>
                    </div>
                  );
                })}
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
