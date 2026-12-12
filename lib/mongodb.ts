import { MongoClient, type Db } from "mongodb";

declare global {
  // Re-use the client across hot reloads in dev and across invocations on serverless.
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var _mongoIndexesReady: Promise<void> | undefined;
}

function clientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env.local");
  if (!global._mongoClientPromise) {
    global._mongoClientPromise = new MongoClient(uri, {
      maxPoolSize: 10,
      appName: "reeltrack",
    }).connect();
  }
  return global._mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await clientPromise();
  const db = client.db(process.env.MONGODB_DB || "reeltrack");
  if (!global._mongoIndexesReady) {
    global._mongoIndexesReady = (async () => {
      const wl = db.collection("watchlist");
      await wl.createIndex({ userId: 1, kind: 1, mediaId: 1 }, { unique: true });
      await wl.createIndex({ userId: 1, status: 1, updatedAt: -1 });
    })().catch((e) => {
      global._mongoIndexesReady = undefined;
      throw e;
    });
  }
  await global._mongoIndexesReady;
  return db;
}
