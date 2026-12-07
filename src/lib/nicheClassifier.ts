export type NicheTag =
  | 'explodindo'
  | 'subindo'
  | 'alta_tracao'
  | 'potencial'
  | 'tracao'
  | 'monetizado_3_6m'
  | 'monetizado_6_12m'
  | 'outlier'
  | 'novo';

export const OTHER_MENU_TAGS: NicheTag[] = [
  'explodindo',
  'subindo',
  'alta_tracao',
  'potencial',
  'tracao',
  'outlier',
];

export interface ClassifiableChannelInput {
  daysActive: number;
  totalViews: number;
  videoCount: number;
  bestVideoViews: number;
  monetized: boolean;
  excludeMonetizedInOtherMenus?: boolean;
}

/**
 * Classifica um canal exatamente conforme as regras de negócio do Niche Finder:
 * - Explodindo Agora: < 15 dias e > 100k views
 * - Subindo Rápido: < 15 dias e 50k..100k views
 * - Alta Tração: 15..60 dias e > 500k views
 * - Potencial Forte: 15..60 dias e 100k..500k views
 * - Tração Recente: 60..90 dias e > 200k views
 * - Outliers: melhor vídeo >= 5x média do canal, >= 8 vídeos e hit >= 50k views
 * - Monetizados 3-6m: monetizado, 90..180 dias (opcionalmente excluindo canais presentes nos outros menus)
 * - Monetizados 6-12m: monetizado, 180..365 dias (opcionalmente excluindo canais presentes nos outros menus)
 * - Canais Novos: <= 365 dias
 */
export function classifyChannelTags(input: ClassifiableChannelInput): { tags: NicheTag[]; outlierRatio: number } {
  const days = Math.max(1, input.daysActive);
  const videos = Math.max(1, input.videoCount);
  const avgViews = Math.max(1, input.totalViews / videos);
  const outlierRatio = Number((input.bestVideoViews / avgViews).toFixed(2));
  const excludeOthers = input.excludeMonetizedInOtherMenus ?? true;

  const tags: NicheTag[] = [];

  const isExplodindo = days < 15 && input.totalViews > 100_000;
  const isSubindo = days < 15 && input.totalViews >= 50_000 && input.totalViews <= 100_000;
  const isAltaTracao = days >= 15 && days <= 60 && input.totalViews > 500_000;
  const isPotencial = days >= 15 && days <= 60 && input.totalViews >= 100_000 && input.totalViews <= 500_000;
  const isTracaoRecente = days > 60 && days <= 90 && input.totalViews > 200_000;
  const isOutlier = outlierRatio >= 5 && input.videoCount >= 8 && input.bestVideoViews >= 50_000;

  if (isExplodindo) tags.push('explodindo');
  if (isSubindo) tags.push('subindo');
  if (isAltaTracao) tags.push('alta_tracao');
  if (isPotencial) tags.push('potencial');
  if (isTracaoRecente) tags.push('tracao');
  if (isOutlier) tags.push('outlier');

  const inOtherMenu = isExplodindo || isSubindo || isAltaTracao || isPotencial || isTracaoRecente || isOutlier;
  if (input.monetized && (!excludeOthers || !inOtherMenu)) {
    if (days >= 90 && days <= 180) tags.push('monetizado_3_6m');
    else if (days > 180 && days <= 365) tags.push('monetizado_6_12m');
  }

  if (days <= 365) tags.push('novo');

  return { tags, outlierRatio };
}

/**
 * Avalia dinamicamente se um canal pertence aos menus Monetizados 3–6m ou 6–12m
 * respeitando o toggle ON/OFF de exclusão de canais já listados em outros menus.
 */
export function matchesMonetizedMenu(
  channel: { publishedAt: string; monetized: boolean; tags: NicheTag[] },
  menu: 'monetizado_3_6m' | 'monetizado_6_12m',
  excludeInOtherMenus: boolean,
  nowMs = Date.now()
): boolean {
  if (!channel.monetized) return false;
  if (excludeInOtherMenus && channel.tags.some((t) => OTHER_MENU_TAGS.includes(t))) {
    return false;
  }
  const days = Math.max(1, (nowMs - (Date.parse(channel.publishedAt) || nowMs)) / 86_400_000);
  if (menu === 'monetizado_3_6m') return days >= 90 && days <= 180;
  return days > 180 && days <= 365;
}
