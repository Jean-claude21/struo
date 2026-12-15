import { createMiddleware, createStart } from '@tanstack/react-start';

/**
 * Security headers on every response (spec 103). A header a route already sets (files keep their
 * own strict CSP) is left as it is. The page itself may embed its own files (PDF preview) and uses
 * the camera, the microphone and the position in the field app, so those stay allowed for 'self'.
 */
const HEADERS: Record<string, string> = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'SAMEORIGIN',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), interest-cohort=()',
  'cross-origin-opener-policy': 'same-origin-allow-popups',
  'content-security-policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests",
};

const securityHeaders = createMiddleware().server(async ({ next }) => {
  const result = await next();
  const missing = Object.entries(HEADERS).filter(([name]) => !result.response.headers.has(name));
  if (!missing.length) return result;
  try {
    for (const [name, value] of missing) result.response.headers.set(name, value);
    return result;
  } catch {
    // `Response.redirect()` and some fetch responses have immutable headers: copy the response.
    const copy = new Response(result.response.body, { status: result.response.status, statusText: result.response.statusText, headers: new Headers(result.response.headers) });
    for (const [name, value] of missing) copy.headers.set(name, value);
    return { ...result, response: copy };
  }
});

export const startInstance = createStart(() => ({ requestMiddleware: [securityHeaders] }));
