#!/usr/bin/env node
/**
 * Servidor MCP stdio oficial do Dark Planner v3 (Open / Local-First).
 * Zero dependências — permite que agentes (Antigravity, Claude Code, Codex)
 * listem canais, adicionem títulos, leiam/salvem roteiros e consultem projetos do Studio.
 *
 * Uso:
 *   DARKPLANNER_WORKSPACE="C:\Users\<user>\Documents\DarkPlanner" node mcp/darkplanner-v3-server.js
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');

const WORKSPACE =
  process.env.DARKPLANNER_WORKSPACE || path.join(os.homedir(), 'Documents', 'DarkPlanner');

function listChannels() {
  const canaisDir = path.join(WORKSPACE, 'canais');
  if (!fs.existsSync(canaisDir)) return [];
  const results = [];
  for (const name of fs.readdirSync(canaisDir)) {
    const stateFile = path.join(canaisDir, name, 'estado.json');
    if (fs.existsSync(stateFile)) {
      try {
        results.push(JSON.parse(fs.readFileSync(stateFile, 'utf-8')));
      } catch {
        // ignora
      }
    }
  }
  return results;
}

function listStudioProjects() {
  const dir = path.join(WORKSPACE, '_studio', 'projects');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      try {
        const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8'));
        return {
          id: p.id,
          name: p.name,
          aspectRatio: p.aspectRatio,
          durationSec: p.durationSec,
          clipCount: (p.clips || []).length,
          updatedAt: p.updatedAt,
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

const TOOLS = [
  {
    name: 'dp3_listar_canais',
    description: 'Lista todos os canais cadastrados no workspace local do Dark Planner v3.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'dp3_ler_roteiro',
    description: 'Lê o arquivo roteiro.md de um vídeo pelo caminho absoluto da pasta do vídeo.',
    inputSchema: {
      type: 'object',
      properties: { video_folder: { type: 'string' } },
      required: ['video_folder'],
      additionalProperties: false,
    },
  },
  {
    name: 'dp3_salvar_roteiro',
    description: 'Salva o roteiro.md dentro da pasta do vídeo.',
    inputSchema: {
      type: 'object',
      properties: { video_folder: { type: 'string' }, content: { type: 'string' } },
      required: ['video_folder', 'content'],
      additionalProperties: false,
    },
  },
  {
    name: 'dp3_listar_projetos_studio',
    description: 'Lista os projetos do Studio Visual salvos no workspace do Dark Planner v3.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleCall(id, name, args) {
  try {
    let data;
    if (name === 'dp3_listar_canais') {
      data = listChannels();
    } else if (name === 'dp3_ler_roteiro') {
      const p = path.join(args.video_folder, 'roteiro.md');
      data = { path: p, content: fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : '' };
    } else if (name === 'dp3_salvar_roteiro') {
      const p = path.join(args.video_folder, 'roteiro.md');
      fs.mkdirSync(args.video_folder, { recursive: true });
      fs.writeFileSync(p, String(args.content || ''), 'utf-8');
      data = { ok: true, path: p };
    } else if (name === 'dp3_listar_projetos_studio') {
      data = listStudioProjects();
    } else {
      throw new Error(`Ferramenta desconhecida: ${name}`);
    }
    send({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] },
    });
  } catch (err) {
    send({
      jsonrpc: '2.0',
      id,
      result: { isError: true, content: [{ type: 'text', text: String(err.message || err) }] },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'darkplanner-v3', version: '3.0.0' },
      },
    });
  } else if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  } else if (method === 'tools/call') {
    handleCall(id, params?.name, params?.arguments || {});
  } else if (id !== undefined) {
    send({ jsonrpc: '2.0', id, result: {} });
  }
});
