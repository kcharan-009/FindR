import { findQuoteItems } from './highlight';

/** Marks a column boundary in extracted text. Must match the server's extraction. */
export const CELL_SEPARATOR = ' | ';

export interface ParsedTable {
  header: string[];
  rows: string[][];
  /** Indexes into `rows` of the rows that hold the quoted words. */
  hitRows: number[];
  headerHit: boolean;
}

/**
 * Finds the first table in a stored passage (two or more consecutive lines with column
 * separators) and says which of its rows contain the quote.
 */
export function tableFrom(passage: string | null, quote: string): ParsedTable | null {
  if (!passage) return null;
  const lines = passage.split('\n');
  let start = -1;
  let end = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.includes(CELL_SEPARATOR)) {
      if (start === -1) start = i;
      end = i;
    } else if (start !== -1) break;
  }
  if (start === -1 || end - start < 1) return null;

  const tableLines = lines.slice(start, end + 1);
  const cells = tableLines.map((line) => line.split(CELL_SEPARATOR).map((c) => c.trim()));
  const width = Math.max(...cells.map((row) => row.length));
  const padded = cells.map((row) => [...row, ...Array<string>(width - row.length).fill('')]);
  const hit = findQuoteItems(tableLines, quote);
  return {
    header: padded[0]!,
    rows: padded.slice(1),
    hitRows: hit.filter((i) => i > 0).map((i) => i - 1),
    headerHit: hit.includes(0),
  };
}
