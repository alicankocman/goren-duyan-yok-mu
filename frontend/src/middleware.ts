import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

/** Dev: /aws-api -> API Gateway; trailingSlash yonlendirmesinden once slash'siz rewrite. */
export function middleware(request: NextRequest) {
  if (process.env.NODE_ENV !== 'development' || !apiBase) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (!pathname.startsWith('/aws-api')) return NextResponse.next();

  const sub = pathname.slice('/aws-api'.length).replace(/^\/+/, '').replace(/\/+$/, '');
  const target = sub ? `${apiBase}/${sub}${search}` : `${apiBase}${search}`;
  return NextResponse.rewrite(new URL(target));
}

export const config = {
  matcher: '/aws-api/:path*',
};