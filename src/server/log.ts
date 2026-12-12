/**
 * Logs an error without anything that could carry user data. Database and parser errors can
 * include row values or file fragments in extra fields, so only the kind and message are kept.
 */
export function logError(context: string, error: unknown): void {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    console.error(`${context}: ${error.name}${typeof code === 'string' ? ` [${code}]` : ''}: ${error.message.slice(0, 300)}`);
  } else console.error(`${context}: unknown error`);
}
