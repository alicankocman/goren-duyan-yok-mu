import type { NextConfig } from 'next';

// Amplify Gen3 (@aws-amplifygen3/adapter-nextjs / OpenNext) standalone ciktisi bekler.
// S3 statik senaryosu icin `output: 'export'` kullanin (scripts/deploy-frontend.sh).
const nextConfig: NextConfig = {
  output: 'standalone',
  trailingSlash: true, // /ilan/ -> ilan/index.html (S3'te dizin gibi sunulur)
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
