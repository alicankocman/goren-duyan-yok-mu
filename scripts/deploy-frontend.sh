#!/usr/bin/env bash
# Frontend'i derleyip S3'e yukler ve CloudFront onbellegini temizler.
# Kullanim: ./scripts/deploy-frontend.sh [stack-adi] [bolge]
set -euo pipefail

STACK="${1:-goren-duyan-yok-mu-prod}"
REGION="${2:-eu-central-1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

out() {
  aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}

API_URL="$(out ApiUrl)"
CLIENT_ID="$(out UserPoolClientId)"
BUCKET="$(out WebBucketName)"
DIST_ID="$(out WebDistributionId)"
WEB_URL="$(out WebUrl)"

echo "→ .env yaziliyor"
cat > "$ROOT/frontend/.env.production" <<EOF
NEXT_PUBLIC_API_URL=$API_URL
NEXT_PUBLIC_AWS_REGION=$REGION
NEXT_PUBLIC_COGNITO_CLIENT_ID=$CLIENT_ID
EOF

echo "→ Derleniyor"
cd "$ROOT/frontend"
if [ -f package-lock.json ]; then npm ci; else npm install; fi
npm run build

echo "→ S3'e yukleniyor: $BUCKET"
# _next/static altindaki dosyalar icerik hash'li oldugu icin uzun sure onbellekte kalabilir;
# HTML ve diger dosyalar her zaman taze olmali
aws s3 sync out/ "s3://$BUCKET/" --delete --region "$REGION" \
  --exclude "_next/static/*" --cache-control "no-cache"
aws s3 sync out/_next/static/ "s3://$BUCKET/_next/static/" --region "$REGION" \
  --cache-control "public, max-age=31536000, immutable"

echo "→ CloudFront onbellegi temizleniyor"
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" >/dev/null

echo "✓ Yayinda: $WEB_URL"
