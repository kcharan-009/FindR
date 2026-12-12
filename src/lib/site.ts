/** Public address of the site, used for links in search results and shared previews. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
export const siteName = 'FINDR';
export const tagline = 'Find what matters.';
export const siteDescription =
  'Ask questions about your PDFs in plain language. Every answer shows the exact quote and page it came from, and FINDR says so when the answer is not in your documents.';

export const author = { name: 'Charan Kolaparthi', resumeFile: 'Charan-Kolaparthi-Resume.pdf' } as const;
