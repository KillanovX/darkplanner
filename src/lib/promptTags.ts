export type PromptMediaMode = 'image' | 'video' | 'image-to-video';

export interface ParsedPromptLine {
  index: number;
  raw: string;
  mode: PromptMediaMode;
  durationSec?: 4 | 6 | 8;
  ingredients: string[];
  missingIngredients: string[];
  warnings: string[];
  cleanText: string;
}

export function sanitizeIngredientName(name: string): string {
  return name.replace(/[\[\]{}()<>\\/|:*?"']/g, '').trim();
}

export function parsePromptBatch(
  rawText: string,
  defaultMode: PromptMediaMode = 'image',
  knownIngredients: string[] = []
): ParsedPromptLine[] {
  const knownSet = new Set(knownIngredients.map((n) => n.trim().toLowerCase()));
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line, i) => {
    let rest = line;
    let mode: PromptMediaMode = defaultMode;
    let durationSec: 4 | 6 | 8 | undefined;
    const warnings: string[] = [];

    // Prefixos de modo no início absoluto: [IV], IV:, [I], I:, [V], V:, [I+V]
    const modeMatch = rest.match(/^(?:\[(IV|I\+V|I|V)\]|(IV|I|V)\s*[:\-]\s*)/i);
    if (modeMatch) {
      const tag = (modeMatch[1] || modeMatch[2]).toUpperCase();
      if (tag === 'IV' || tag === 'I+V') mode = 'image-to-video';
      else if (tag === 'V') mode = 'video';
      else mode = 'image';
      rest = rest.slice(modeMatch[0].length).trim();
    }

    // Prefixo de duração (4, 6, 8s) para vídeo
    const durMatch = rest.match(/^(?:\[(4|6|8)s?\]|(4|6|8)s?\s*[:\-]\s*)/i);
    if (durMatch) {
      const val = Number(durMatch[1] || durMatch[2]) as 4 | 6 | 8;
      if (mode === 'image') {
        warnings.push(`Tag de duração ${val}s ignorada em modo imagem.`);
      } else {
        durationSec = val;
      }
      rest = rest.slice(durMatch[0].length).trim();
    }

    // Ingredientes / Personagens via [Nome]
    const ingredients: string[] = [];
    const ingMatches = rest.matchAll(/\[([^\]]+)\]/g);
    for (const m of ingMatches) {
      const name = m[1].trim();
      if (!name || /^(I|V|IV|I\+V|4|6|8)s?$/i.test(name)) continue;
      if (!ingredients.includes(name)) ingredients.push(name);
    }

    const missingIngredients =
      knownSet.size > 0 ? ingredients.filter((ing) => !knownSet.has(ing.toLowerCase())) : [];
    if (missingIngredients.length > 0) {
      warnings.push(`Ingrediente(s) não cadastrado(s): ${missingIngredients.join(', ')}`);
    }
    if (ingredients.length > 3) {
      warnings.push(`Mais de 3 referências (${ingredients.length}); alguns geradores aceitam no máximo 3.`);
    }

    return {
      index: i + 1,
      raw: line,
      mode,
      durationSec,
      ingredients,
      missingIngredients,
      warnings,
      cleanText: rest,
    };
  });
}
