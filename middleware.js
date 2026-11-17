import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const ADMIN_ROUTES = ['/api/products', '/api/banner', '/api/coupons', '/api/categories', '/api/testimonials/admin'];
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const PUBLIC_API_EXCEPTIONS = new Set([
  '/api/coupons/validate',
  '/api/orders/cancel',
  '/api/cart',
  '/api/cart/merge',
]);
const ADMIN_COOKIE_NAME = 'nidss_admin_session';

function base64UrlToBytes(value) {
  let normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  normalized += '='.repeat((4 - (normalized.length % 4)) % 4);
  return Uint8Array.from(atob(normalized), (c) => c.charCodeAt(0));
}

function base64UrlToString(value) {
  return new TextDecoder().decode(base64UrlToBytes(value));
}

async function verifyAdminJwt(token) {
  try {
    const secret = process.env.JWT_SECRET || '';
    if (!token || token.length > 4096 || secret.length < 32) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;

    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlToString(headerB64));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return false;

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlToBytes(sigB64),
      new TextEncoder().encode(`${headerB64}.${payloadB64}`)
    );
    if (!valid) return false;

    const payload = JSON.parse(base64UrlToString(payloadB64));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || now >= payload.exp) return false;
    if (payload.nbf && now < payload.nbf) return false;
    if (payload.role !== 'admin') return false;
    if (payload.iss !== 'nidsscrochet' || payload.aud !== 'nidsscrochet-admin') return false;
    return true;
  } catch {
    return false;
  }
}

export default clerkMiddleware(async (_auth, req) => {
  const { pathname } = req.nextUrl;
  const method = req.method;

  if (
    MUTATING_METHODS.has(method) &&
    !PUBLIC_API_EXCEPTIONS.has(pathname) &&
    ADMIN_ROUTES.some((prefix) => pathname.startsWith(prefix))
  ) {
    const authHeader = req.headers.get('authorization') || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value || '';
    const token = bearer || cookie;

    if (!(await verifyAdminJwt(token))) {
      return NextResponse.json(
        { success: false, message: 'Invalid or expired admin session.' },
        { status: 401 }
      );
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // .txt and .xml (robots.txt, llms.txt, sitemap.xml, the IndexNow key file)
    // skip Clerk too: they never need sign-in, and the hosting platform's
    // health check requests robots.txt from an internal hostname.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|txt|xml)).*)',
    '/(api|trpc)(.*)',
  ],
};
