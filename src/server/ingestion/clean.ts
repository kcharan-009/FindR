/** Removes characters that databases reject or that hurt search, and tidies whitespace. */
export function cleanText(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/­/g, '')
    .replace(/([a-z])-\n([a-z])/g, '$1$2')
    .replace(/[ \t ]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}
