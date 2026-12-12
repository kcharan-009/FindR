import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface PageText {
  pageNumber: number;
  text: string;
}

export interface PositionedText {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Marks a column boundary, so table cells stay attached to their row. */
export const CELL_SEPARATOR = ' | ';

export function toLines(items: PositionedText[]): string {
  const rows: PositionedText[][] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    if (!item.text.trim()) continue;
    const row = rows.at(-1);
    if (row && Math.abs(row[0]!.y - item.y) <= Math.max(2, item.height * 0.4)) row.push(item);
    else rows.push([item]);
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      let line = '';
      let end = 0;
      for (const item of row) {
        if (line) {
          const gap = item.x - end;
          if (gap > item.height * 1.2) line += CELL_SEPARATOR;
          else if (gap > item.height * 0.15) line += ' ';
        }
        line += item.text.trim();
        end = item.x + item.width;
      }
      return line.normalize('NFKC');
    })
    .join('\n');
}

export class PageLimitError extends Error {
  constructor(readonly pages: number) {
    super(`PDF has ${pages} pages`);
  }
}

export async function extractPages(pdf: Uint8Array, maxPages = Infinity): Promise<PageText[]> {
  // pdf.js takes ownership of the buffer, so give it a copy.
  const task = getDocument({
    data: new Uint8Array(pdf),
    verbosity: 0,
    // Uploaded files are untrusted: no embedded font programs, no system fonts, no extra fetching.
    disableFontFace: true,
    useSystemFonts: false,
    disableAutoFetch: true,
    disableStream: true,
  });
  try {
    const document = await task.promise;
    if (document.numPages > maxPages) throw new PageLimitError(document.numPages);
    const pages: PageText[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const items = content.items.flatMap((item) =>
        'str' in item
          ? [{ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height }]
          : [],
      );
      pages.push({ pageNumber, text: toLines(items) });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
