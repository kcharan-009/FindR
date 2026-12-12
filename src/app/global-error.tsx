'use client';

import './globals.css';

/** Last resort when the page frame itself fails. Replaces the root layout, so it brings its own html and body. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: '#0a0e17', color: '#ece9e1', fontFamily: 'system-ui, sans-serif', margin: 0 }}>
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
          <div style={{ maxWidth: 480 }}>
            <h1 style={{ fontSize: 32, margin: 0 }}>FINDR is having a problem</h1>
            <p style={{ color: '#b8bcc6', lineHeight: 1.6 }}>
              The page could not load. Your documents are safe. Reload to try again.
            </p>
            {error.digest && <p style={{ color: '#8a8f9c', fontSize: 14 }}>Reference: {error.digest}</p>}
            <button
              type="button"
              onClick={reset}
              style={{ background: '#e8b64a', color: '#1a1304', border: 0, borderRadius: 8, padding: '10px 18px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}
            >
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
