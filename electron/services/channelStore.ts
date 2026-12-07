import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';

export type VideoStage = 'ideia' | 'roteiro' | 'narracao' | 'midia' | 'edicao' | 'exportado';

export interface ChannelShortcut {
  id: string;
  name: string;
  url: string;
}

export interface ChannelEditStyle {
  aspectRatio: '16:9' | '9:16' | '1:1';
  fps: 24 | 30 | 60;
  kenBurnsIntensity: 'suave' | 'medio' | 'intenso';
  defaultTransition: 'none' | 'fade' | 'dissolve' | 'wipe';
  highlightPreset: string;
  fontFamily: string;
  accentColor: string;
  officialVoice?: string;
  notes: string;
}

export interface ChannelVideo {
  id: string;
  slug: string;
  order: number;
  title: string;
  stage: VideoStage;
  folderPath: string;
  studioProjectId?: string;
  scriptPath?: string;
  narrationPath?: string;
  exportPath?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelRecord {
  id: string;
  name: string;
  niche: string;
  language: string;
  folderPath: string;
  editStyle: ChannelEditStyle;
  shortcuts?: ChannelShortcut[];
  videos: ChannelVideo[];
  createdAt: string;
  updatedAt: string;
}

interface ChannelRegistry {
  channels: { id: string; folderPath: string }[];
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'sem-titulo';
}

export function defaultEditStyle(aspectRatio: '16:9' | '9:16' | '1:1' = '16:9'): ChannelEditStyle {
  return {
    aspectRatio,
    fps: 30,
    kenBurnsIntensity: 'suave',
    defaultTransition: 'fade',
    highlightPreset: 'editorial',
    fontFamily: 'Inter',
    accentColor: '#7C5CFF',
    notes: 'Ritmo constante, cortes a cada 4-6s, destaques apenas em frases-chave.',
  };
}

export class ChannelStore {
  private readonly registryPath: string;
  private readonly getWorkspaceRoot: () => string;

  constructor(userDataDir: string, getWorkspaceRoot: () => string) {
    fs.mkdirSync(userDataDir, { recursive: true });
    this.registryPath = path.join(userDataDir, 'channels-registry.json');
    this.getWorkspaceRoot = getWorkspaceRoot;
  }

  private readRegistry(): ChannelRegistry {
    if (!fs.existsSync(this.registryPath)) {
      return { channels: [] };
    }
    try {
      return JSON.parse(fs.readFileSync(this.registryPath, 'utf-8')) as ChannelRegistry;
    } catch {
      return { channels: [] };
    }
  }

  private writeRegistry(reg: ChannelRegistry): void {
    fs.writeFileSync(this.registryPath, JSON.stringify(reg, null, 2), 'utf-8');
  }

  private stateFilePath(folderPath: string): string {
    return path.join(folderPath, 'estado.json');
  }

  private writeChannelFiles(channel: ChannelRecord): void {
    fs.mkdirSync(channel.folderPath, { recursive: true });
    fs.mkdirSync(path.join(channel.folderPath, 'videos'), { recursive: true });
    fs.mkdirSync(path.join(channel.folderPath, 'skills'), { recursive: true });

    // estado.json é a fonte da verdade estruturada do canal
    fs.writeFileSync(this.stateFilePath(channel.folderPath), JSON.stringify(channel, null, 2), 'utf-8');

    // canal.md legível por humanos e por IAs externas
    const canalMd = [
      `# ${channel.name}`,
      '',
      `- **Nicho:** ${channel.niche || 'Não definido'}`,
      `- **Idioma:** ${channel.language}`,
      `- **Pasta:** ${channel.folderPath}`,
      '',
      '## Estilo de Edição',
      `- **Proporção:** ${channel.editStyle.aspectRatio}`,
      `- **FPS:** ${channel.editStyle.fps}`,
      `- **Ken Burns:** ${channel.editStyle.kenBurnsIntensity}`,
      `- **Transição padrão:** ${channel.editStyle.defaultTransition}`,
      `- **Preset de destaque:** ${channel.editStyle.highlightPreset}`,
      `- **Cor de destaque:** ${channel.editStyle.accentColor}`,
      `- **Notas:** ${channel.editStyle.notes}`,
      '',
    ].join('\n');
    fs.writeFileSync(path.join(channel.folderPath, 'canal.md'), canalMd, 'utf-8');

    const memoriaPath = path.join(channel.folderPath, 'memoria.md');
    if (!fs.existsSync(memoriaPath)) {
      fs.writeFileSync(
        memoriaPath,
        `# Memória do Canal — ${channel.name}\n\n- ${channel.createdAt.slice(0, 10)}: Canal criado no Dark Planner v3.\n`,
        'utf-8'
      );
    }

    const edicaoSkillPath = path.join(channel.folderPath, 'skills', 'edicao.md');
    if (!fs.existsSync(edicaoSkillPath)) {
      fs.writeFileSync(
        edicaoSkillPath,
        `# Diretrizes de Edição — ${channel.name}\n\n- Proporção: ${channel.editStyle.aspectRatio} (${channel.editStyle.fps}fps)\n- Movimento: Ken Burns ${channel.editStyle.kenBurnsIntensity}\n- ${channel.editStyle.notes}\n`,
        'utf-8'
      );
    }
  }

  private appendMemory(folderPath: string, line: string): void {
    const memoriaPath = path.join(folderPath, 'memoria.md');
    const date = new Date().toISOString().slice(0, 10);
    fs.appendFileSync(memoriaPath, `- ${date}: ${line}\n`, 'utf-8');
  }

  list(): ChannelRecord[] {
    const reg = this.readRegistry();
    const valid: ChannelRecord[] = [];
    for (const entry of reg.channels) {
      const statePath = this.stateFilePath(entry.folderPath);
      if (!fs.existsSync(statePath)) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(statePath, 'utf-8')) as ChannelRecord;
        valid.push(parsed);
      } catch {
        // Ignora entrada corrompida sem derrubar a lista
      }
    }
    return valid.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getById(channelId: string): ChannelRecord {
    const found = this.list().find((c) => c.id === channelId);
    if (!found) throw new Error(`Canal não encontrado: ${channelId}`);
    return found;
  }

  create(input: {
    name: string;
    niche: string;
    language?: string;
    folderPath?: string;
    aspectRatio?: '16:9' | '9:16' | '1:1';
  }): ChannelRecord {
    const name = input.name.trim();
    if (!name) throw new Error('Informe um nome para o canal.');

    const existing = this.list();
    if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`Já existe um canal chamado "${name}".`);
    }

    const root = this.getWorkspaceRoot();
    const folderPath = input.folderPath?.trim() || path.join(root, 'canais', slugify(name));
    const now = new Date().toISOString();

    const channel: ChannelRecord = {
      id: uuidv4(),
      name,
      niche: input.niche.trim() || 'Geral',
      language: input.language?.trim() || 'pt-BR',
      folderPath,
      editStyle: defaultEditStyle(input.aspectRatio || '16:9'),
      videos: [],
      createdAt: now,
      updatedAt: now,
    };

    this.writeChannelFiles(channel);

    const reg = this.readRegistry();
    reg.channels.push({ id: channel.id, folderPath: channel.folderPath });
    this.writeRegistry(reg);

    return channel;
  }

  delete(channelId: string): void {
    // Remove apenas do registro (não apaga arquivos do usuário no disco)
    const reg = this.readRegistry();
    reg.channels = reg.channels.filter((c) => c.id !== channelId);
    this.writeRegistry(reg);
  }

  addVideosBatch(channelId: string, titles: string[]): ChannelRecord {
    const channel = this.getById(channelId);
    const cleaned = titles.map((t) => t.trim()).filter(Boolean);
    if (cleaned.length === 0) return channel;

    const existingTitles = new Set(channel.videos.map((v) => v.title.toLowerCase()));
    let maxOrder = channel.videos.reduce((acc, v) => Math.max(acc, v.order), 0);
    const now = new Date().toISOString();
    let added = 0;

    for (const title of cleaned) {
      if (existingTitles.has(title.toLowerCase())) continue;
      maxOrder += 1;
      const prefix = String(maxOrder).padStart(2, '0');
      const slug = `${prefix}-${slugify(title)}`;
      const videoFolder = path.join(channel.folderPath, 'videos', slug);
      fs.mkdirSync(videoFolder, { recursive: true });
      fs.mkdirSync(path.join(videoFolder, 'midia'), { recursive: true });

      const scriptPath = path.join(videoFolder, 'roteiro.md');
      if (!fs.existsSync(scriptPath)) {
        fs.writeFileSync(scriptPath, `# ${title}\n\n## Gancho\n\n## Desenvolvimento\n\n## Fechamento\n`, 'utf-8');
      }

      channel.videos.push({
        id: uuidv4(),
        slug,
        order: maxOrder,
        title,
        stage: 'ideia',
        folderPath: videoFolder,
        scriptPath,
        createdAt: now,
        updatedAt: now,
      });
      existingTitles.add(title.toLowerCase());
      added += 1;
    }

    if (added > 0) {
      channel.updatedAt = now;
      this.writeChannelFiles(channel);
      this.appendMemory(channel.folderPath, `Adicionados ${added} vídeo(s) à fila.`);
    }
    return channel;
  }

  updateVideo(
    channelId: string,
    videoId: string,
    patch: Partial<
      Pick<ChannelVideo, 'title' | 'stage' | 'notes' | 'studioProjectId' | 'scriptPath' | 'narrationPath' | 'exportPath'>
    >
  ): ChannelRecord {
    const channel = this.getById(channelId);
    const idx = channel.videos.findIndex((v) => v.id === videoId);
    if (idx === -1) throw new Error(`Vídeo não encontrado: ${videoId}`);

    const prev = channel.videos[idx];
    const now = new Date().toISOString();
    channel.videos[idx] = { ...prev, ...patch, updatedAt: now };
    channel.updatedAt = now;

    this.writeChannelFiles(channel);
    if (patch.stage && patch.stage !== prev.stage) {
      this.appendMemory(channel.folderPath, `[${prev.slug}] etapa alterada: ${prev.stage} → ${patch.stage}.`);
    }
    return channel;
  }

  updateEditStyle(channelId: string, patch: Partial<ChannelEditStyle>): ChannelRecord {
    const channel = this.getById(channelId);
    channel.editStyle = { ...channel.editStyle, ...patch };
    channel.updatedAt = new Date().toISOString();
    this.writeChannelFiles(channel);
    this.appendMemory(channel.folderPath, `Estilo de edição atualizado (${channel.editStyle.aspectRatio}, Ken Burns ${channel.editStyle.kenBurnsIntensity}).`);
    return channel;
  }

  addShortcut(channelId: string, name: string, url: string): ChannelRecord {
    const channel = this.getById(channelId);
    const list = channel.shortcuts || [];
    list.push({ id: uuidv4(), name: name.trim(), url: url.trim() });
    channel.shortcuts = list;
    channel.updatedAt = new Date().toISOString();
    this.writeChannelFiles(channel);
    return channel;
  }

  removeShortcut(channelId: string, shortcutId: string): ChannelRecord {
    const channel = this.getById(channelId);
    channel.shortcuts = (channel.shortcuts || []).filter((s) => s.id !== shortcutId);
    channel.updatedAt = new Date().toISOString();
    this.writeChannelFiles(channel);
    return channel;
  }

  readVideoScript(channelId: string, videoId: string): string {
    const channel = this.getById(channelId);
    const video = channel.videos.find((v) => v.id === videoId);
    if (!video) throw new Error('Vídeo não encontrado.');
    const target = video.scriptPath || path.join(video.folderPath, 'roteiro.md');
    if (!fs.existsSync(target)) return '';
    return fs.readFileSync(target, 'utf-8');
  }

  saveVideoScript(channelId: string, videoId: string, content: string): void {
    const channel = this.getById(channelId);
    const video = channel.videos.find((v) => v.id === videoId);
    if (!video) throw new Error('Vídeo não encontrado.');
    const target = video.scriptPath || path.join(video.folderPath, 'roteiro.md');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf-8');
  }
}
