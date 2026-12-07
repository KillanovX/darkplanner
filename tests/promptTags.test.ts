import { describe, expect, it } from 'vitest';
import { parsePromptBatch, sanitizeIngredientName } from '../src/lib/promptTags';

describe('promptTags parser', () => {
  it('sanitiza nomes de ingredientes removendo colchetes e caracteres inválidos', () => {
    expect(sanitizeIngredientName('[Rafael]')).toBe('Rafael');
    expect(sanitizeIngredientName('Cenário: Floresta/01')).toBe('Cenário Floresta01');
  });

  it('interpreta tags I, V, IV, duração e referências [Nome]', () => {
    const raw = [
      '[I] [Rafael] caminhando em uma biblioteca antiga',
      '[IV] [6s] [Rafael] abre um livro brilhante em [Biblioteca]',
      'V: 8s: Câmera aérea sobre cidade futurista',
    ].join('\n');

    const parsed = parsePromptBatch(raw, 'image', ['Rafael', 'Biblioteca']);
    expect(parsed).toHaveLength(3);
    expect(parsed[0].mode).toBe('image');
    expect(parsed[0].ingredients).toEqual(['Rafael']);
    expect(parsed[1].mode).toBe('image-to-video');
    expect(parsed[1].durationSec).toBe(6);
    expect(parsed[1].ingredients).toEqual(['Rafael', 'Biblioteca']);
    expect(parsed[1].missingIngredients).toHaveLength(0);
    expect(parsed[2].mode).toBe('video');
    expect(parsed[2].durationSec).toBe(8);
  });

  it('alerta quando há ingrediente ausente ou mais de 3 referências', () => {
    const parsed = parsePromptBatch('[I] [A] [B] [C] [D] cena de teste', 'image', ['A', 'B']);
    expect(parsed[0].missingIngredients).toEqual(['C', 'D']);
    expect(parsed[0].warnings.length).toBeGreaterThanOrEqual(2);
  });
});
