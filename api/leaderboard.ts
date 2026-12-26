import type { VercelRequest, VercelResponse } from '@vercel/node';
import { applyCors, getSessionFromRequest, handleApiError } from './_lib/auth.js';
import { getDb } from './_lib/db.js';

interface LeaderboardEntry {
  userId: string;
  username: string;
  timeMs: number;
  deaths: number;
  shards: number;
  updatedAt: Date;
}

const MAX_LEADERBOARD_ENTRIES = 100;

/**
 * Storage-friendly, edge-cached leaderboard API designed for MongoDB Atlas M0 (500 MB free):
 * - Stores only Top 100 times per level (~10 KB/level, ~130 KB total across all 13 levels!)
 * - Cached at Vercel Edge for 60s (stale-while-revalidate 300s) so 99% of reads hit zero DB load.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (applyCors(req, res)) return;
  try {
    const db = await getDb();
    const col = db.collection<LeaderboardEntry & { levelId: string }>('leaderboards');

    if (req.method === 'GET') {
      const levelId = String(req.query.levelId ?? '').trim();
      if (!levelId) {
        res.status(400).json({ error: 'levelId is required.' });
        return;
      }

      const entries = await col
        .find(
          { levelId },
          { projection: { _id: 0, userId: 0, levelId: 0 } }
        )
        .sort({ timeMs: 1, deaths: 1 })
        .limit(MAX_LEADERBOARD_ENTRIES)
        .toArray();

      res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
      res.status(200).json({ levelId, entries });
      return;
    }

    if (req.method === 'POST') {
      const session = getSessionFromRequest(req);
      if (!session) {
        res.status(401).json({ error: 'Sign in to submit leaderboard times.' });
        return;
      }

      const body = (req.body ?? {}) as {
        levelId?: string;
        timeMs?: number;
        deaths?: number;
        shards?: number;
      };
      const levelId = String(body.levelId ?? '').trim();
      const timeMs = Math.round(Number(body.timeMs));
      const deaths = Math.max(0, Math.round(Number(body.deaths ?? 0)));
      const shards = Math.max(0, Math.round(Number(body.shards ?? 0)));

      if (!levelId || !Number.isFinite(timeMs) || timeMs < 500 || timeMs > 3600000) {
        res.status(400).json({ error: 'Invalid leaderboard submission.' });
        return;
      }

      await col.createIndex({ levelId: 1, userId: 1 }, { unique: true }).catch(() => {});
      await col.createIndex({ levelId: 1, timeMs: 1 }).catch(() => {});

      const existing = await col.findOne({ levelId, userId: session.userId });
      if (!existing || timeMs < existing.timeMs) {
        await col.updateOne(
          { levelId, userId: session.userId },
          {
            $set: {
              levelId,
              userId: session.userId,
              username: session.username,
              timeMs,
              deaths,
              shards,
              updatedAt: new Date(),
            },
          },
          { upsert: true }
        );
      }

      // Trim beyond Top 100 to guarantee bounded storage inside Atlas 500 MB free tier
      const overflow = await col
        .find({ levelId })
        .sort({ timeMs: 1, deaths: 1 })
        .skip(MAX_LEADERBOARD_ENTRIES)
        .project({ _id: 1 })
        .toArray();
      if (overflow.length > 0) {
        await col.deleteMany({ _id: { $in: overflow.map((d) => d._id) } });
      }

      res.status(200).json({ ok: true });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    handleApiError(res, err);
  }
}
