import { MongoClient, type Collection, type Db, type ObjectId } from 'mongodb';

export interface UserDoc {
  _id?: ObjectId;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: Date;
  lastLoginAt: Date;
}

export interface SaveDoc {
  _id?: ObjectId;
  userId: string;
  records: Record<string, unknown>;
  unlockedTracks: string[];
  activeTrackId: string;
  activeStyleId: string;
  volume: number;
  customLevels: unknown[];
  ghosts: Record<string, unknown[]>;
  updatedAt: Date;
}

export class DbNotConfiguredError extends Error {
  constructor() {
    super('Cloud database (MONGODB_URI) is not configured yet.');
    this.name = 'DbNotConfiguredError';
  }
}

const g = globalThis as unknown as {
  __solsticeMongoPromise?: Promise<MongoClient>;
  __solsticeIndexesReady?: boolean;
};

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.trim()) {
    throw new DbNotConfiguredError();
  }

  if (!g.__solsticeMongoPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    });
    g.__solsticeMongoPromise = client.connect().catch((err) => {
      g.__solsticeMongoPromise = undefined;
      throw err;
    });
  }

  const client = await g.__solsticeMongoPromise;
  const dbName = process.env.MONGODB_DB?.trim() || 'solstice';
  const db = client.db(dbName);

  if (!g.__solsticeIndexesReady) {
    g.__solsticeIndexesReady = true;
    await Promise.all([
      db.collection('users').createIndex({ usernameLower: 1 }, { unique: true }),
      db.collection('users').createIndex({ emailLower: 1 }, { unique: true }),
      db.collection('saves').createIndex({ userId: 1 }, { unique: true }),
    ]).catch(() => {
      g.__solsticeIndexesReady = false;
    });
  }

  return db;
}

export async function getCollections(): Promise<{
  users: Collection<UserDoc>;
  saves: Collection<SaveDoc>;
}> {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>('users'),
    saves: db.collection<SaveDoc>('saves'),
  };
}
