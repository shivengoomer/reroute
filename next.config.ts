import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(),
  async headers() { return [{ source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" },{ key: "X-Frame-Options", value: "DENY" },{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }] }]; },
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
