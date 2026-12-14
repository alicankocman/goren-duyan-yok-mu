import type { NextConfig } from 'next';

// Amplify Gen3 (@aws-amplifygen3/adapter-nextjs / OpenNext) standalone ciktisi bekler.
// S3 statik senaryosu icin `output: 'export'` kullanin (scripts/deploy-frontend.sh).
const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  trailingSlash: true, // /ilan/ -> ilan/index.html (S3'te dizin gibi sunulur)
  images: { unoptimized: true },
  reactStrictMode: true,
  async rewrites() {
    // Local dev: tarayici ayni origin uzerinden API'ye gider (CORS gerekmez).
    if (process.env.NODE_ENV !== 'development' || !apiBase) return [];
    return [
      { source: '/aws-api/:path*/', destination: `${apiBase}/:path*` },
      { source: '/aws-api/:path*', destination: `${apiBase}/:path*` },
    ];
  },
};

export default nextConfig;
