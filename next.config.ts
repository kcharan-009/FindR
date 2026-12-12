import type { NextConfig } from 'next';

// Supabase hosts the sign-in service and the short-lived links to stored PDFs.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

// Scripts must come from this site. Next.js needs inline scripts for its own bootstrapping,
// so 'unsafe-inline' stays; eval and sockets are only allowed for the development server.
const contentSecurityPolicy = (dev: boolean) =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${supabase}${dev ? ' ws: wss:' : ''}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

// Headers for pages. The API sets its own through helmet.
export default (phase: string): NextConfig => {
  const dev = phase === 'phase-development-server';
  return {
    poweredByHeader: false,
    async headers() {
      return [
        {
          source: '/:path*',
          headers: [
            { key: 'Content-Security-Policy', value: contentSecurityPolicy(dev) },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'X-Frame-Options', value: 'DENY' },
            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
            { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
            { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
            ...(dev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
          ],
        },
        {
          // The signed-in app holds private data: keep it out of shared and browser caches.
          source: '/app',
          headers: [{ key: 'Cache-Control', value: 'no-store' }],
        },
      ];
    },
  };
};
