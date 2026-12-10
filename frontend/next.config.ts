import type { NextConfig } from 'next';

// Uygulama tamamen istemci tarafinda calisir (Cognito + API Gateway'e dogrudan baglanir),
// bu yuzden statik HTML olarak disa aktarilir ve S3 + CloudFront'ta yayinlanir (`out/` klasoru).
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true, // /ilan/ -> ilan/index.html (S3'te dizin gibi sunulur)
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
