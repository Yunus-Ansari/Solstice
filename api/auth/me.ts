import type { VercelRequest, VercelResponse } from '@vercel/node';
import { applyCors, getSessionFromRequest, handleApiError } from '../_lib/auth.js';
import { getCollections } from '../_lib/db.js';
import { ObjectId } from 'mongodb';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      res.status(200).json({ user: null, save: null });
      return;
    }

    const { users, saves } = await getCollections();
    const user = await users.findOne(
      { _id: new ObjectId(session.userId) },
      { projection: { passwordHash: 0, passwordSalt: 0 } }
    );
    if (!user) {
      res.status(200).json({ user: null, save: null });
      return;
    }

    const save = await saves.findOne({ userId: session.userId }, { projection: { _id: 0 } });
    res.status(200).json({
      user: { id: session.userId, username: user.username, email: user.email },
      save: save ?? null,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
