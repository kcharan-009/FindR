import { describe, expect, it } from 'vitest';
import { tableFrom } from '@/lib/table';

const passage = ['Prices are listed below.', 'Plan | Price | Users', 'Basic | 10 USD | 1', 'Pro | 25 USD | 5', 'Enterprise | 90 USD | Unlimited', 'Prices exclude tax.'].join('\n');

describe('tableFrom', () => {
  it('rebuilds the table and finds the cited row', () => {
    const t = tableFrom(passage, 'Pro 25 USD 5')!;
    expect(t.header).toEqual(['Plan', 'Price', 'Users']);
    expect(t.rows).toHaveLength(3);
    expect(t.hitRows).toEqual([1]);
    expect(t.headerHit).toBe(false);
  });
  it('is null for plain text and for missing passages', () => {
    expect(tableFrom('Just a sentence about refunds.', 'a sentence')).toBeNull();
    expect(tableFrom(null, 'anything')).toBeNull();
    expect(tableFrom('One | row only', 'row only')).toBeNull();
  });
  it('pads short rows so the grid stays rectangular', () => {
    const t = tableFrom('A | B | C\n1 | 2', '1 2')!;
    expect(t.rows[0]).toEqual(['1', '2', '']);
  });
});
