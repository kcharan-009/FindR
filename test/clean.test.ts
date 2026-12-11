import { describe, expect, it } from 'vitest';
import { cleanText } from '@/server/ingestion/clean';

describe('cleanText', () => {
  it('removes null bytes, which Postgres rejects', () => {
    expect(cleanText('ab\u0000c')).toBe('abc');
  });

  it('joins words split by a line-break hyphen', () => {
    expect(cleanText('inter-\nnational law')).toBe('international law');
  });

  it('keeps table separators and drops blank lines', () => {
    expect(cleanText('Plan  |  Price\n\n\nBasic | 10')).toBe('Plan | Price\nBasic | 10');
  });
});
