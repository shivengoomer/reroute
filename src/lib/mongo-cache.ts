import { database, storageConfigured } from "./database";

export interface CachedEntry<T> {
  payload: T;
  cachedAt: string;
  minutesAgo: number;
}

export async function readMongoCache<T>(
  key: string,
): Promise<CachedEntry<T> | null> {
  if (!storageConfigured()) return null;
  try {
    const { externalCache } = await database();
    const doc = await externalCache.findOne({ _id: key });
    if (!doc || doc.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    const minutesAgo = Math.max(
      0,
      Math.round((Date.now() - Date.parse(doc.cachedAt)) / 60000),
    );
    return {
      payload: doc.payload as T,
      cachedAt: doc.cachedAt,
      minutesAgo,
    };
  } catch {
    return null;
  }
}

export async function writeMongoCache<T>(
  key: string,
  payload: T,
  ttlMs: number,
): Promise<void> {
  if (!storageConfigured()) return;
  try {
    const { externalCache } = await database();
    const now = new Date();
    await externalCache.updateOne(
      { _id: key },
      {
        $set: {
          payload,
          cachedAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + ttlMs),
        },
      },
      { upsert: true },
    );
  } catch {
    /* Cache write failure must never break live requests. */
  }
}
