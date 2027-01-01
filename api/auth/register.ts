import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCors,
  createSessionToken,
  handleApiError,
  hashPassword,
  setSessionCookie,
} from '../_lib/auth.js';
import { getCollections, worldField } from '../_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const body = (req.body ?? {}) as {
      username?: string;
      email?: string;
      password?: string;
      initialSave?: {
        records?: Record<string, unknown>;
        unlockedTracks?: string[];
        activeTrackId?: string;
        activeStyleId?: string;
        volume?: number;
        customLevels?: unknown[];
        ghosts?: Record<string, unknown[]>;
        world?: unknown;
      };
    };

    const username = String(body.username ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (username.length < 3 || username.length > 20 || !/^[a-zA-Z0-9_-]+$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3–20 letters, numbers, _ or -.' });
      return;
    }
    if (!email.includes('@') || email.length < 5 || email.length > 120) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const { users, saves } = await getCollections();
    const existing = await users.findOne({
      $or: [{ usernameLower: username.toLowerCase() }, { emailLower: email }],
    });
    if (existing) {
      const msg =
        existing.emailLower === email
          ? 'An account with this email already exists.'
          : 'This username is already taken.';
      res.status(409).json({ error: msg });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const now = new Date();
    const insertRes = await users.insertOne({
      username,
      usernameLower: username.toLowerCase(),
      email,
      emailLower: email,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      lastLoginAt: now,
    });
    const userId = insertRes.insertedId.toString();

    const init = body.initialSave ?? {};
    const saveDoc = {
      userId,
      records: init.records && typeof init.records === 'object' ? init.records : {},
      unlockedTracks: Array.isArray(init.unlockedTracks)
        ? Array.from(new Set(['dawn-sanctum', ...init.unlockedTracks]))
        : ['dawn-sanctum'],
      activeTrackId: typeof init.activeTrackId === 'string' ? init.activeTrackId : 'dawn-sanctum',
      activeStyleId: typeof init.activeStyleId === 'string' ? init.activeStyleId : 'classic',
      volume: typeof init.volume === 'number' ? Math.max(0, Math.min(1, init.volume)) : 0.85,
      customLevels: Array.isArray(init.customLevels) ? init.customLevels.slice(0, 30) : [],
      ghosts: init.ghosts && typeof init.ghosts === 'object' ? init.ghosts : {},
      ...worldField(init.world),
      updatedAt: now,
    };

    await saves.insertOne(saveDoc);
    const token = createSessionToken(userId, username);
    setSessionCookie(res, token);
    res.status(201).json({
      user: { id: userId, username, email },
      save: saveDoc,
      token,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
