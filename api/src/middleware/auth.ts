import type { MiddlewareHandler } from 'hono';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getAdminAppCheck, getAdminAuth } from '../firebase.js';

export type AuthUser = {
  uid: string;
  claims: Record<string, unknown>;
};

export interface AuthVerifier {
  verifyIdToken: (token: string) => Promise<AuthUser>;
  verifyAppCheckToken: (token: string) => Promise<void>;
}

export const defaultAuthVerifier: AuthVerifier = {
  async verifyIdToken(token: string): Promise<AuthUser> {
    const decoded: DecodedIdToken = await getAdminAuth().verifyIdToken(token);
    return { uid: decoded.uid, claims: decoded };
  },
  async verifyAppCheckToken(token: string): Promise<void> {
    await getAdminAppCheck().verifyToken(token);
  },
};

export function createAuthMiddleware(options: {
  enforceAppCheck: boolean;
  verifier?: AuthVerifier;
}): MiddlewareHandler<{ Variables: { user: AuthUser } }> {
  const verifier = options.verifier ?? defaultAuthVerifier;

  return async (c, next) => {
    if (options.enforceAppCheck) {
      const appCheckToken = c.req.header('X-Firebase-AppCheck');
      if (!appCheckToken) {
        return c.json({ error: 'Unauthorized: Missing App Check token.' }, 401);
      }
      try {
        await verifier.verifyAppCheckToken(appCheckToken);
      } catch {
        return c.json({ error: 'Unauthorized: Invalid App Check token.' }, 401);
      }
    }

    const authHeader = c.req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return c.json({ error: 'Unauthorized: Missing Bearer token.' }, 401);
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      return c.json({ error: 'Unauthorized: Empty Bearer token.' }, 401);
    }

    try {
      const user = await verifier.verifyIdToken(idToken);
      c.set('user', user);
      await next();
    } catch {
      return c.json({ error: 'Unauthorized: Invalid or expired ID token.' }, 401);
    }
  };
}
