import { CELL_SEPARATOR, type PageText } from './extract';

export interface Chunk {
  pageNumber: number;
  chunkIndex: number;
  content: string;
  tokenCount: number;
}

export interface ChunkOptions {
  maxTokens: number;
  overlapTokens: number;
  countTokens: (text: string) => number;
}

interface Line {
  text: string;
  tokens: number;
  /** First row of the table this line belongs to, if it is a later row. */
  header?: Line;
}

function splitLongLine(text: string, { maxTokens, countTokens }: ChunkOptions): string[] {
  if (countTokens(text) <= maxTokens) return [text];
  const parts: string[] = [];
  let part = '';
  for (const word of text.split(/\s+/)) {
    const next = part ? `${part} ${word}` : word;
    if (part && countTokens(next) > maxTokens) {
      parts.push(part);
      part = word;
    } else {
      part = next;
    }
  }
  if (part) parts.push(part);
  return parts;
}

function toTokenLines(text: string, options: ChunkOptions): Line[] {
  let header: Line | undefined;
  return text.split('\n').flatMap((raw) => {
    const isRow = raw.includes(CELL_SEPARATOR);
    if (!isRow) header = undefined;
    return splitLongLine(raw.trim(), options)
      .filter(Boolean)
      .map((part) => {
        const line: Line = { text: part, tokens: options.countTokens(part), header };
        if (isRow && !header) header = line;
        return line;
      });
  });
}

/** Chunks never cross a page, so every citation has an exact page number. */
export function chunkPages(pages: PageText[], options: ChunkOptions): Chunk[] {
  const chunks: Chunk[] = [];
  const size = (lines: Line[]) => lines.reduce((sum, line) => sum + line.tokens, 0);

  for (const page of pages) {
    let current: Line[] = [];
    let fresh = 0; // lines not already present in an earlier chunk

    const flush = () => {
      if (fresh === 0) return;
      const header = current[0]?.header;
      // Repeat the column titles when a chunk starts in the middle of a table.
      const lines = header && !current.includes(header) ? [header, ...current] : current;
      const content = lines.map((line) => line.text).join('\n');
      chunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: chunks.length,
        content,
        tokenCount: options.countTokens(content),
      });
      fresh = 0;
    };

    for (const line of toTokenLines(page.text, options)) {
      const headerCost = (current[0] ?? line).header?.tokens ?? 0;
      if (fresh > 0 && size(current) + line.tokens + headerCost > options.maxTokens) {
        flush();
        const overlap: Line[] = [];
        for (let i = current.length - 1; i >= 0; i--) {
          if (size(overlap) + current[i]!.tokens > options.overlapTokens) break;
          overlap.unshift(current[i]!);
        }
        current = size(overlap) + line.tokens + (line.header?.tokens ?? 0) > options.maxTokens ? [] : overlap;
      }
      current.push(line);
      fresh++;
    }
    flush();
  }
  return chunks;
}
