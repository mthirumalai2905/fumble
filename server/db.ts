import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.ts';

export interface Q { query<T = any>(sql: string, p?: any[]): Promise<T[]> }
/** `after` callbacks run only once the transaction has committed (used for live events). */
export type After = (fn: () => void) => void;
export interface DB extends Q { tx<T>(fn: (q: Q, after: After) => Promise<T>): Promise<T>; close(): Promise<void> }

let current: DB | undefined;
export const db: DB = {
  query: (s, p) => current!.query(s, p),
  tx: fn => current!.tx(fn),
  close: () => current!.close(),
};

export async function initDb(memory = false) {
  const schema = fs.readFileSync(path.join(import.meta.dirname, 'schema.sql'), 'utf8');
  if (config.databaseUrl && !memory) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 15 });
    await pool.query(schema);
    current = {
      query: async (s, p) => (await pool.query(s, p)).rows,
      async tx(fn) {
        const c = await pool.connect(); const hooks: (() => void)[] = [];
        try {
          await c.query('begin');
          const r = await fn({ query: async (s: string, p?: any[]) => (await c.query(s, p)).rows as any }, f => hooks.push(f));
          await c.query('commit'); hooks.forEach(h => h()); return r;
        } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
      },
      close: () => pool.end(),
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (!memory) fs.mkdirSync(config.dataDir, { recursive: true });
    const lite = memory ? new PGlite() : new PGlite(path.join(config.dataDir, 'pg'));
    await lite.exec(schema);
    current = {
      query: async (s, p) => (await lite.query(s, p)).rows as any,
      async tx(fn) {
        const hooks: (() => void)[] = [];
        const r = await lite.transaction(t => fn({ query: async (s: string, p?: any[]) => (await t.query(s, p)).rows as any }, f => hooks.push(f)));
        hooks.forEach(h => h()); return r as any;
      },
      close: () => lite.close(),
    };
  }
  return db;
}

export class Err extends Error { constructor(public code: string, public status = 400) { super(code); } }

const defaults = { hours_on: false, open_from: 20, open_to: 24, waitlist_on: false, guarantee_on: false, guarantee_rate: 75 };
export type Settings = typeof defaults;
export async function settings(q: Q = db): Promise<Settings> {
  const rows = await q.query('select key,value from settings');
  return { ...defaults, ...Object.fromEntries(rows.map(r => [r.key, r.value])) };
}
export const audit = (q: Q, actor: string | null, action: string, target?: string | null, detail?: string) =>
  q.query('insert into audit(actor,action,target,detail) values($1,$2,$3,$4)', [actor, action, target ?? null, detail ?? null]);

export const IST_DAY = `(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')`;
export const istHour = () => new Date(Date.now() + 5.5 * 3600e3).getUTCHours();
export const isOpen = (s: Settings) => !s.hours_on || (istHour() >= s.open_from && istHour() < s.open_to);
