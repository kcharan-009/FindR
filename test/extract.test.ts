import { describe, expect, it } from 'vitest';
import { extractPages } from '@/server/ingestion/extract';
import { makePdf } from './fixtures/make-pdf';

describe('extractPages', () => {
  it('keeps text with its page number', async () => {
    const pages = await extractPages(makePdf(['Alpha page', 'Beta (second) page']));
    expect(pages).toEqual([
      { pageNumber: 1, text: 'Alpha page' },
      { pageNumber: 2, text: 'Beta (second) page' },
    ]);
  });

  it('rejects a file that is not a PDF', async () => {
    await expect(extractPages(new TextEncoder().encode('not a pdf'))).rejects.toThrow();
  });
});

describe('tables', () => {
  it('keeps each row on one line with its cells separated', async () => {
    const [page] = await extractPages(
      makePdf([
        [
          { x: 72, y: 700, text: 'Plan' },
          { x: 300, y: 700, text: 'Price' },
          { x: 72, y: 680, text: 'Basic' },
          { x: 300, y: 680, text: '10 USD' },
        ],
      ]),
    );
    expect(page!.text).toBe('Plan | Price\nBasic | 10 USD');
  });
});
