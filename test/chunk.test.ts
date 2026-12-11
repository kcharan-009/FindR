import { describe, expect, it } from 'vitest';
import { chunkPages } from '@/server/ingestion/chunk';

const countTokens = (text: string) => text.split(/\s+/).filter(Boolean).length;
const options = { maxTokens: 12, overlapTokens: 4, countTokens };

describe('chunkPages', () => {
  it('never mixes pages', () => {
    const chunks = chunkPages(
      [
        { pageNumber: 1, text: 'first page' },
        { pageNumber: 2, text: 'second page' },
      ],
      options,
    );
    expect(chunks.map((c) => [c.pageNumber, c.content])).toEqual([
      [1, 'first page'],
      [2, 'second page'],
    ]);
  });

  it('overlaps neighbouring chunks and respects the limit', () => {
    const text = Array.from({ length: 8 }, (_, i) => `line ${i} has words`).join('\n');
    const chunks = chunkPages([{ pageNumber: 1, text }], options);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.tokenCount <= options.maxTokens)).toBe(true);
    expect(chunks[1]!.content.split('\n')[0]).toBe(chunks[0]!.content.split('\n').at(-1));
    expect(chunks.at(-1)!.content).toContain('line 7');
  });

  it('repeats the table header in later chunks', () => {
    const rows = Array.from({ length: 10 }, (_, i) => `Item${i} | ${i} USD`);
    const chunks = chunkPages([{ pageNumber: 1, text: ['Name | Price', ...rows].join('\n') }], options);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.content.startsWith('Name | Price'))).toBe(true);
    expect(chunks.every((c) => c.tokenCount <= options.maxTokens)).toBe(true);
  });

  it('splits a line longer than the limit', () => {
    const text = Array.from({ length: 30 }, (_, i) => `w${i}`).join(' ');
    const chunks = chunkPages([{ pageNumber: 1, text }], { ...options, overlapTokens: 0 });
    expect(chunks.map((c) => c.content).join(' ')).toBe(text);
  });
});
