# Dark Planner v3

Ferramenta **100% gratuita, open-source e local-first** para criadores de canais dark no YouTube.

Sem mensalidade, sem servidor pago, sem login obrigatório — todos os projetos, canais e vídeos ficam na sua própria máquina.

## Módulos incluídos

- **Canais & Esteira de Produção:** organize cada canal em uma pasta local legível (`canal.md`, `estado.json`, `memoria.md`, `videos/NN-slug/`), importe títulos em lote e acompanhe o pipeline completo (Roteiro → Narração → Mídia → Edição → Exportado).
- **Niche Finder:** pesquise subnichos e vídeos **outliers** (alta razão views/inscritos) usando sua própria chave gratuita da YouTube Data API v3 (BYOK), monitore canais concorrentes via RSS oficial do YouTube (sem API key) e envie ideias vencedoras direto para a fila de um canal.
- **Studio Visual:** editor multi-faixas (Vídeo/Imagem, Destaques/Texto, Narração, Música/SFX) com preview em tempo real (16:9 e 9:16), presets cinematográficos (Ken Burns, destaques editoriais, transições) e snapshots de histórico.
- **Exportação dupla:** renderização direta em **MP4 via FFmpeg local** com fila e progresso em tempo real **+** exportação de projeto pronto para abrir no **CapCut Desktop** (`draft_content.json` e `draft_meta_info.json`).

## Desenvolvimento

```bash
npm install
npm run dev
```

## Build e instalador Windows

```bash
npm run test
npm run typecheck
npm run dist:win
```

## Licença

MIT — livre para uso pessoal e comercial por criadores de conteúdo.
