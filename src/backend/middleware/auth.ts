import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';

const certificateUrl =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certificates: Record<string, string> = {};
let certificatesExpireAt = 0;
let pendingCertificates: Promise<Record<string, string>> | undefined;

async function getCertificates() {
  if (Date.now() < certificatesExpireAt) return certificates;

  pendingCertificates ??= (async () => {
    const response = await fetch(certificateUrl, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Firebase certificates unavailable');
    const maxAge = response.headers.get('cache-control')?.match(/\bmax-age=(\d+)/)?.[1];
    certificates = await response.json();
    certificatesExpireAt = Date.now() + Number(maxAge ?? 0) * 1000;
    return certificates;
  })().finally(() => { pendingCertificates = undefined; });

  return pendingCertificates;
}

export interface AuthRequest extends Request {
  user: { id: string };
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  const header = token && jwt.decode(token, { complete: true })?.header;
  if (!header || header.alg !== 'RS256' || !header.kid) {
    res.status(401).json({ error: 'A valid Firebase ID token is required' });
    return;
  }

  const projectId = process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    res.status(503).json({ error: 'Firebase authentication is unavailable' });
    return;
  }

  let publicKey: string | undefined;
  try {
    const keys = await getCertificates();
    if (Object.hasOwn(keys, header.kid)) publicKey = keys[header.kid];
  } catch {
    res.status(503).json({ error: 'Firebase authentication is temporarily unavailable' });
    return;
  }

  try {
    if (!publicKey) throw new Error('Unknown signing key');
    const claims = jwt.verify(token, publicKey, {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
    });

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof claims === 'string' || claims.aud !== projectId ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 || typeof claims.exp !== 'number' ||
      typeof claims.iat !== 'number' || claims.iat > now ||
      typeof claims.auth_time !== 'number' || claims.auth_time > now
    ) {
      throw new Error('Invalid Firebase claims');
    }

    (req as AuthRequest).user = { id: claims.sub };
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
    return;
  }
  next();
};
