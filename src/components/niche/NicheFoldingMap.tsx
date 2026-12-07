import React, { useMemo, useState } from 'react';
import { MaterialIcon } from '../MaterialIcon';

interface FoldNode {
  id: string;
  kind: 'center' | 'mar' | 'mercado' | 'dobra' | 'sub';
  label: string;
  sublabel: string;
  x: number;
  y: number;
  nicheNovo: string;
  subnicho: string;
  publico: string;
  temaAlvo: string;
  comoAplicar: string;
  titulos: string[];
  preserva: string;
  muda: string;
}

interface NicheFoldingMapProps {
  onSendTitle: (title: string) => void;
  onSaveIdea: (idea: { niche: string; subniche: string; titleIdea: string; notes: string }) => void;
}

export const NicheFoldingMap: React.FC<NicheFoldingMapProps> = ({ onSendTitle, onSaveIdea }) => {
  const [sourceChannel, setSourceChannel] = useState('Arquivos do Passado');
  const [baseNiche, setBaseNiche] = useState('Mistérios Históricos');
  const [selectedId, setSelectedId] = useState<string>('sub-1');
  const [zoom, setZoom] = useState(1);

  const nodes = useMemo<FoldNode[]>(() => {
    const ch = sourceChannel.trim() || 'Canal Analisado';
    const n = baseNiche.trim() || 'História';
    return [
      {
        id: 'center',
        kind: 'center',
        label: ch,
        sublabel: `CANAL · ${n}`,
        x: 300,
        y: 250,
        nicheNovo: n,
        subnicho: `Padrão vencedor de ${ch}`,
        publico: 'Curiosos de 22–50 anos buscando narrativas densas e fáceis de acompanhar',
        temaAlvo: `Extrair a estrutura narrativa e de gancho de ${ch} para replicar em micro-subnichos menos concorridos.`,
        comoAplicar: 'Mantenha o mesmo ritmo de abertura (gancho de 15s + promessa concreta) e troque o território temático.',
        titulos: [
          `7 Segredos de ${n} que Ninguém Explicou Até Hoje`,
          `O Dia em que ${n} Mudou para Sempre (E Esconderam os Arquivos)`,
          `Por Que Tudo o Que Você Ouviu Sobre ${n} Está Incompleto`,
        ],
        preserva: 'Estrutura de gancho rápido, ritmo de 4–6s por cena e promessa baseada em contraste.',
        muda: 'Identidade visual própria, voz dedicada e subtemas inexplorados.',
      },
      {
        id: 'mar-1',
        kind: 'mar',
        label: `Lado Oculto de ${n}`,
        sublabel: 'MAR DE IDEIAS · VIRADA',
        x: 150,
        y: 105,
        nicheNovo: n,
        subnicho: 'Bastidores e versões censuradas',
        publico: 'Público fiel do mesmo nicho buscando profundidade extra',
        temaAlvo: `Explorar eventos pouco documentados dentro de ${n} com narrativa investigativa.`,
        comoAplicar: 'Use dentro do mesmo canal como série recorrente semanal ("Arquivos Selados").',
        titulos: [
          `Os 5 Arquivos Proibidos de ${n}`,
          `O Relato Perdido que Muda Tudo Sobre ${n}`,
          `O Que Realmente Aconteceu nos Bastidores de ${n}`,
        ],
        preserva: 'Mesmo público, mesmo idioma e mesma estética editorial.',
        muda: 'Ângulo de investigação e evidências pouco conhecidas.',
      },
      {
        id: 'mar-2',
        kind: 'mar',
        label: `Erros Fatais em ${n}`,
        sublabel: 'MAR DE IDEIAS',
        x: 340,
        y: 85,
        nicheNovo: n,
        subnicho: 'Colapsos, erros e reviravoltas',
        publico: 'Audiência atraída por tensão e lições práticas',
        temaAlvo: `Transformar falhas históricas ou decisões extremas em histórias de alta retenção.`,
        comoAplicar: 'Abra o roteiro no momento exato da crise e volte no tempo para explicar as causas.',
        titulos: [
          `O Erro de 10 Segundos que Destruiu ${n}`,
          `3 Decisões Absurdas na História de ${n}`,
          `Como Um Único Detalhe Colapsou Tudo em ${n}`,
        ],
        preserva: 'Tensão contínua e storytelling em 4 atos.',
        muda: 'Foco em causa-e-consequência com contagem regressiva.',
      },
      {
        id: 'mercado',
        kind: 'mercado',
        label: `Adaptação Brasil / LatAm`,
        sublabel: 'ADAPTAÇÃO DE MERCADO',
        x: 165,
        y: 390,
        nicheNovo: `${n} (PT-BR / ES)`,
        subnicho: 'Localização cultural do formato vencedor',
        publico: 'Criadores e espectadores de língua portuguesa/espanhola com baixa oferta no formato',
        temaAlvo: `Trazer a fórmula validada lá fora para o contexto cultural e vocabulário do Brasil e América Latina.`,
        comoAplicar: 'Adapte referências, moedas, nomes e ganchos culturais em vez de apenas traduzir literalmente.',
        titulos: [
          `A Versão Brasileira do Fenômeno de ${n}`,
          `O Caso Mais Bizarro de ${n} na América Latina`,
          `Por Que Esse Modelo de ${n} Ainda Quase Não Existe no Brasil`,
        ],
        preserva: 'Estrutura de retenção, thumbnail de alto contraste e duração de 10–15 min.',
        muda: 'Idioma, exemplos locais e contexto cultural.',
      },
      {
        id: 'dobra',
        kind: 'dobra',
        label: 'Aplicar formato em outros nichos',
        sublabel: 'DOBRA',
        x: 470,
        y: 250,
        nicheNovo: 'Multi-nichos',
        subnicho: 'Transposição de formato vencedor',
        publico: 'Novos públicos com RPM mais alto e menor saturação',
        temaAlvo: 'Clique em uma das 4 dobras numeradas à direita para ver nicho novo, títulos prontos e plano prático.',
        comoAplicar: 'Escolha a dobra com maior afinidade e teste 5 vídeos antes de escalar.',
        titulos: [
          `Como Replicar a Fórmula de ${ch} em 4 Novos Mercados`,
        ],
        preserva: 'Fórmula de título, cadência de edição e arquitetura de roteiro.',
        muda: 'Território temático completo e avatar de audiência.',
      },
      {
        id: 'sub-1',
        kind: 'sub',
        label: '1 · Psicologia & Comportamento',
        sublabel: 'DOBRA 1',
        x: 660,
        y: 95,
        nicheNovo: 'Psicologia Aplicada & Regulação Emocional',
        subnicho: 'Padrões mentais silenciosos e autoconhecimento',
        publico: 'Adultos 25–45 buscando clareza emocional e disciplina',
        temaAlvo: `Aplicar o mesmo ritmo documental de ${ch} para explicar mecanismos ocultos da mente humana.`,
        comoAplicar: 'Combine estética sóbria + destaques tipográficos em conceitos-chave + narração calma.',
        titulos: [
          '7 Sinais Silenciosos de Que Sua Mente Está em Modo de Defesa',
          'O Hábito Invisível que Destrói Seu Foco em Silêncio',
          'Por Que Pessoas Calmas Quase Sempre Vencem no Longo Prazo',
        ],
        preserva: 'Estrutura de listas numeradas, ritmo documental e gancho emocional.',
        muda: 'Sai de fatos externos e entra em psicologia prática e identidade.',
      },
      {
        id: 'sub-2',
        kind: 'sub',
        label: '2 · Estoicismo & Disciplina',
        sublabel: 'DOBRA 2',
        x: 685,
        y: 195,
        nicheNovo: 'Filosofia Prática, Estoicismo & Bushido',
        subnicho: 'Códigos antigos de autodisciplina para a vida moderna',
        publico: 'Jovens e adultos superando procrastinação e ansiedade',
        temaAlvo: 'Unir ensinamentos clássicos (Marco Aurélio, Musashi, Sêneca) com storytelling cinematográfico.',
        comoAplicar: 'Use Look Cinema Sombrio, citações em destaque serifado e trilha Dark Drone em -28 dB.',
        titulos: [
          '7 Regras de Autodisciplina Extrema do Código Samurai',
          '4 Hábitos Estoicos para Ficar Inabalável sob Pressão',
          'O Princípio Esquecido que Elimina a Ansiedade em 5 Minutos',
        ],
        preserva: 'Autoridade histórica, tom solene e promessa de transformação.',
        muda: 'Foco em filosofia aplicada e rotina diária.',
      },
      {
        id: 'sub-3',
        kind: 'sub',
        label: '3 · Finanças & Psicologia do Dinheiro',
        sublabel: 'DOBRA 3',
        x: 685,
        y: 300,
        nicheNovo: 'Finanças Comportamentais & Negócios',
        subnicho: 'Histórias reais de fortunas, colapsos e decisões financeiras',
        publico: 'Público 25–55 com alto RPM interessado em dinheiro e estratégia',
        temaAlvo: `Trazer a tensão narrativa de ${ch} para casos reais de empresas, impérios e erros financeiros.`,
        comoAplicar: 'Destaque números e porcentagens em amarelo (#FACC15) com ritmo dinâmico (intensidade 75).',
        titulos: [
          'Como Uma Decisão de 1 Bilhão Quebrou o Maior Império do Setor',
          '5 Armadilhas Financeiras Silenciosas que Prendem a Classe Média',
          'A Estratégia Invisível por Trás das Maiores Fortunas Discretas',
        ],
        preserva: 'Storytelling investigativo e ganchos de contraste.',
        muda: 'Território de finanças/negócios com RPM significativamente maior.',
      },
      {
        id: 'sub-4',
        kind: 'sub',
        label: '4 · Ciência & Futuro Oculto',
        sublabel: 'DOBRA 4',
        x: 660,
        y: 400,
        nicheNovo: 'Ciência, Espaço & Tecnologia',
        subnicho: 'Fenômenos extremos, paradoxos e fronteiras do conhecimento',
        publico: 'Audiência global apaixonada por documentários científicos',
        temaAlvo: 'Explicar descobertas espaciais e paradoxos físicos com visual cinematográfico e ritmo constante.',
        comoAplicar: 'Aplique cenas de 4–6s com Ken Burns suave, selos de dados e narração documentário.',
        titulos: [
          'O Fenômeno no Espaço Profundo que Desafia a Física Atual',
          'Por Que Os Cientistas Ainda Não Conseguem Explicar Este Sinal',
          'O Que Aconteceria Se a Terra Parasse por Apenas 5 Segundos',
        ],
        preserva: 'Curiosidade extrema e formato faceless escalável em vários idiomas.',
        muda: 'Tema científico com alto apelo evergreen.',
      },
    ];
  }, [sourceChannel, baseNiche]);

  const selected = nodes.find((n) => n.id === selectedId) || nodes[0];

  const edges: [string, string][] = [
    ['center', 'mar-1'],
    ['center', 'mar-2'],
    ['center', 'mercado'],
    ['center', 'dobra'],
    ['dobra', 'sub-1'],
    ['dobra', 'sub-2'],
    ['dobra', 'sub-3'],
    ['dobra', 'sub-4'],
  ];

  const handleExportMd = () => {
    const md = [
      `# Dobra de Nicho — ${sourceChannel} (${baseNiche})`,
      '',
      ...nodes
        .filter((n) => n.id !== 'dobra')
        .map((n) =>
          [
            `## ${n.label} (${n.sublabel})`,
            `- **Nicho novo:** ${n.nicheNovo}`,
            `- **Subnicho:** ${n.subnicho}`,
            `- **Público:** ${n.publico}`,
            `- **Como aplicar:** ${n.comoAplicar}`,
            `- **Preserva:** ${n.preserva}`,
            `- **Muda:** ${n.muda}`,
            `- **Títulos prontos:**`,
            ...n.titulos.map((t) => `  - ${t}`),
            '',
          ].join('\n')
        ),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dobra-de-nicho-${sourceChannel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Barra superior da Dobra */}
      <div className="px-6 py-3 bg-surface-900/50 border-b border-surface-700/60 flex flex-wrap items-center gap-2.5 text-xs shrink-0">
        <input
          value={sourceChannel}
          onChange={(e) => setSourceChannel(e.target.value)}
          placeholder="Nome ou URL do canal referência..."
          className="w-60 bg-surface-900 border border-surface-700 rounded-lg px-3 py-1.5 text-zinc-100"
        />
        <input
          value={baseNiche}
          onChange={(e) => setBaseNiche(e.target.value)}
          placeholder="Nicho principal..."
          className="w-56 bg-surface-900 border border-surface-700 rounded-lg px-3 py-1.5 text-zinc-100"
        />
        <div className="flex-1" />
        <button
          onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
          className="p-1.5 rounded bg-surface-900 border border-surface-700 text-zinc-300 hover:text-white"
        >
          <MaterialIcon name="remove" size={15} />
        </button>
        <button
          onClick={() => setZoom(1)}
          className="px-2 py-1 rounded bg-surface-900 border border-surface-700 font-mono text-zinc-300"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
          className="p-1.5 rounded bg-surface-900 border border-surface-700 text-zinc-300 hover:text-white"
        >
          <MaterialIcon name="add" size={15} />
        </button>
        <button
          onClick={handleExportMd}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-white font-medium"
        >
          <MaterialIcon name="download" size={15} />
          Exportar Análise (.MD)
        </button>
      </div>

      {/* Mapa Mental + Painel Lateral */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className="flex-1 overflow-auto bg-surface-950 relative p-4 flex items-center justify-center">
          <svg
            viewBox="0 0 820 500"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            className="w-full max-w-[820px] h-auto transition-transform"
          >
            {/* Arestas */}
            {edges.map(([fromId, toId]) => {
              const a = nodes.find((n) => n.id === fromId)!;
              const b = nodes.find((n) => n.id === toId)!;
              const highlight = selectedId === fromId || selectedId === toId;
              return (
                <line
                  key={`${fromId}-${toId}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={highlight ? '#38BDF8' : '#253145'}
                  strokeWidth={highlight ? 2.2 : 1.4}
                  strokeDasharray={b.kind === 'mercado' ? '4 4' : undefined}
                />
              );
            })}

            {/* Nós */}
            {nodes.map((node) => {
              const isSelected = node.id === selectedId;
              const r = node.kind === 'center' ? 46 : node.kind === 'dobra' ? 38 : node.kind === 'sub' ? 28 : 36;
              const stroke =
                node.kind === 'mercado'
                  ? '#10B981'
                  : node.kind === 'dobra' || node.kind === 'sub'
                  ? '#F59E0B'
                  : '#0EA5E9';
              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedId(node.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={r}
                    fill={isSelected ? '#131D2D' : '#0A0E14'}
                    stroke={stroke}
                    strokeWidth={isSelected ? 3 : 1.6}
                  />
                  <text
                    x={node.x}
                    y={node.y - 3}
                    textAnchor="middle"
                    fill={stroke}
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    {node.sublabel.slice(0, 18)}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + r + 15}
                    textAnchor="middle"
                    fill={isSelected ? '#FFFFFF' : '#CBD5E1'}
                    fontSize="10.5"
                    fontWeight={isSelected ? '600' : '500'}
                  >
                    {node.label.slice(0, 30)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Painel Lateral de Detalhes (estilo print vídeo #15) */}
        <aside className="w-96 border-l border-surface-700/70 bg-surface-900 p-5 overflow-y-auto space-y-4 text-xs shrink-0">
          <div>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-mono">
              {selected.sublabel}
            </span>
            <h3 className="text-base font-semibold text-white mt-2">{selected.label}</h3>
            <p className="text-zinc-400 mt-1 leading-relaxed">{selected.temaAlvo}</p>
          </div>

          <div className="p-3 rounded-lg bg-surface-850 border border-surface-700/70 space-y-1.5">
            <div>
              <span className="text-accent-400 font-semibold">NICHO NOVO: </span>
              <span className="text-zinc-200">{selected.nicheNovo}</span>
            </div>
            <div>
              <span className="text-accent-400 font-semibold">SUBNICHO: </span>
              <span className="text-zinc-200">{selected.subnicho}</span>
            </div>
            <div>
              <span className="text-accent-400 font-semibold">PÚBLICO-ALVO: </span>
              <span className="text-zinc-300">{selected.publico}</span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-accent-500/10 border border-accent-500/30 space-y-1">
            <div className="text-accent-300 font-semibold flex items-center gap-1.5">
              <MaterialIcon name="rocket_launch" size={14} />
              COMO APLICAR NA PRÁTICA
            </div>
            <p className="text-zinc-200 leading-relaxed">{selected.comoAplicar}</p>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Títulos Prontos</div>
            {selected.titulos.map((t) => (
              <div
                key={t}
                className="p-2.5 rounded-lg bg-surface-850 border border-surface-700/70 flex items-center justify-between gap-2"
              >
                <span className="text-zinc-100 leading-snug">{t}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => navigator.clipboard.writeText(t)}
                    title="Copiar título"
                    className="p-1 rounded hover:bg-surface-700 text-zinc-400 hover:text-white"
                  >
                    <MaterialIcon name="content_copy" size={14} />
                  </button>
                  <button
                    onClick={() => onSendTitle(t)}
                    title="Enviar para fila do canal"
                    className="px-2 py-0.5 rounded bg-accent-500/20 hover:bg-accent-500/30 text-accent-300 font-medium"
                  >
                    + Fila
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 space-y-1">
              <div className="text-[10px] font-bold text-emerald-300 uppercase">O que preserva</div>
              <p className="text-[11px] text-zinc-300">{selected.preserva}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 space-y-1">
              <div className="text-[10px] font-bold text-amber-300 uppercase">O que muda</div>
              <p className="text-[11px] text-zinc-300">{selected.muda}</p>
            </div>
          </div>

          <button
            onClick={() =>
              onSaveIdea({
                niche: selected.nicheNovo,
                subniche: selected.subnicho,
                titleIdea: selected.titulos[0] || selected.label,
                notes: selected.comoAplicar,
              })
            }
            className="w-full py-2 rounded-lg bg-surface-800 hover:bg-surface-700 border border-surface-700 text-zinc-200 font-medium"
          >
            Salvar Dobra no Banco de Ideias
          </button>
        </aside>
      </div>
    </div>
  );
};
