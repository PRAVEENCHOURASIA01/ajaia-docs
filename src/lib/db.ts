import { SCHEMA_SQL, SEED_USERS } from "./schema";

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
}

async function createPgDb(connectionString: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({
    connectionString,
    max: 3,
    ssl: connectionString.includes("localhost") ? undefined : { rejectUnauthorized: false },
  });
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await pool.query(sql, params);
      return res.rows as T[];
    },
    async exec(sql: string) {
      await pool.query(sql);
    },
  };
}

export async function createPgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dataDir) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(dataDir, { recursive: true });
  }
  const pg = dataDir ? new PGlite(dataDir) : new PGlite();
  await pg.waitReady;
  return {
    async query<T>(sql: string, params: unknown[] = []) {
      const res = await pg.query<T>(sql, params);
      return res.rows;
    },
    async exec(sql: string) {
      await pg.exec(sql);
    },
  };
}

export async function migrateAndSeed(db: Db): Promise<void> {
  await db.exec(SCHEMA_SQL);
  for (const u of SEED_USERS) {
    await db.query(
      `INSERT INTO users (id, email, name, color) VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name, color = EXCLUDED.color`,
      [u.id, u.email, u.name, u.color],
    );
  }
}

const globalForDb = globalThis as unknown as { __ajaiaDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!globalForDb.__ajaiaDb) {
    globalForDb.__ajaiaDb = (async () => {
      const url = process.env.DATABASE_URL;
      const db = url ? await createPgDb(url) : await createPgliteDb(process.env.PGLITE_DIR ?? "./.data/pglite");
      await migrateAndSeed(db);
      return db;
    })().catch((err) => {
      globalForDb.__ajaiaDb = undefined;
      throw err;
    });
  }
  return globalForDb.__ajaiaDb;
}
