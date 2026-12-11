const words = (text: string): string[] =>
  text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);

/**
 * Finds which text pieces of a PDF page hold a quote, ignoring case and punctuation
 * the same way the server does when it checks the quote. Returns piece indexes.
 */
export function findQuoteItems(pieces: string[], quote: string): number[] {
  const wanted = words(quote);
  if (wanted.length === 0) return [];
  const flat: { word: string; piece: number }[] = [];
  pieces.forEach((text, piece) => words(text).forEach((word) => flat.push({ word, piece })));
  for (let start = 0; start + wanted.length <= flat.length; start++) {
    if (wanted.every((word, k) => flat[start + k]!.word === word))
      return [...new Set(flat.slice(start, start + wanted.length).map((entry) => entry.piece))];
  }
  return [];
}
