import React, { useEffect, useMemo, useState } from 'react';
import { SkillRecord } from '../../types';
import { MaterialIcon } from '../MaterialIcon';

const CATEGORIES: ('Todas' | SkillRecord['category'])[] = [
  'Todas',
  'Estilos',
  'Prompts SRT',
  'Direção',
  'Personagens',
  'Roteiro',
  'Personalizada',
];

export const SkillsLibraryView: React.FC = () => {
  const [skills, setSkills] = useState<SkillRecord[]>([]);
  const [category, setCategory] = useState<'Todas' | SkillRecord['category']>('Todas');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewSkill, setPreviewSkill] = useState<SkillRecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // New skill form
  const [title, setTitle] = useState('');
  const [newCat, setNewCat] = useState<SkillRecord['category']>('Personalizada');
  const [desc, setDesc] = useState('');
  const [content, setContent] = useState('');

  useEffect(() => {
    window.darkplanner.listSkills().then(setSkills);
  }, []);

  const filtered = useMemo(
    () =>
      skills.filter((s) => {
        if (onlyFavs && !s.favorite) return false;
        if (category !== 'Todas' && s.category !== category) return false;
        return true;
      }),
    [skills, category, onlyFavs]
  );

  const handleCopy = async (skill: SkillRecord) => {
    await navigator.clipboard.writeText(skill.content);
    setCopiedId(skill.id);
    setSkills(await window.darkplanner.incrementSkillCopy(skill.id));
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const updated = await window.darkplanner.createSkill({
      title,
      category: newCat,
      description: desc || 'Skill personalizada do criador.',
      content,
    });
    setSkills(updated);
    setTitle('');
    setDesc('');
    setContent('');
    setShowCreate(false);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      <header className="px-6 py-4 border-b border-surface-700/70 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5">
          <MaterialIcon name="auto_awesome" size={20} className="text-accent-400" />
          <h1 className="text-base font-semibold text-white">Biblioteca de Skills</h1>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-accent-500/20 text-accent-300 border border-accent-500/30">
            {skills.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setOnlyFavs((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs ${
              onlyFavs
                ? 'bg-accent-500/15 border-accent-500/40 text-accent-300'
                : 'bg-surface-900 border-surface-700 text-zinc-300'
            }`}
          >
            <MaterialIcon name="bookmark" size={15} />
            Salvas
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
          >
            <MaterialIcon name="add" size={16} />
            Nova Skill
          </button>
        </div>
      </header>

      {/* Filtros de categoria */}
      <div className="px-6 py-3 border-b border-surface-700/50 flex items-center gap-1.5 overflow-x-auto text-xs shrink-0">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 rounded-lg border transition-colors shrink-0 ${
              category === cat
                ? 'bg-accent-500/15 border-accent-500/40 text-white font-medium'
                : 'bg-surface-900 border-surface-700/60 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grade de Cards (estilo Biblioteca de Skills v2.0.20) */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((skill) => (
            <div
              key={skill.id}
              className="rounded-xl bg-surface-900 border border-surface-700/80 hover:border-accent-500/45 transition-colors overflow-hidden flex flex-col"
            >
              {/* Banner visual clean estilo v2.0.20 */}
              <button
                onClick={() => setPreviewSkill(skill)}
                className="h-28 px-5 bg-gradient-to-br from-accent-600/25 via-surface-850 to-surface-950 border-b border-surface-700/60 flex flex-col items-center justify-center text-center relative group"
              >
                <span className="px-2 py-0.5 rounded bg-accent-500 text-white text-[10px] font-mono font-bold tracking-wider mb-1.5">
                  {skill.badge}
                </span>
                <div className="text-sm font-bold text-white tracking-tight line-clamp-2 group-hover:text-accent-300 transition-colors">
                  {skill.title}
                </div>
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">{skill.description}</p>
                  <div className="mt-2.5 text-[11px] text-zinc-500 font-mono">
                    {skill.category} · {skill.copyCount} cópias
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    onClick={() => handleCopy(skill)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      copiedId === skill.id
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-accent-500/15 hover:bg-accent-500/25 border-accent-500/35 text-accent-300'
                    }`}
                  >
                    <MaterialIcon name={copiedId === skill.id ? 'check' : 'content_copy'} size={14} />
                    {copiedId === skill.id ? 'Copiado' : 'Copiar'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPreviewSkill(skill)}
                      title="Ver prompt completo"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-surface-800"
                    >
                      <MaterialIcon name="visibility" size={16} />
                    </button>
                    <button
                      onClick={async () => setSkills(await window.darkplanner.toggleFavoriteSkill(skill.id))}
                      title="Favoritar"
                      className={`p-1.5 rounded-lg hover:bg-surface-800 ${
                        skill.favorite ? 'text-accent-400' : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      <MaterialIcon name={skill.favorite ? 'bookmark' : 'bookmark_border'} size={16} />
                    </button>
                    {!skill.builtIn && (
                      <button
                        onClick={async () => setSkills(await window.darkplanner.deleteSkill(skill.id))}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400"
                      >
                        <MaterialIcon name="delete_outline" size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal: Visualizar Prompt */}
      {previewSkill && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-2xl bg-surface-900 border border-surface-700 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-white">{previewSkill.title}</h3>
              <button onClick={() => setPreviewSkill(null)} className="text-zinc-400 hover:text-white">
                <MaterialIcon name="close" size={18} />
              </button>
            </div>
            <pre className="p-4 rounded-lg bg-surface-950 border border-surface-700 text-xs font-mono text-zinc-200 whitespace-pre-wrap max-h-96 overflow-y-auto">
              {previewSkill.content}
            </pre>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPreviewSkill(null)} className="px-3 py-1.5 text-xs text-zinc-400">
                Fechar
              </button>
              <button
                onClick={() => handleCopy(previewSkill)}
                className="px-4 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs font-medium text-white"
              >
                Copiar Skill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Nova Skill */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg bg-surface-900 border border-surface-700 rounded-xl p-5 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Criar Skill Personalizada</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-zinc-400 hover:text-white">
                <MaterialIcon name="close" size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nome da Skill..."
                className="col-span-2 bg-surface-850 border border-surface-700 rounded-lg px-3 py-2 text-zinc-100"
              />
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as SkillRecord['category'])}
                className="bg-surface-850 border border-surface-700 rounded-lg px-2 py-2 text-zinc-100"
              >
                {CATEGORIES.filter((c) => c !== 'Todas').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Descrição curta do que a skill faz..."
              className="w-full bg-surface-850 border border-surface-700 rounded-lg px-3 py-2 text-zinc-100"
            />
            <textarea
              required
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Cole aqui o prompt completo da skill..."
              className="w-full bg-surface-850 border border-surface-700 rounded-lg p-3 font-mono text-zinc-100"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-zinc-400">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-white font-medium">
                Salvar Skill
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
