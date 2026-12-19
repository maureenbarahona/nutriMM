/**
 * Normalizes strings for accent- and case-insensitive FTS5 search and cache keys.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'en', 'con', 'sin', 'al', 'para', 'por', 'un', 'una', 'unos', 'unas', 'y', 'o',
  'of', 'the', 'and', 'with', 'without', 'in', 'on', 'to', 'for', 'a', 'an', 'or',
]);

export function buildFtsMatchQuery(rawQuery: string, operator: 'AND' | 'OR' = 'AND'): string {
  const tokens = normalizeSearchText(rawQuery)
    .split(' ')
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  if (tokens.length === 0) return '';
  return tokens.map((t) => `${t}*`).join(` ${operator} `);
}
