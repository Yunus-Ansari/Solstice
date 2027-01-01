import type { VercelRequest, VercelResponse } from '@vercel/node';
import { applyCors, getSessionFromRequest, handleApiError } from './_lib/auth.js';
import { getCollections, worldField } from './_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (applyCors(req, res)) return;
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in to sync your progress to the cloud.' });
      return;
    }

    const { saves } = await getCollections();

    if (req.method === 'GET') {
      const save = await saves.findOne({ userId: session.userId }, { projection: { _id: 0 } });
      res.status(200).json({ save: save ?? null });
      return;
    }

    if (req.method === 'PUT') {
      const body = (req.body ?? {}) as {
        version?: number;
        records?: Record<string, unknown>;
        unlockedTracks?: string[];
        activeTrackId?: string;
        activeStyleId?: string;
        volume?: number;
        customLevels?: unknown[];
        ghosts?: Record<string, unknown[]>;
        world?: unknown;
      };

      // Apps made before Explore joined the save don't send it: keep what is stored
      const world = worldField(body.world);

      const updated = {
        userId: session.userId,
        version: typeof body.version === 'number' ? body.version : 2,
        records: body.records && typeof body.records === 'object' ? body.records : {},
        unlockedTracks: Array.isArray(body.unlockedTracks)
          ? Array.from(new Set(['dawn-sanctum', ...body.unlockedTracks.map(String)]))
          : ['dawn-sanctum'],
        activeTrackId:
          typeof body.activeTrackId === 'string' ? body.activeTrackId : 'dawn-sanctum',
        activeStyleId:
          typeof body.activeStyleId === 'string' ? body.activeStyleId : 'classic',
        volume: typeof body.volume === 'number' ? Math.max(0, Math.min(1, body.volume)) : 0.85,
        customLevels: Array.isArray(body.customLevels) ? body.customLevels.slice(0, 30) : [],
        ghosts: body.ghosts && typeof body.ghosts === 'object' ? body.ghosts : {},
        ...world,
        updatedAt: new Date(),
      };

      await saves.updateOne(
        { userId: session.userId },
        { $set: updated },
        { upsert: true }
      );
      res.status(200).json({ ok: true, updatedAt: updated.updatedAt });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    handleApiError(res, err);
  }
}
