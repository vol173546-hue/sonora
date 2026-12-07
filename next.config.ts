import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Ces paquets ne doivent pas être bundlés par Next (modules natifs / ESM).
  serverExternalPackages: ['better-sqlite3', 'music-metadata'],
  // Évite que Next infère une racine de workspace erronée (lockfiles multiples).
  outputFileTracingRoot: __dirname,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // La page ne doit pas pouvoir être encadrée par un autre site (clickjacking).
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
