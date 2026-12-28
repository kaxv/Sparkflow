import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['cloudflare:sockets'],
  webpack: (config, { isServer }) => {
    if (isServer) {
      const prev = config.externals;
      const cfExternal = { 'cloudflare:sockets': 'commonjs cloudflare:sockets' };
      config.externals = Array.isArray(prev)
        ? [...prev, cfExternal]
        : prev
          ? [prev, cfExternal]
          : [cfExternal];
    }
    return config;
  },
};

export default nextConfig;
