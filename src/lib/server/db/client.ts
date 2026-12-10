import "server-only";
import fs from "node:fs";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Acceso a datos.
 * - Con DATABASE_URL: PostgreSQL real (Supabase u otro) vía `pg`.
 * - Sin DATABASE_URL: PGlite (Postgres compilado a WASM) persistido en disco,
 *   para que la demo funcione sin servicios externos.
 * Ambos ejecutan el mismo SQL y las mismas migraciones (./db/migrations).
 */
export type Row = Record<string, unknown>;
export interface Queryable {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
}
export interface Database extends Queryable {
  kind: "pglite" | "postgres";
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
}

const globalForDb = globalThis as unknown as { __poloDb?: Promise<Database> };

export function getDb(): Promise<Database> {
  if (!globalForDb.__poloDb) {
    globalForDb.__poloDb = init().catch((err) => {
      globalForDb.__poloDb = undefined;
      throw err;
    });
  }
  return globalForDb.__poloDb;
}

/** Atajo para consultas simples */
export async function q<T = Row>(sql: string, params?: unknown[]): Promise<T[]> {
  return (await getDb()).query<T>(sql, params);
}
export async function q1<T = Row>(sql: string, params?: unknown[]): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}
export async function tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T> {
  return (await getDb()).tx(fn);
}

async function init(): Promise<Database> {
  const url = databaseUrl();
  let database: Database;
  if (url) {
    const { Pool } = await import("pg");
    const ca = process.env.DATABASE_SSL_CA;
    const local = /localhost|127\.0\.0\.1/.test(url);
    // La política TLS la define la opción `ssl` de abajo: se quitan los parámetros
    // sslmode/ssl de la URL para que no la reemplacen con otra semántica.
    const cs = new URL(url);
    for (const k of ["sslmode", "ssl", "sslrootcert", "uselibpqcompat"]) cs.searchParams.delete(k);
    const pool = new Pool({
      connectionString: cs.toString(),
      max: Number(process.env.DATABASE_POOL_MAX) || 5,
      ssl: local ? undefined : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
    });
    database = {
      kind: "postgres",
      async query(sql, params) {
        const r = await pool.query(sql, params as unknown[]);
        return r.rows;
      },
      async exec(sql) {
        await pool.query(sql);
      },
      async tx(fn) {
        const client = await pool.connect();
        try {
          await client.query("begin");
          const res = await fn({
            query: async (s, p) => (await client.query(s, p as unknown[])).rows,
            exec: async (s) => void (await client.query(s)),
          });
          await client.query("commit");
          return res;
        } catch (e) {
          await client.query("rollback");
          throw e;
        } finally {
          client.release();
        }
      },
    };
  } else {
    if (process.env.VERCEL) {
      // En Vercel el disco es de solo lectura y no se comparte entre instancias.
      throw new Error("Falta la base de datos: en Vercel, conectá una base Postgres (Storage → Neon) para que se definan DATABASE_URL o POSTGRES_URL.");
    }
    const { PGlite } = await import("@electric-sql/pglite");
    // PGLITE_DIR=memory:// crea una base efímera en memoria (tests)
    const dir = process.env.PGLITE_DIR === "memory://"
      ? "memory://"
      : process.env.PGLITE_DIR
        ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.PGLITE_DIR)
        : path.join(process.cwd(), ".data", "pgdata");
    if (dir !== "memory://") fs.mkdirSync(dir, { recursive: true });
    const pg = await PGlite.create(dir);
    // PGlite tiene una sola conexión: una consulta "global" lanzada desde dentro
    // de una transacción quedaría esperando a que esa misma transacción termine.
    // Con AsyncLocalStorage, esas consultas usan la transacción en curso.
    const current = new AsyncLocalStorage<Queryable>();
    database = {
      kind: "pglite",
      async query(sql, params) {
        const t = current.getStore();
        if (t) return t.query(sql, params) as never;
        return (await pg.query(sql, params as unknown[])).rows as never[];
      },
      async exec(sql) {
        const t = current.getStore();
        if (t) return t.exec(sql);
        await pg.exec(sql);
      },
      async tx(fn) {
        const outer = current.getStore();
        if (outer) return fn(outer);
        return pg.transaction(async (t) => {
          const handle: Queryable = {
            query: async (s, p) => (await t.query(s, p as unknown[])).rows as never[],
            exec: async (s) => void (await t.exec(s)),
          };
          return current.run(handle, () => fn(handle));
        });
      },
    };
  }
  const { migrate } = await import("./migrate");
  const { seedIfEmpty } = await import("./seed");
  if (database.kind === "postgres") {
    // Varias instancias (funciones de Vercel, workers del build) pueden arrancar a la
    // vez contra una base vacía. Un candado de transacción las pone en fila: la primera
    // migra y siembra; las demás esperan y encuentran todo hecho. Funciona también
    // detrás de un pooler en modo transacción (Neon), porque todo ocurre en una sola.
    await database.tx(async (t) => {
      await t.query("select pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
      const inTx: Database = { kind: "postgres", query: t.query, exec: t.exec, tx: (fn) => fn(t) };
      await migrate(inTx);
      await seedIfEmpty(inTx);
    });
  } else {
    await migrate(database);
    await seedIfEmpty(database);
  }
  return database;
}

const MIGRATION_LOCK = 724_150_301;

/**
 * URL de Postgres: DATABASE_URL (Neon, Supabase, propio) o POSTGRES_URL. Las
 * integraciones de Vercel pueden agregar un prefijo (p. ej. STORAGE_DATABASE_URL),
 * así que también se aceptan esas variantes. Sin ninguna: PGlite local.
 */
export function databaseUrl(env: Record<string, string | undefined> = process.env): string | undefined {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (env.POSTGRES_URL) return env.POSTGRES_URL;
  const keys = Object.keys(env).sort();
  const key = keys.find((k) => k.endsWith("_DATABASE_URL") && env[k]) ?? keys.find((k) => k.endsWith("_POSTGRES_URL") && env[k]);
  return key ? env[key] : undefined;
}
