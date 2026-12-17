import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import type { UserAccount, UserRole } from '../src/types';

export const SUPER_ADMIN_EMAIL = 'mdtausifraza1459@gmail.com';

export interface StoredUser extends UserAccount {
  uid: string;
  mustChangePassword: boolean;
}

function loadFirebaseProjectId(): string {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const parsed = JSON.parse(raw) as { projectId?: string };
  if (!parsed.projectId) {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const adminApp = getApps().length ? getApp() : initializeApp({ projectId: loadFirebaseProjectId() });
const adminAuth = getAdminAuth(adminApp);

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  return adminAuth.verifyIdToken(idToken);
}

export function sanitizeUser(user: StoredUser): UserAccount {
  return {
    id: user.id,
    uid: user.uid,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    mustChangePassword: Boolean(user.mustChangePassword),
    linkedMemberId: user.linkedMemberId,
    linkedTrainerId: user.linkedTrainerId,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  firebaseToken?: DecodedIdToken;
}

export function createAuthMiddleware(
  resolveUser: (decoded: DecodedIdToken) => Promise<StoredUser>
) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    let decoded: DecodedIdToken;
    try {
      decoded = await verifyFirebaseIdToken(token);
    } catch {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    if (!decoded.email || decoded.email_verified !== true) {
      res.status(403).json({
        error: 'Verified email required. Please verify your email address before accessing the portal.',
      });
      return;
    }

    try {
      const user = await resolveUser(decoded);
      if (!user.isActive) {
        res.status(403).json({ error: 'Your account has been suspended or deactivated by the Super Admin.' });
        return;
      }
      req.authUser = user;
      req.firebaseToken = decoded;
      next();
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to resolve user session.' });
    }
  };
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.authUser.mustChangePassword) {
      res.status(403).json({ error: 'Initial password change required before accessing administrative operations.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    next();
  };
}
