import { NextRequest, NextResponse } from "next/server";

function politicaContenido(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://tile.openstreetmap.org https://*.tile.opentopomap.org https://tile.opentopomap.org",
    "font-src 'self'",
    "connect-src 'self' https://nominatim.openstreetmap.org",
    "frame-src 'self' https://tradingview.com https://*.tradingview.com https://yahoo.com https://*.yahoo.com https://google.com https://*.google.com https://binance.com https://*.binance.com https://coinbase.com https://*.coinbase.com https://stooq.com https://*.stooq.com",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = politicaContenido(nonce);
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest).*)",
  ],
};
