import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ChannelStore, slugify } from '../electron/services/channelStore';

const tempDirs: string[] = [];

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-channel-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('ChannelStore', () => {
  it('normaliza slugs corretamente', () => {
    expect(slugify('O Mistério da Ilha Perdida!')).toBe('o-misterio-da-ilha-perdida');
  });

  it('cria canal com canal.md, estado.json, memoria.md e videos em lote sem duplicar', () => {
    const root = makeTempDir();
    const userData = path.join(root, 'userdata');
    const workspace = path.join(root, 'workspace');
    const store = new ChannelStore(userData, () => workspace);

    const channel = store.create({ name: 'Arquivos Ocultos', niche: 'Mistérios', aspectRatio: '16:9' });
    expect(fs.existsSync(path.join(channel.folderPath, 'canal.md'))).toBe(true);
    expect(fs.existsSync(path.join(channel.folderPath, 'estado.json'))).toBe(true);
    expect(fs.existsSync(path.join(channel.folderPath, 'memoria.md'))).toBe(true);

    const updated = store.addVideosBatch(channel.id, [
      'A Cidade Submersa',
      'a cidade submersa', // duplicado (deve ser ignorado)
      'O Código de 1945',
    ]);
    expect(updated.videos).toHaveLength(2);
    expect(updated.videos[0].slug).toBe('01-a-cidade-submersa');
    expect(updated.videos[1].slug).toBe('02-o-codigo-de-1945');
    expect(fs.existsSync(path.join(updated.videos[0].folderPath, 'roteiro.md'))).toBe(true);

    const staged = store.updateVideo(channel.id, updated.videos[0].id, { stage: 'edicao' });
    expect(staged.videos[0].stage).toBe('edicao');
  });
});
