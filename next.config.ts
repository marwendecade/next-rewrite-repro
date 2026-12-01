import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Pretty, localized URLs served by an internal route (like a multi-step configurator).
  async rewrites() {
    return [{ source: '/pretty/:step', destination: '/real/:step' }];
  },
};

export default nextConfig;
