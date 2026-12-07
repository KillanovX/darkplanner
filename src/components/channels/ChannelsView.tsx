import React, { useEffect, useState } from 'react';
import { ChannelRecord, ChannelVideo, VideoStage } from '../../types';
import { MaterialIcon } from '../MaterialIcon';
import { ScriptEditorDrawer } from './ScriptEditorDrawer';

interface ChannelsViewProps {
  onOpenInStudio: (channel: ChannelRecord, video: ChannelVideo) => void;
  onSendScriptToTts?: (title: string, script: string) => void;
  initialSelectedId?: string | null;
  openCreateToken?: number;
  onChannelsChanged?: () => void;
}

const STAGES: { id: VideoStage; label: string; color: string }[] = [
  { id: 'ideia', label: 'Ideia', color: 'bg-zinc-700/60 text-zinc-300' },
  { id: 'roteiro', label: 'Roteiro', color: 'bg-sky-500/15 text-sky-300' },
  { id: 'narracao', label: 'Narração', color: 'bg-indigo-500/15 text-indigo-300' },
  { id: 'midia', label: 'Mídia', color: 'bg-amber-500/15 text-amber-300' },
  { id: 'edicao', label: 'Edição', color: 'bg-purple-500/15 text-purple-300' },
  { id: 'exportado', label: 'Exportado', color: 'bg-emerald-500/15 text-emerald-300' },
];

export const ChannelsView: React.FC<ChannelsViewProps> = ({
  onOpenInStudio,
  onSendScriptToTts,
  initialSelectedId,
  openCreateToken,
  onChannelsChanged,
}) => {
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId || null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [editingScriptVideo, setEditingScriptVideo] = useState<ChannelVideo | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showBatch, setShowBatch] = useState(false);
  const [showStyle, setShowStyle] = useState(false);
  const [showShortcutModal, setShowShortcutModal] = useState(false);
  const [shortcutName, setShortcutName] = useState('');
  const [shortcutUrl, setShortcutUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Create channel form
  const [name, setName] = useState('');
  const [niche, setNiche] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [customFolder, setCustomFolder] = useState('');

  // Batch titles
  const [batchText, setBatchText] = useState('');

  const load = async () => {
    const list = await window.darkplanner.listChannels();
    setChannels(list);
    if (!selectedId && list.length > 0) setSelectedId(initialSelectedId || list[0].id);
    onChannelsChanged?.();
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (initialSelectedId) setSelectedId(initialSelectedId);
  }, [initialSelectedId]);

  useEffect(() => {
    if (openCreateToken && openCreateToken > 0) setShowCreate(true);
  }, [openCreateToken]);

  const selected = channels.find((c) => c.id === selectedId) || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await window.darkplanner.createChannel({
        name,
        niche,
        aspectRatio,
        folderPath: customFolder || undefined,
      });
      setName('');
      setNiche('');
      setCustomFolder('');
      setShowCreate(false);
      await load();
      setSelectedId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const titles = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (titles.length === 0) return;
    const updated = await window.darkplanner.addVideosBatch(selected.id, titles);
    setChannels((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setBatchText('');
    setShowBatch(false);
  };

  const handleStageChange = async (video: ChannelVideo, stage: VideoStage) => {
    if (!selected) return;
    const updated = await window.darkplanner.updateVideo(selected.id, video.id, { stage });
    setChannels((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleStyleSave = async (patch: Partial<ChannelRecord['editStyle']>) => {
    if (!selected) return;
    const updated = await window.darkplanner.updateChannelEditStyle(selected.id, patch);
    setChannels((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleDeleteChannel = async (channelId: string) => {
    await window.darkplanner.deleteChannel(channelId);
    const list = await window.darkplanner.listChannels();
    setChannels(list);
    setSelectedId(list[0]?.id || null);
  };

  return (
    <div className="h-full flex overflow-hidden">
      {/* Coluna de Canais */}
      <div className="w-72 border-r border-surface-700/70 bg-surface-900/50 flex flex-col">
        <div className="h-14 px-4 border-b border-surface-700/70 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Canais</h2>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white transition-colors"
          >
            <MaterialIcon name="add" size={16} />
            Novo
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {channels.length === 0 ? (
            <div className="p-4 rounded-lg border border-dashed border-surface-700 text-center space-y-2">
              <p className="text-xs text-zinc-400">Nenhum canal cadastrado.</p>
              <button
                onClick={() => setShowCreate(true)}
                className="text-xs text-accent-400 hover:underline font-medium"
              >
                Criar primeiro canal
              </button>
            </div>
          ) : (
            channels.map((ch) => {
              const active = ch.id === selectedId;
              const doneCount = ch.videos.filter((v) => v.stage === 'exportado').length;
              return (
                <button
                  key={ch.id}
                  onClick={() => setSelectedId(ch.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    active
                      ? 'bg-surface-800 border-accent-500/40'
                      : 'bg-surface-900/40 border-surface-700/50 hover:bg-surface-850'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white truncate">{ch.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-700 text-zinc-300">
                      {ch.editStyle.aspectRatio}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="truncate">{ch.niche}</span>
                    <span className="font-mono shrink-0">
                      {doneCount}/{ch.videos.length}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Área Principal do Canal */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {!selected ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
            <MaterialIcon name="subscriptions" size={40} className="text-zinc-600" />
            <h3 className="text-base font-medium text-zinc-200">Selecione ou crie um canal</h3>
            <p className="text-xs text-zinc-500 max-w-md">
              Cada canal gera uma pasta local organizada com <code className="text-zinc-300">canal.md</code>,{' '}
              <code className="text-zinc-300">estado.json</code>, <code className="text-zinc-300">memoria.md</code> e
              uma pasta por vídeo em <code className="text-zinc-300">videos/NN-slug/</code>.
            </p>
          </div>
        ) : (
          <>
            <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-base font-semibold text-white truncate">{selected.name}</h1>
                  <span className="text-xs px-2 py-0.5 rounded bg-surface-800 border border-surface-700 text-zinc-300">
                    {selected.niche}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex bg-surface-900 border border-surface-700 rounded-md p-0.5 text-xs">
                  <button
                    onClick={() => setViewMode('kanban')}
                    className={`px-2 py-1 rounded ${viewMode === 'kanban' ? 'bg-surface-700 text-white' : 'text-zinc-400'}`}
                  >
                    Kanban
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`px-2 py-1 rounded ${viewMode === 'list' ? 'bg-surface-700 text-white' : 'text-zinc-400'}`}
                  >
                    Lista
                  </button>
                </div>
                <button
                  onClick={() => setShowShortcutModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 text-xs text-zinc-200 border border-surface-700"
                >
                  <MaterialIcon name="link" size={15} />
                  Atalho
                </button>
                <button
                  onClick={() => window.darkplanner.openPath(selected.folderPath)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 text-xs text-zinc-200 border border-surface-700"
                >
                  <MaterialIcon name="folder_open" size={16} />
                  Pasta
                </button>
                <button
                  onClick={() => setShowStyle((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-surface-800 hover:bg-surface-700 text-xs text-zinc-200 border border-surface-700"
                >
                  <MaterialIcon name="palette" size={16} />
                  Estilo
                </button>
                <button
                  onClick={() => setShowBatch(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
                >
                  <MaterialIcon name="playlist_add" size={16} />
                  Adicionar Títulos
                </button>
                <button
                  onClick={() => handleDeleteChannel(selected.id)}
                  title="Remover canal da lista (mantém arquivos no disco)"
                  className="p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-surface-800"
                >
                  <MaterialIcon name="delete_outline" size={18} />
                </button>
              </div>
            </header>

            {/* Barra de Atalhos Personalizados do Canal */}
            {(selected.shortcuts || []).length > 0 && (
              <div className="px-6 py-2 bg-surface-900/60 border-b border-surface-700/60 flex items-center gap-2 flex-wrap text-xs">
                <span className="text-zinc-500 text-[11px]">Atalhos:</span>
                {(selected.shortcuts || []).map((sc) => (
                  <div
                    key={sc.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-850 border border-surface-700 text-zinc-200"
                  >
                    <button
                      onClick={() => window.darkplanner.openExternal(sc.url)}
                      className="hover:text-accent-400"
                    >
                      {sc.name}
                    </button>
                    <button
                      onClick={async () => {
                        const updated = await window.darkplanner.removeChannelShortcut(selected.id, sc.id);
                        setChannels((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
                      }}
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <MaterialIcon name="close" size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showStyle && (
              <div className="px-6 py-4 bg-surface-900 border-b border-surface-700/70 grid grid-cols-5 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-zinc-400">Narrador Oficial</span>
                  <input
                    value={selected.editStyle.officialVoice || ''}
                    onChange={(e) => handleStyleSave({ officialVoice: e.target.value })}
                    placeholder="Ex.: onyx / Maria"
                    className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-400">Proporção</span>
                  <select
                    value={selected.editStyle.aspectRatio}
                    onChange={(e) => handleStyleSave({ aspectRatio: e.target.value as '16:9' | '9:16' | '1:1' })}
                    className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                  >
                    <option value="16:9">16:9 (Horizontal)</option>
                    <option value="9:16">9:16 (Shorts / Reels)</option>
                    <option value="1:1">1:1 (Quadrado)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-400">Ken Burns padrão</span>
                  <select
                    value={selected.editStyle.kenBurnsIntensity}
                    onChange={(e) =>
                      handleStyleSave({ kenBurnsIntensity: e.target.value as 'suave' | 'medio' | 'intenso' })
                    }
                    className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                  >
                    <option value="suave">Suave</option>
                    <option value="medio">Médio</option>
                    <option value="intenso">Intenso</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-400">Transição padrão</span>
                  <select
                    value={selected.editStyle.defaultTransition}
                    onChange={(e) =>
                      handleStyleSave({ defaultTransition: e.target.value as 'none' | 'fade' | 'dissolve' | 'wipe' })
                    }
                    className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                  >
                    <option value="none">Corte seco</option>
                    <option value="fade">Fade</option>
                    <option value="dissolve">Dissolve</option>
                    <option value="wipe">Wipe</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-zinc-400">Notas de edição</span>
                  <input
                    value={selected.editStyle.notes}
                    onChange={(e) => handleStyleSave({ notes: e.target.value })}
                    className="w-full bg-surface-850 border border-surface-700 rounded px-2 py-1.5 text-zinc-100"
                  />
                </label>
              </div>
            )}

            {/* Lista / Esteira de Vídeos */}
            <div className="flex-1 overflow-y-auto p-6">
              {selected.videos.length === 0 ? (
                <div className="p-10 rounded-xl border border-dashed border-surface-700 text-center space-y-2">
                  <MaterialIcon name="video_library" size={32} className="text-zinc-600" />
                  <p className="text-sm text-zinc-300">Fila de produção vazia</p>
                  <p className="text-xs text-zinc-500">
                    Cole 1 ou vários títulos de uma vez — cada vídeo ganha sua pasta{' '}
                    <code className="text-zinc-300">NN-slug/</code> e <code className="text-zinc-300">roteiro.md</code>.
                  </p>
                </div>
              ) : viewMode === 'kanban' ? (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 h-full items-start">
                  {STAGES.map((stage) => {
                    const colVideos = selected.videos.filter((v) => v.stage === stage.id);
                    return (
                      <div
                        key={stage.id}
                        className="rounded-xl bg-surface-900/70 border border-surface-700/70 p-2.5 flex flex-col gap-2 min-h-[240px]"
                      >
                        <div className="flex items-center justify-between px-1 pb-1 border-b border-surface-700/60">
                          <span className={`text-[11px] px-2 py-0.5 rounded font-medium ${stage.color}`}>
                            {stage.label}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500">{colVideos.length}</span>
                        </div>
                        <div className="space-y-2">
                          {colVideos.map((video) => (
                            <div
                              key={video.id}
                              className="p-2.5 rounded-lg bg-surface-850 border border-surface-700/70 hover:border-accent-500/40 space-y-2"
                            >
                              <div className="text-[10px] font-mono text-zinc-500">{video.slug}</div>
                              <div className="text-xs font-medium text-white line-clamp-2">{video.title}</div>
                              <select
                                value={video.stage}
                                onChange={(e) => handleStageChange(video, e.target.value as VideoStage)}
                                className="w-full bg-surface-900 border border-surface-700 rounded px-1.5 py-1 text-[11px] text-zinc-300"
                              >
                                {STAGES.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => setEditingScriptVideo(video)}
                                  className="flex-1 py-1 rounded bg-surface-800 hover:bg-surface-700 text-[11px] text-zinc-200"
                                >
                                  Roteiro
                                </button>
                                <button
                                  onClick={() => onOpenInStudio(selected, video)}
                                  className="flex-1 py-1 rounded bg-accent-500/15 hover:bg-accent-500/25 text-[11px] text-accent-300 font-medium"
                                >
                                  Studio
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  {selected.videos.map((video) => {
                    const stageMeta = STAGES.find((s) => s.id === video.stage) || STAGES[0];
                    return (
                      <div
                        key={video.id}
                        className="p-3.5 rounded-lg bg-surface-900 border border-surface-700/70 flex items-center justify-between gap-4 hover:border-surface-700"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-zinc-500">{video.slug}</span>
                            <span className={`text-[11px] px-2 py-0.5 rounded font-medium ${stageMeta.color}`}>
                              {stageMeta.label}
                            </span>
                          </div>
                          <div className="text-sm font-medium text-white truncate mt-0.5">{video.title}</div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={video.stage}
                            onChange={(e) => handleStageChange(video, e.target.value as VideoStage)}
                            className="bg-surface-850 border border-surface-700 rounded-md px-2 py-1.5 text-xs text-zinc-200"
                          >
                            {STAGES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>

                          <button
                            onClick={() => setEditingScriptVideo(video)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-surface-850 hover:bg-surface-800 border border-surface-700 text-xs text-zinc-200"
                          >
                            <MaterialIcon name="description" size={15} />
                            Roteiro
                          </button>

                          <button
                            onClick={() => window.darkplanner.openPath(video.folderPath)}
                            title="Abrir pasta do vídeo"
                            className="p-1.5 rounded-md bg-surface-850 hover:bg-surface-800 border border-surface-700 text-zinc-300"
                          >
                            <MaterialIcon name="folder" size={16} />
                          </button>

                          <button
                            onClick={() => onOpenInStudio(selected, video)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-accent-500/15 hover:bg-accent-500/25 border border-accent-500/30 text-xs font-medium text-accent-300"
                          >
                            <MaterialIcon name="movie_edit" size={15} />
                            Abrir no Studio
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Modal: Criar Canal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md bg-surface-900 border border-surface-700 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Novo Canal</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-zinc-500 hover:text-zinc-200">
                <MaterialIcon name="close" size={18} />
              </button>
            </div>
            {error && <div className="p-2.5 rounded bg-rose-500/15 text-rose-300 text-xs">{error}</div>}
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Nome do canal</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Arquivos do Mistério"
                className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Nicho</span>
                <input
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  placeholder="Ex.: Mistérios históricos"
                  className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Formato</span>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16' | '1:1')}
                  className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100"
                >
                  <option value="16:9">16:9 Horizontal</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Quadrado</option>
                </select>
              </label>
            </div>
            <div className="space-y-1 text-xs">
              <span className="text-zinc-400">Pasta local (opcional — usa workspace padrão se vazio)</span>
              <div className="flex gap-2">
                <input
                  value={customFolder}
                  onChange={(e) => setCustomFolder(e.target.value)}
                  placeholder="Padrão: Documents/DarkPlanner/canais/..."
                  className="flex-1 bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const folder = await window.darkplanner.selectFolder('Escolher pasta do canal');
                    if (folder) setCustomFolder(folder);
                  }}
                  className="px-3 rounded-md bg-surface-800 border border-surface-700 text-zinc-300 hover:text-white"
                >
                  <MaterialIcon name="folder_open" size={16} />
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3 py-1.5 rounded-md text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-md bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
              >
                Criar Canal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Adicionar Títulos em Lote */}
      {showBatch && selected && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleAddBatch}
            className="w-full max-w-lg bg-surface-900 border border-surface-700 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Adicionar vídeos em lote — {selected.name}</h3>
              <button type="button" onClick={() => setShowBatch(false)} className="text-zinc-500 hover:text-zinc-200">
                <MaterialIcon name="close" size={18} />
              </button>
            </div>
            <textarea
              rows={6}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={'Um título por linha...\nO Mistério da Ilha Desaparecida\nPor que o Império Caiu em 48 Horas'}
              className="w-full bg-surface-850 border border-surface-700 rounded-md p-3 text-xs text-zinc-100 font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBatch(false)}
                className="px-3 py-1.5 rounded-md text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-md bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
              >
                Criar Pastas na Fila
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Modal: Adicionar Atalho Personalizado */}
      {showShortcutModal && selected && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!shortcutName.trim() || !shortcutUrl.trim()) return;
              const updated = await window.darkplanner.addChannelShortcut(selected.id, shortcutName, shortcutUrl);
              setChannels((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
              setShortcutName('');
              setShortcutUrl('');
              setShowShortcutModal(false);
            }}
            className="w-full max-w-sm bg-surface-900 border border-surface-700 rounded-xl p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-semibold text-white">Novo Atalho — {selected.name}</h3>
            <input
              required
              value={shortcutName}
              onChange={(e) => setShortcutName(e.target.value)}
              placeholder="Nome (ex.: Claude Agente, Pasta Thumbs)"
              className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100"
            />
            <input
              required
              value={shortcutUrl}
              onChange={(e) => setShortcutUrl(e.target.value)}
              placeholder="https://..."
              className="w-full bg-surface-850 border border-surface-700 rounded-md px-3 py-2 text-zinc-100"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShowShortcutModal(false)} className="px-3 py-1.5 text-zinc-400">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-md bg-accent-500 text-white font-medium">
                Salvar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Drawer: Editor de Roteiro */}
      {editingScriptVideo && selected && (
        <ScriptEditorDrawer
          channel={selected}
          video={editingScriptVideo}
          onClose={() => setEditingScriptVideo(null)}
          onSendToTts={onSendScriptToTts}
        />
      )}
    </div>
  );
};
