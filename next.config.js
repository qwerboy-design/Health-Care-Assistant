/** @type {import('next').NextConfig} */
const nextConfig = {
  // 避免 next dev 自動改寫專案手寫的 AGENTS.md
  agentRules: false,
  // 禁用 Vercel Analytics 在本地開發環境
  experimental: {
    webVitalsAttribution: ['CLS', 'LCP'],
    agentUpgrade: false,
  },
  // 在本地開發時關閉 Vercel Speed Insights
  ...(() => {
    if (process.env.NODE_ENV === 'development') {
      return {
        env: {
          NEXT_PUBLIC_VERCEL_ENV: 'development',
        },
      };
    }
    return {};
  })(),
  // Stored file URLs use the app domain; serve them through the authenticated file route.
  async rewrites() {
    return [
      { source: '/:customer([0-9a-f-]{36})/:file', destination: '/api/files/:customer/:file' },
      { source: '/logs/:path*', destination: '/api/files/logs/:path*' },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
}

module.exports = nextConfig
