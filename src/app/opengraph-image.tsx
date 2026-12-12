import { ImageResponse } from 'next/og';
import { siteName, tagline } from '@/lib/site';

export const alt = `${siteName}: ${tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The picture shown when a link to the site is shared. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#0a0e17', color: '#ece9e1', padding: 72 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ display: 'flex', width: 64, height: 64, borderRadius: 16, background: '#ece9e1', color: '#0a0e17', alignItems: 'center', justifyContent: 'center', fontSize: 44, fontWeight: 800 }}>F</div>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>{siteName}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 104, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>{tagline}</div>
          <div style={{ marginTop: 28, fontSize: 34, color: '#b8bcc6', maxWidth: 900 }}>Ask your PDFs anything. Every answer shows its quote and page.</div>
        </div>
        <div style={{ display: 'flex', height: 6, width: 220, background: '#e8b64a', borderRadius: 3 }} />
      </div>
    ),
    size,
  );
}
