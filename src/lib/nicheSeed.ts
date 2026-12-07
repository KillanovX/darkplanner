import { NicheChannelCard } from '../types';
import { classifyChannelTags } from './nicheClassifier';

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function makeThumbSvg(label: string, colorA: string, colorB: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${colorA}"/><stop offset="100%" stop-color="${colorB}"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/><text x="16" y="96" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="16" font-weight="700">${label.replace(/[<>&"]/g, '')}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface RawSeed {
  id: string;
  title: string;
  category: string;
  niche: string;
  language: string;
  daysActive: number;
  subscriberCount: number;
  totalViews: number;
  videoCount: number;
  monetized: boolean;
  facelessPct: number;
  colors: [string, string];
  videos: { title: string; views: number }[];
}

const RAW_SEEDS: RawSeed[] = [
  // Explodindo Agora (<15d, >100k)
  {
    id: 'UC_DEMO_EXPLODING_01',
    title: 'Crônicas do Subsolo',
    category: 'History',
    niche: 'Cidades Subterrâneas & Mistérios',
    language: 'pt',
    daysActive: 11,
    subscriberCount: 8_400,
    totalViews: 420_000,
    videoCount: 9,
    monetized: true,
    facelessPct: 92,
    colors: ['#0f172a', '#0284c7'],
    videos: [
      { title: 'A Cidade Subterrânea de 4.000 Anos que Ninguém Explica', views: 190_000 },
      { title: 'Por Que Fecharam o Túnel Mais Profundo da Europa', views: 135_000 },
      { title: 'O Mapa Perdido Sob o Deserto da Anatólia', views: 95_000 },
    ],
  },
  {
    id: 'UC_DEMO_EXPLODING_02',
    title: 'Silent Empires Archive',
    category: 'Documentary',
    niche: 'Forgotten Civilizations',
    language: 'en',
    daysActive: 9,
    subscriberCount: 6_100,
    totalViews: 260_000,
    videoCount: 6,
    monetized: false,
    facelessPct: 88,
    colors: ['#1e1b4b', '#4f46e5'],
    videos: [
      { title: 'The Empire That Disappeared Overnight Without a War', views: 140_000 },
      { title: 'Inside the Sealed Vault Found Under Rome', views: 72_000 },
      { title: 'Why Ancient Sailors Never Crossed This Line', views: 48_000 },
    ],
  },
  // Subindo Rápido (<15d, 50k..100k)
  {
    id: 'UC_DEMO_SUBINDO_01',
    title: 'Código Estoico Diário',
    category: 'Self-Improvement',
    niche: 'Estoicismo & Disciplina',
    language: 'pt',
    daysActive: 10,
    subscriberCount: 2_300,
    totalViews: 78_000,
    videoCount: 7,
    monetized: false,
    facelessPct: 95,
    colors: ['#111827', '#b45309'],
    videos: [
      { title: '7 Frases de Marco Aurélio para Blindar Sua Mente', views: 38_000 },
      { title: 'O Silêncio Como Arma Emocional', views: 24_000 },
      { title: 'Por Que Pessoas Calmas Controlam Qualquer Sala', views: 16_000 },
    ],
  },
  {
    id: 'UC_DEMO_SUBINDO_02',
    title: 'Mente Fria Finanzas',
    category: 'Finance',
    niche: 'Psicología del Dinero',
    language: 'es',
    daysActive: 13,
    subscriberCount: 3_100,
    totalViews: 89_000,
    videoCount: 8,
    monetized: false,
    facelessPct: 90,
    colors: ['#064e3b', '#059669'],
    videos: [
      { title: '5 Errores Silenciosos que Vacían Tu Cuenta Cada Mes', views: 42_000 },
      { title: 'Cómo Piensan los Millonarios Discretos', views: 27_000 },
      { title: 'La Regla de los 72 Meses Explicada Fácil', views: 20_000 },
    ],
  },
  // Alta Tração (15..60d, >500k)
  {
    id: 'UC_DEMO_ALTA_01',
    title: 'Vault of Cinema Lore',
    category: 'Movies',
    niche: 'Sci-Fi & Cinema Breakdowns',
    language: 'en-US',
    daysActive: 34,
    subscriberCount: 38_200,
    totalViews: 1_850_000,
    videoCount: 24,
    monetized: true,
    facelessPct: 82,
    colors: ['#18181b', '#0f766e'],
    videos: [
      { title: 'The Hidden Detail Everyone Missed in Act 3', views: 620_000 },
      { title: 'Why 90s Sci-Fi Looked More Real Than Modern CGI', views: 480_000 },
      { title: '10 Movie Endings That Were Changed Last Minute', views: 310_000 },
    ],
  },
  {
    id: 'UC_DEMO_ALTA_02',
    title: 'Arquivos do Abismo',
    category: 'Science',
    niche: 'Oceano Profundo & Espaço',
    language: 'pt',
    daysActive: 42,
    subscriberCount: 29_500,
    totalViews: 1_120_000,
    videoCount: 19,
    monetized: true,
    facelessPct: 96,
    colors: ['#0c4a6e', '#1d4ed8'],
    videos: [
      { title: 'O Que Existe a 11.000 Metros de Profundidade no Pacífico', views: 410_000 },
      { title: 'O Som Gravado no Fundo do Mar em 1997', views: 290_000 },
      { title: 'Por Que a NASA Parou de Explorar o Oceano', views: 215_000 },
    ],
  },
  // Potencial Forte (15..60d, 100k..500k)
  {
    id: 'UC_DEMO_POTENCIAL_01',
    title: 'Psique em Foco',
    category: 'Psychology',
    niche: 'Comportamento & Linguagem Corporal',
    language: 'pt',
    daysActive: 38,
    subscriberCount: 11_400,
    totalViews: 340_000,
    videoCount: 16,
    monetized: true,
    facelessPct: 85,
    colors: ['#3b0764', '#7e22ce'],
    videos: [
      { title: '6 Sinais de Inteligência Emocional Acima da Média', views: 98_000 },
      { title: 'Como Identificar Manipulação Sutil em 30 Segundos', views: 84_000 },
      { title: 'O Efeito Psicológico de Não Responder Imediatamente', views: 62_000 },
    ],
  },
  {
    id: 'UC_DEMO_POTENCIAL_02',
    title: 'Chronik der Antike',
    category: 'History',
    niche: 'Römisches Reich & Mittelalter',
    language: 'de',
    daysActive: 45,
    subscriberCount: 9_800,
    totalViews: 290_000,
    videoCount: 15,
    monetized: false,
    facelessPct: 94,
    colors: ['#27272a', '#991b1b'],
    videos: [
      { title: 'Wie ein römischer Soldat wirklich lebte', views: 88_000 },
      { title: 'Die vergessene Schlacht im Teutoburger Wald', views: 71_000 },
      { title: 'Warum Rom niemals ganz unterging', views: 54_000 },
    ],
  },
  // Tração Recente (60..90d, >200k)
  {
    id: 'UC_DEMO_TRACAO_01',
    title: 'Les Dossiers Sombres',
    category: 'Documentary',
    niche: 'Énigmes Historiques',
    language: 'fr',
    daysActive: 76,
    subscriberCount: 18_900,
    totalViews: 580_000,
    videoCount: 28,
    monetized: true,
    facelessPct: 91,
    colors: ['#1e293b', '#334155'],
    videos: [
      { title: 'Le Mystère du Navire Retrouvé Vide en 1872', views: 92_000 },
      { title: 'L’Homme au Masque de Fer : La Véritable Piste', views: 78_000 },
      { title: 'Les Secrets de la Bibliothèque Disparue', views: 64_000 },
    ],
  },
  // Monetizados 3-6m (90..180d, monetizado, SEM estar nos outros menus!)
  {
    id: 'UC_DEMO_MON36_01',
    title: 'Capital & Impérios',
    category: 'Finance',
    niche: 'História de Grandes Fortunas',
    language: 'pt',
    daysActive: 135,
    subscriberCount: 24_500,
    totalViews: 940_000,
    videoCount: 42,
    monetized: true,
    facelessPct: 93,
    colors: ['#052e16', '#15803d'],
    videos: [
      { title: 'Como Uma Família Controlou o Comércio Marítimo por 200 Anos', views: 68_000 },
      { title: 'O Colapso da Maior Empresa do Século XIX', views: 54_000 },
      { title: 'Por Que 90% das Fortunas Somem na 3ª Geração', views: 49_000 },
    ],
  },
  {
    id: 'UC_DEMO_MON36_02',
    title: 'Storia Notturna',
    category: 'History',
    niche: 'Documentari per Dormire',
    language: 'it',
    daysActive: 152,
    subscriberCount: 19_200,
    totalViews: 780_000,
    videoCount: 38,
    monetized: true,
    facelessPct: 98,
    colors: ['#172554', '#1d4ed8'],
    videos: [
      { title: 'La Vita Quotidiana a Venezia nel 1500', views: 52_000 },
      { title: 'I Segreti degli Archivi del Rinascimento', views: 46_000 },
      { title: 'Come Nasceva una Città Romana Passo Dopo Passo', views: 41_000 },
    ],
  },
  // Monetizados 6-12m (180..365d, monetizado, SEM estar nos outros menus!)
  {
    id: 'UC_DEMO_MON612_01',
    title: 'Nocturne Jazz & Rain',
    category: 'Music',
    niche: 'Ambient & Noir Focus',
    language: 'en',
    daysActive: 265,
    subscriberCount: 64_000,
    totalViews: 3_400_000,
    videoCount: 112,
    monetized: true,
    facelessPct: 100,
    colors: ['#1f1215', '#9f1239'],
    videos: [
      { title: 'Rainy Tokyo Jazz — 3 Hours Deep Focus', views: 115_000 },
      { title: 'Midnight Detective Noir Ambience', views: 98_000 },
      { title: 'Old Library Fireplace & Soft Piano', views: 86_000 },
    ],
  },
  {
    id: 'UC_DEMO_MON612_02',
    title: 'Tajemnice Nauki',
    category: 'Science',
    niche: 'Fizyka i Kosmos',
    language: 'pl',
    daysActive: 290,
    subscriberCount: 41_300,
    totalViews: 2_150_000,
    videoCount: 84,
    monetized: true,
    facelessPct: 90,
    colors: ['#0f172a', '#6d28d9'],
    videos: [
      { title: 'Co Naprawdę Dzieje Się w Czarnej Dziurze', views: 89_000 },
      { title: 'Paradoks Fermiego Wyjaśniony w 12 Minut', views: 74_000 },
      { title: 'Najdziwniejsze Planety Odkryte Przez Teleskop Webba', views: 67_000 },
    ],
  },
  // Outliers (>= 5x média, >= 8 vídeos, hit >= 50k)
  {
    id: 'UC_DEMO_OUTLIER_01',
    title: 'Fatos Sem Filtro',
    category: 'Documentary',
    niche: 'Curiosidades & Ciência Extrema',
    language: 'pt',
    daysActive: 210,
    subscriberCount: 14_800,
    totalViews: 1_240_000,
    videoCount: 32,
    monetized: true,
    facelessPct: 87,
    colors: ['#4a044e', '#db2777'],
    videos: [
      { title: 'O Experimento de 1962 Que Mudou a Psicologia Para Sempre', views: 780_000 },
      { title: 'Por Que Relógios Pararam no Mesmo Minuto em 3 Cidades', views: 92_000 },
      { title: 'O Dia em Que a Internet Quase Desligou no Mundo Todo', views: 61_000 },
    ],
  },
  {
    id: 'UC_DEMO_OUTLIER_02',
    title: 'Тайны Истории HD',
    category: 'History',
    niche: 'Забытые Артефакты',
    language: 'ru',
    daysActive: 175,
    subscriberCount: 22_000,
    totalViews: 1_500_000,
    videoCount: 40,
    monetized: false,
    facelessPct: 91,
    colors: ['#1e1b4b', '#be185d'],
    videos: [
      { title: 'Загадка Древней Карты Которую Не Могут Объяснить', views: 910_000 },
      { title: 'Что Нашли Археологи Под Ледником', views: 120_000 },
      { title: 'Секрет Бронзового Века', views: 75_000 },
    ],
  },
];

export function buildDemoNicheCatalog(): NicheChannelCard[] {
  const nowIso = new Date().toISOString();
  return RAW_SEEDS.map((s) => {
    const months = Math.max(1, s.daysActive / 30.4375);
    const bestViews = Math.max(...s.videos.map((v) => v.views), 0);
    const { tags, outlierRatio } = classifyChannelTags({
      daysActive: s.daysActive,
      totalViews: s.totalViews,
      videoCount: s.videoCount,
      bestVideoViews: bestViews,
      monetized: s.monetized,
    });

    return {
      channelId: s.id,
      title: s.title,
      avatarUrl: makeThumbSvg(s.title.slice(0, 2).toUpperCase(), s.colors[0], s.colors[1]),
      category: s.category,
      niche: s.niche,
      language: s.language,
      publishedAt: daysAgoIso(s.daysActive),
      subscriberCount: s.subscriberCount,
      totalViews: s.totalViews,
      videoCount: s.videoCount,
      videosPerMonth: Number((s.videoCount / months).toFixed(1)),
      viewsPerMonth: Math.round(s.totalViews / months),
      outlierRatio,
      monetized: s.monetized,
      facelessPct: s.facelessPct,
      isDemo: true,
      topVideos: s.videos.map((v, idx) => ({
        videoId: `${s.id}_v${idx + 1}`,
        title: v.title,
        thumbnailUrl: makeThumbSvg(v.title.slice(0, 22), s.colors[0], s.colors[1]),
        viewCount: v.views,
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(v.title)}`,
      })),
      tags,
      favorite: false,
      addedAt: nowIso,
      updatedAt: nowIso,
    };
  });
}
