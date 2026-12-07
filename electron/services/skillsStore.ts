import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';

export interface SkillRecord {
  id: string;
  title: string;
  category: 'Estilos' | 'Prompts SRT' | 'Roteiro' | 'Personagens' | 'Direção' | 'Personalizada';
  badge: string;
  description: string;
  content: string;
  favorite: boolean;
  copyCount: number;
  builtIn: boolean;
  createdAt: string;
}

const DEFAULT_SKILLS: Omit<SkillRecord, 'createdAt'>[] = [
  {
    id: 'skill-extrator',
    title: 'SKILL EXTRATOR — Criador de Estilos Visuais',
    category: 'Estilos',
    badge: 'ESTILO',
    description:
      'Faz engenharia reversa de imagens de referência e devolve um Estilo Visual estruturado pronto para reutilizar no canal.',
    content: `Você é um Diretor de Arte especialista em canais dark.
Analise a imagem de referência fornecida e gere um GUIA DE ESTILO VISUAL reutilizável contendo:
1. Paleta dominante (5 códigos hexadecimais e papel de cada cor)
2. Iluminação e atmosfera (direção da luz, contraste, névoa, temperatura)
3. Lente, enquadramento e textura (ex.: 35mm anamórfica, granulação de filme, pintura a óleo digital)
4. Prompt-base reutilizável em inglês (com placeholder [SUBJECT] para trocar apenas a cena)
5. Negative prompt (elementos proibidos para manter consistência).`,
    favorite: true,
    copyCount: 0,
    builtIn: true,
  },
  {
    id: 'skill-mestre-srt',
    title: 'SKILL MESTRE — Gerador de Imagens por SRT',
    category: 'Prompts SRT',
    badge: 'SRT',
    description:
      'Transforma qualquer arquivo SRT em uma lista numerada de prompts de imagem sincronizados bloco a bloco.',
    content: `Você receberá um arquivo SRT (legenda com timestamps) e o Estilo Visual do canal.
Para cada bloco de cena (agrupando a cada 4 a 6 segundos):
- Informe: [Cena NN | 00:00 -> 00:05]
- Escreva 1 prompt cinematográfico em inglês que represente visualmente a ideia falada (sem texto dentro da imagem)
- Aplique o Estilo Visual do canal no final de cada prompt
- Indique o movimento de câmera sugerido (zoom-in, zoom-out, pan-left ou estático).`,
    favorite: true,
    copyCount: 0,
    builtIn: true,
  },
  {
    id: 'skill-diretor-cinematografico',
    title: 'Diretor Cinematográfico SRT — Imagem + Vídeo',
    category: 'Direção',
    badge: 'DIREÇÃO',
    description:
      'Transforma cada bloco de um SRT em um take cinematográfico sincronizado indicando quais cenas viram imagem e quais viram vídeo.',
    content: `Atue como Diretor de Fotografia para documentários dark no YouTube.
Dado o SRT abaixo, decupe o roteiro em cenas de 4-7s definindo para cada cena:
1. Timestamp exato (início -> fim)
2. Tipo de mídia: [IMAGEM + KEN BURNS] ou [CLIPE DE VÍDEO] (use vídeo apenas nos 20% momentos de maior impacto)
3. Enquadramento (Plano Geral, Plano Médio, Close-up, Macro)
4. Prompt visual em inglês + Destaque tipográfico (opcional, máximo 4 palavras).`,
    favorite: false,
    copyCount: 0,
    builtIn: true,
  },
  {
    id: 'skill-personagens-consistentes',
    title: 'SKILL MESTRE — Personagens Consistentes',
    category: 'Personagens',
    badge: 'CONSISTÊNCIA',
    description:
      'Analisa o roteiro/SRT, identifica personagens recorrentes e gera fichas visuais fixas para manter o mesmo rosto e figurino.',
    content: `Leia o roteiro/SRT abaixo e extraia todos os personagens recorrentes.
Para cada personagem, crie uma FICHA FIXA em inglês (idade aparente, traços faciais, cabelo, vestimenta exata, paleta).
Depois, gere os prompts das cenas inserindo exatamente a ficha fixa do personagem sempre que ele aparecer, garantindo consistência visual do início ao fim do vídeo.`,
    favorite: false,
    copyCount: 0,
    builtIn: true,
  },
  {
    id: 'skill-roteiro-retencao',
    title: 'Roteirista Viral Dark — Gancho e Retenção',
    category: 'Roteiro',
    badge: 'ROTEIRO',
    description:
      'Estrutura roteiros narrados de 8 a 15 minutos com gancho nos primeiros 15 segundos, loops abertos e ritmo de retenção.',
    content: `Escreva um roteiro completo para canal dark no YouTube sobre o tema: [INSIRA O TEMA].
Regras obrigatórias:
- Gancho (0-15s): abra direto na tensão ou paradoxo, sem "olá pessoal" ou apresentações.
- Estrutura em 4 atos com um open-loop ao final de cada ato.
- Frases curtas, ritmo falado natural, fáceis de narrar em TTS.
- Marque entre colchetes [DESTAQUE: ...] até 6 frases curtas para virarem texto na tela.`,
    favorite: false,
    copyCount: 0,
    builtIn: true,
  },
  {
    id: 'skill-dobra-subnicho',
    title: 'Arquiteto de Subnichos & Títulos Outliers',
    category: 'Roteiro',
    badge: 'NICHO',
    description:
      'Gera 10 variações de subnichos menos saturados e 15 títulos com alto potencial de CTR a partir de um nicho amplo.',
    content: `Dado o nicho amplo [NICHO], proponha:
1. 5 micro-subnichos com baixa concorrência e alto apelo narrativo (formato faceless).
2. Para o subnicho mais forte, crie 10 títulos seguindo padrões comprovados de curiosidade/contraste (máximo 65 caracteres).
3. Para cada título, sugira o conceito da thumbnail em 1 frase (máximo 3 palavras na arte).`,
    favorite: false,
    copyCount: 0,
    builtIn: true,
  },
];

export class SkillsStore {
  private readonly filePath: string;

  constructor(userDataDir: string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.filePath = path.join(userDataDir, 'skills-library.json');
  }

  private ensureSeed(): SkillRecord[] {
    if (!fs.existsSync(this.filePath)) {
      const now = new Date().toISOString();
      const seeded: SkillRecord[] = DEFAULT_SKILLS.map((s) => ({ ...s, createdAt: now }));
      fs.writeFileSync(this.filePath, JSON.stringify(seeded, null, 2), 'utf-8');
      return seeded;
    }
    try {
      return JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as SkillRecord[];
    } catch {
      return [];
    }
  }

  private saveAll(skills: SkillRecord[]): SkillRecord[] {
    fs.writeFileSync(this.filePath, JSON.stringify(skills, null, 2), 'utf-8');
    return skills;
  }

  list(): SkillRecord[] {
    return this.ensureSeed();
  }

  create(input: {
    title: string;
    category: SkillRecord['category'];
    badge?: string;
    description: string;
    content: string;
  }): SkillRecord[] {
    const list = this.ensureSeed();
    list.unshift({
      id: uuidv4(),
      title: input.title.trim(),
      category: input.category,
      badge: (input.badge || input.category).toUpperCase().slice(0, 14),
      description: input.description.trim(),
      content: input.content,
      favorite: false,
      copyCount: 0,
      builtIn: false,
      createdAt: new Date().toISOString(),
    });
    return this.saveAll(list);
  }

  toggleFavorite(id: string): SkillRecord[] {
    const list = this.ensureSeed().map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s));
    return this.saveAll(list);
  }

  incrementCopy(id: string): SkillRecord[] {
    const list = this.ensureSeed().map((s) => (s.id === id ? { ...s, copyCount: s.copyCount + 1 } : s));
    return this.saveAll(list);
  }

  delete(id: string): SkillRecord[] {
    const list = this.ensureSeed().filter((s) => s.id !== id || s.builtIn);
    return this.saveAll(list);
  }
}
