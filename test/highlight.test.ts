import { describe, expect, it } from 'vitest';
import { findQuoteItems } from '@/lib/highlight';

describe('findQuoteItems', () => {
  const pieces = ['Refunds are', ' paid within ', '14 days', ' of the request.', 'Basic', '|', '10 USD'];

  it('finds a quote that spans several pieces', () => {
    expect(findQuoteItems(pieces, 'paid within 14 days')).toEqual([1, 2]);
  });

  it('ignores case and punctuation', () => {
    expect(findQuoteItems(pieces, 'REFUNDS ARE paid, within 14 days!')).toEqual([0, 1, 2]);
    expect(findQuoteItems(pieces, 'Basic 10 USD')).toEqual([4, 6]);
  });

  it('returns nothing when the words are not on the page', () => {
    expect(findQuoteItems(pieces, 'paid within 30 days')).toEqual([]);
    expect(findQuoteItems(pieces, '')).toEqual([]);
  });
});
