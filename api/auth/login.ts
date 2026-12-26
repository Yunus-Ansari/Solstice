import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCors,
  createSessionToken,
  handleApiError,
  setSessionCookie,
  verifyPassword,
} from '../_lib/auth.js';
import { getCollections } from '../_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = (req.body ?? {}) as { identifier?: string; password?: string };
    const identifier = String(body.identifier ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Enter your username/email and password.' });
      return;
    }

    const { users, saves } = await getCollections();
    const user = await users.findOne({
      $or: [{ emailLower: identifier }, { usernameLower: identifier }],
    });

    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const userId = user._id!.toString();
    await users.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
    const save = await saves.findOne({ userId }, { projection: { _id: 0 } });

    const token = createSessionToken(userId, user.username);
    setSessionCookie(res, token);
    res.status(200).json({
      user: { id: userId, username: user.username, email: user.email },
      save: save ?? null,
      token,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
