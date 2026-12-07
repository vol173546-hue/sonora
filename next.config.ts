import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Ces paquets ne doivent pas être bundlés par Next (modules natifs / ESM).
  serverExternalPackages: ['better-sqlite3', 'music-metadata'],
};

export default nextConfig;
