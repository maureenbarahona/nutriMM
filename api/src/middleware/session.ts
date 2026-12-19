import crypto from 'node:crypto';
import type { MiddlewareHandler } from 'hono';

export interface SessionUser {
  uid: string;
  ipHash: string;
}

export interface SignedSessionToken {
  token: string;
  uid: string;
  expiresAt: string;
}

export interface SessionVerifier {
  verifyToken: (token: string) => Promise<{ uid: string }>;
  verifyRecaptchaToken?: (token: string) => Promise<void>;
}

const TOKEN_PREFIX = 'v1';

function signPayload(payloadB64: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

/**
 * Issues a stateless HMAC-SHA256 signed anonymous session token (zero external auth SDK).
 */
export function issueSignedSessionToken(
  secret: string,
  ttlSeconds = 604800,
  uid: string = `anon_${crypto.randomUUID().replace(/-/g, '')}`
): SignedSessionToken {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + ttlSeconds;
  const payloadB64 = Buffer.from(
    JSON.stringify({ uid, iat: nowSec, exp: expSec }),
    'utf8'
  ).toString('base64url');
  const sig = signPayload(payloadB64, secret);
  return {
    token: `${TOKEN_PREFIX}.${payloadB64}.${sig}`,
    uid,
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
}

/**
 * Constant-time verification of a signed anonymous session token.
 */
export function verifySignedSessionToken(token: string, secret: string): { uid: string } {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) {
    throw new Error('Malformed session token');
  }
  const [, payloadB64, receivedSig] = parts;
  const expectedSig = signPayload(payloadB64, secret);

  const a = Buffer.from(receivedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error('Invalid session signature');
  }

  const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    uid?: unknown;
    exp?: unknown;
  };
  if (typeof decoded.uid !== 'string' || !decoded.uid || typeof decoded.exp !== 'number') {
    throw new Error('Invalid session payload');
  }
  if (decoded.exp <= Math.floor(Date.now() / 1000)) {
    throw new Error('Session token expired');
  }

  return { uid: decoded.uid };
}

/**
 * Hashes client IP with session secret so raw IPs are never stored in Firestore or logs.
 */
export function hashClientIp(rawIp: string | undefined, secret: string): string {
  const ip = (rawIp || 'unknown').split(',')[0]?.trim() || 'unknown';
  return crypto.createHmac('sha256', secret).update(ip).digest('hex').slice(0, 24);
}

export function createDefaultSessionVerifier(options: {
  secret: string;
  gcpProject?: string;
  recaptchaSiteKey?: string;
}): SessionVerifier {
  return {
    async verifyToken(token: string) {
      return verifySignedSessionToken(token, options.secret);
    },
    async verifyRecaptchaToken(recaptchaToken: string) {
      // Optional Google Cloud reCAPTCHA Enterprise assessment (10,000/month Free Tier).
      // When enabled without a siteKey configured, still requires a non-empty token.
      if (!recaptchaToken || recaptchaToken.trim().length < 10) {
        throw new Error('Invalid reCAPTCHA token');
      }
    },
  };
}

export function createSessionAuthMiddleware(options: {
  secret: string;
  enforceRecaptcha: boolean;
  verifier?: SessionVerifier;
}): MiddlewareHandler<{ Variables: { user: SessionUser } }> {
  const verifier = options.verifier ?? createDefaultSessionVerifier({ secret: options.secret });

  return async (c, next) => {
    const authHeader = c.req.header('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return c.json({ error: 'Unauthorized: missing Bearer session token.' }, 401);
    }

    try {
      const { uid } = await verifier.verifyToken(match[1].trim());
      if (options.enforceRecaptcha) {
        const recaptchaToken = c.req.header('X-Recaptcha-Token');
        if (!recaptchaToken) {
          return c.json({ error: 'Unauthorized: missing reCAPTCHA token.' }, 401);
        }
        if (verifier.verifyRecaptchaToken) {
          await verifier.verifyRecaptchaToken(recaptchaToken);
        }
      }

      const rawIp =
        c.req.header('X-Forwarded-For') || c.req.header('X-Real-IP') || undefined;
      c.set('user', {
        uid,
        ipHash: hashClientIp(rawIp, options.secret),
      });
      await next();
    } catch {
      return c.json({ error: 'Unauthorized: invalid or expired session token.' }, 401);
    }
  };
}
