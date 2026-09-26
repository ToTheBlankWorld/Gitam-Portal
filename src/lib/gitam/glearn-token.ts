/**
 * Mints a short-lived HMAC pass-token for the Supabase glearn-proxy function.
 *
 * Called only on the Next server after the InsForge cookie session is
 * verified. The browser never sees this secret or the token in isolation
 * without a valid session (routes call this only when getSession() succeeds).
 */
import crypto from 'crypto';

const TTL_SEC = 300; // 5 minutes

function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s: string): Buffer {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64');
}

/**
 * Token = base64url(payload) + "." + base64url(hmacSha256(payloadBytes, secret))
 * Payload: { sub, iat, exp } — exp is epoch seconds.
 */
export function mintGlearnPassToken(sub: string): string {
  const secret = process.env.GLEARN_PROXY_HMAC_SECRET;
  if (!secret) {
    throw new Error('GLEARN_PROXY_HMAC_SECRET is not configured');
  }

  const iat = Math.floor(Date.now() / 1000);
  const payload = { sub, iat, exp: iat + TTL_SEC };
  const payloadBytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const sig = crypto.createHmac('sha256', secret).update(payloadBytes).digest();

  return `${b64url(payloadBytes)}.${b64url(sig)}`;
}

/** Test helper: verify a token the same way the edge function does. */
export function verifyGlearnPassToken(token: string): { sub: string } | null {
  const secret = process.env.GLEARN_PROXY_HMAC_SECRET;
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  try {
    const payloadBytes = b64urlDecode(parts[0]);
    const expected = crypto.createHmac('sha256', secret).update(payloadBytes).digest();
    const actual = b64urlDecode(parts[1]);
    if (expected.length !== actual.length) return null;
    if (!crypto.timingSafeEqual(expected, actual)) return null;

    const payload = JSON.parse(payloadBytes.toString('utf8')) as { sub?: string; exp?: number };
    if (!payload.sub || typeof payload.exp !== 'number') return null;
    if (payload.exp * 1000 < Date.now()) return null;
    return { sub: payload.sub };
  } catch {
    return null;
  }
}
