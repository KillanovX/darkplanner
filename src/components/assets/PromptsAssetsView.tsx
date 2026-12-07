import React, { useMemo, useState } from 'react';
import { parsePromptBatch, PromptMediaMode, sanitizeIngredientName } from '../../lib/promptTags';
import { MaterialIcon } from '../MaterialIcon';

interface AssetItem {
  id: string;
  name: string;
  kind: 'character' | 'ingredient';
  dna: string;
  voice?: string;
}

const STORAGE_KEY = 'dp3_assets_packages';

function loadAssets(): AssetItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AssetItem[]) : [];
  } catch {
    return [];
  }
}

export const PromptsAssetsView: React.FC = () => {
  const [assets, setAssets] = useState<AssetItem[]>(loadAssets);
  const [assetName, setAssetName] = useState('');
  const [assetKind, setAssetKind] = useState<'character' | 'ingredient'>('character');
  const [assetDna, setAssetDna] = useState('');
  const [assetVoice, setAssetVoice] = useState('');

  const [defaultMode, setDefaultMode] = useState<PromptMediaMode>('image');
  const [batchText, setBatchText] = useState('');
  const [copied, setCopied] = useState(false);

  const saveAssets = (next: AssetItem[]) => {
    setAssets(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeIngredientName(assetName);
    if (!clean) return;
    if (assets.some((a) => a.name.toLowerCase() === clean.toLowerCase())) return;
    saveAssets([
      {
        id: crypto.randomUUID(),
        name: clean,
        kind: assetKind,
        dna: assetDna.trim(),
        voice: assetKind === 'character' ? assetVoice.trim() : undefined,
      },
      ...assets,
    ]);
    setAssetName('');
    setAssetDna('');
    setAssetVoice('');
  };

  const parsed = useMemo(
    () =>
      parsePromptBatch(
        batchText,
        defaultMode,
        assets.map((a) => a.name)
      ),
    [batchText, defaultMode, assets]
  );

  const stats = useMemo(
    () => ({
      total: parsed.length,
      img: parsed.filter((p) => p.mode === 'image').length,
      vid: parsed.filter((p) => p.mode === 'video').length,
      iv: parsed.filter((p) => p.mode === 'image-to-video').length,
      warnings: parsed.filter((p) => p.warnings.length > 0).length,
    }),
    [parsed]
  );

  const handleCopyResolved = async () => {
    const assetMap = new Map(assets.map((a) => [a.name.toLowerCase(), a]));
    const resolved = parsed
      .map((p) => {
        let text = p.cleanText;
        for (const ing of p.ingredients) {
          const item = assetMap.get(ing.toLowerCase());
          if (item?.dna) {
            text = text.replace(new RegExp(`\\[${ing}\\]`, 'gi'), `${item.name} (${item.dna})`);
          }
        }
        const tag = p.mode === 'image-to-video' ? '[IV]' : p.mode === 'video' ? '[V]' : '[I]';
        const dur = p.durationSec ? ` [${p.durationSec}s]` : '';
        return `${String(p.index).padStart(2, '0')}. ${tag}${dur} ${text}`;
      })
      .join('\n');
    await navigator.clipboard.writeText(resolved);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface-950">
      <header className="h-14 px-6 border-b border-surface-700/70 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <MaterialIcon name="groups" size={20} className="text-accent-400" />
          <h1 className="text-base font-semibold text-white">Personagens, Ingredientes & Validador de Prompts</h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2 py-0.5 rounded bg-surface-900 border border-surface-700 text-zinc-300">
            {stats.total} prompts ({stats.img} I · {stats.vid} V · {stats.iv} IV)
          </span>
          {stats.warnings > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300">
              {stats.warnings} alerta(s)
            </span>
          )}
        </div>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Coluna Esquerda: Pacotes de Personagens & Ingredientes */}
        <div className="lg:col-span-4 border-r border-surface-700/70 p-5 flex flex-col gap-4 overflow-y-auto text-xs">
          <form onSubmit={handleAddAsset} className="p-3.5 rounded-xl bg-surface-900 border border-surface-700/80 space-y-2.5">
            <div className="font-semibold text-white">Novo Personagem ou Ingrediente</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Nome (ex.: Teo)"
                className="bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
              />
              <select
                value={assetKind}
                onChange={(e) => setAssetKind(e.target.value as 'character' | 'ingredient')}
                className="bg-surface-850 border border-surface-700 rounded-lg px-2 py-1.5 text-zinc-200"
              >
                <option value="character">Personagem</option>
                <option value="ingredient">Cenário / Objeto</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={assetDna}
              onChange={(e) => setAssetDna(e.target.value)}
              placeholder="DNA visual fixo (rosto, roupa, paleta, estilo)..."
              className="w-full bg-surface-850 border border-surface-700 rounded-lg p-2 text-zinc-100"
            />
            {assetKind === 'character' && (
              <input
                value={assetVoice}
                onChange={(e) => setAssetVoice(e.target.value)}
                placeholder="Voz associada (opcional)"
                className="w-full bg-surface-850 border border-surface-700 rounded-lg px-2.5 py-1.5 text-zinc-100"
              />
            )}
            <button type="submit" className="w-full py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-white font-medium">
              Salvar no Pacote
            </button>
          </form>

          <div className="space-y-2">
            {assets.length === 0 ? (
              <p className="text-zinc-500">
                Cadastre personagens ou cenários e referencie nos prompts usando <code>[Nome]</code>.
              </p>
            ) : (
              assets.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-surface-900 border border-surface-700/70 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <MaterialIcon
                        name={a.kind === 'character' ? 'person' : 'landscape'}
                        size={15}
                        className={a.kind === 'character' ? 'text-accent-400' : 'text-emerald-400'}
                      />
                      <span className="font-mono font-semibold text-white">[{a.name}]</span>
                    </div>
                    <button
                      onClick={() => saveAssets(assets.filter((x) => x.id !== a.id))}
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <MaterialIcon name="close" size={14} />
                    </button>
                  </div>
                  {a.dna && <p className="text-[11px] text-zinc-400 leading-snug">{a.dna}</p>}
                  {a.voice && <div className="text-[10px] font-mono text-purple-300">Voz: {a.voice}</div>}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Coluna Direita: Validador de Lote de Prompts com Tags */}
        <div className="lg:col-span-8 p-5 flex flex-col gap-3 overflow-hidden text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">Modo padrão:</span>
              <select
                value={defaultMode}
                onChange={(e) => setDefaultMode(e.target.value as PromptMediaMode)}
                className="bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-1 text-zinc-200"
              >
                <option value="image">Imagem [I]</option>
                <option value="video">Vídeo [V]</option>
                <option value="image-to-video">Imagem → Vídeo [IV]</option>
              </select>
              <span className="text-[11px] text-zinc-500">1 prompt por linha · tags [I] [V] [IV] [4s/6s/8s] + [Nome]</span>
            </div>

            <button
              onClick={handleCopyResolved}
              disabled={parsed.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 disabled:opacity-40 text-white font-medium"
            >
              <MaterialIcon name={copied ? 'check' : 'content_copy'} size={15} />
              {copied ? 'Copiado com DNA expandido!' : 'Copiar Lote Resolvido'}
            </button>
          </div>

          <textarea
            rows={7}
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
            placeholder={
              '[I] [Teo] caminhando por um corredor escuro de biblioteca antiga\n[IV] [6s] [Teo] abre um manuscrito dourado com poeira no ar\n[V] [8s] Plano aéreo cinematográfico de uma cidade histórica ao amanhecer'
            }
            className="w-full bg-surface-900 border border-surface-700 rounded-xl p-3 font-mono text-zinc-100 resize-none"
          />

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {parsed.map((item) => (
              <div
                key={item.index}
                className="p-2.5 rounded-lg bg-surface-900 border border-surface-700/70 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-zinc-500">#{String(item.index).padStart(2, '0')}</span>
                    <span className="px-1.5 py-0.2 rounded bg-accent-500/15 text-accent-300 font-mono text-[10px]">
                      {item.mode === 'image-to-video' ? 'IV' : item.mode === 'video' ? 'V' : 'I'}
                    </span>
                    {item.durationSec && (
                      <span className="px-1.5 py-0.2 rounded bg-surface-800 text-zinc-300 font-mono text-[10px]">
                        {item.durationSec}s
                      </span>
                    )}
                    {item.ingredients.map((ing) => (
                      <span
                        key={ing}
                        className={`px-1.5 py-0.2 rounded font-mono text-[10px] ${
                          item.missingIngredients.includes(ing)
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        [{ing}]
                      </span>
                    ))}
                  </div>
                  <div className="text-zinc-200 mt-1">{item.cleanText}</div>
                  {item.warnings.map((w) => (
                    <div key={w} className="text-[11px] text-amber-300 mt-0.5">
                      {w}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
