import { describe, expect, it } from 'vitest';
import { buildReceipt } from '@/server/chat/receipt';

const base = { dropped: 0, kept: 0, reasons: {}, passages: [{ documentTitle: 'Terms', pageNumber: 3, versionNumber: 1, cited: false }] };

describe('buildReceipt', () => {
  it('reports an answered question', () => {
    expect(buildReceipt({ ...base, status: 'complete', model: 'm', kept: 2 })?.outcome).toBe('answered');
  });
  it('tells apart the three ways of not answering', () => {
    expect(buildReceipt({ ...base, status: 'insufficient', model: null })?.outcome).toBe('too_far');
    expect(buildReceipt({ ...base, status: 'insufficient', model: 'm', dropped: 2, reasons: { quote: 2 } })?.outcome).toBe('unverified');
    expect(buildReceipt({ ...base, status: 'insufficient', model: 'm' })?.outcome).toBe('not_in_passages');
  });
  it('has no receipt for removed or failed messages', () => {
    expect(buildReceipt({ ...base, status: 'redacted', model: 'm' })).toBeNull();
    expect(buildReceipt({ ...base, status: 'failed', model: null })).toBeNull();
  });
});
