/**
 * P2: corre las migraciones reales de drizzle/ con el mismo migrador que usa la app (expo-sqlite/migrator),
 * sobre SQLite de Node, para una base vacía y para una base vieja con datos.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { drizzle } from 'drizzle-orm/sqlite-proxy';

import * as schema from '../schema';

type Journal = { entries: { idx: number; when: number; tag: string; breakpoints: boolean; version: string }[] };

const dir = join(__dirname, '../../../drizzle');
const journal: Journal = JSON.parse(readFileSync(join(dir, 'meta/_journal.json'), 'utf8'));
const files = Object.fromEntries(journal.entries.map((e) => [`m${String(e.idx).padStart(4, '0')}`, readFileSync(join(dir, `${e.tag}.sql`), 'utf8')]));

/** Config con las primeras `n` migraciones (o todas), en la forma de drizzle/migrations.js. */
function config(n = journal.entries.length, extra?: { tag: string; sql: string }) {
  const entries = journal.entries.slice(0, n);
  const migrations: Record<string, string> = { ...files };
  if (extra) {
    const idx = entries.length;
    entries.push({ idx, when: entries[entries.length - 1].when + 1, tag: extra.tag, breakpoints: true, version: '6' });
    migrations[`m${String(idx).padStart(4, '0')}`] = extra.sql;
  }
  return { journal: { entries }, migrations };
}

function open() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const db = drizzle(async (sql, params, method) => {
    if (method === 'run') {
      if (params.length === 0) raw.exec(sql);
      else raw.prepare(sql).run(...(params as never[]));
      return { rows: [] };
    }
    const rows = raw.prepare(sql).all(...(params as never[])).map((r) => Object.values(r as object));
    return { rows: method === 'get' ? (rows[0] ?? []) : rows };
  });
  const tables = () => (raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name);
  const columns = (table: string) => (raw.prepare(`PRAGMA table_info(\`${table}\`)`).all() as { name: string }[]).map((c) => c.name);
  const applied = () => (raw.prepare('SELECT count(*) AS n FROM __drizzle_migrations').get() as { n: number }).n;
  // El tipo del migrador es el de expo-sqlite, pero solo usa dialect.migrate y session, que el proxy también tiene.
  const run = (cfg: ReturnType<typeof config>) => migrate(db as never, cfg as never);
  return { raw, tables, columns, applied, run };
}

const schemaTables = (Object.values(schema) as unknown[])
  .filter((v): v is SQLiteTable => typeof v === 'object' && v != null && Symbol.for('drizzle:IsDrizzleTable') in v)
  .map((t) => getTableConfig(t));

describe('migraciones de la base', () => {
  it('en una base vacía crean todas las tablas y columnas del esquema', async () => {
    const db = open();
    await db.run(config());
    expect(db.applied()).toBe(journal.entries.length);
    expect(schemaTables.length).toBeGreaterThan(5);
    for (const t of schemaTables) {
      expect(db.tables()).toContain(t.name);
      expect(db.columns(t.name).sort()).toEqual(t.columns.map((c) => c.name).sort());
    }
  });

  it('en una base vieja con datos aplican solo lo nuevo y no pierden nada', async () => {
    const db = open();
    await db.run(config(1));
    expect(db.applied()).toBe(1);
    db.raw.exec("INSERT INTO settings (id) VALUES (1);");
    const before = (db.raw.prepare('SELECT count(*) AS n FROM settings').get() as { n: number }).n;

    await db.run(config());
    expect(db.applied()).toBe(journal.entries.length);
    expect((db.raw.prepare('SELECT count(*) AS n FROM settings').get() as { n: number }).n).toBe(before);
  });

  it('0014: una tarjeta capturada con «¿Cuánto debes hoy?» guarda el día de captura (hora de México)', async () => {
    const db = open();
    await db.run(config(14));
    const ins = db.raw.prepare('INSERT INTO cards (id, name, cutoff_day, payment_day, statement_cutoff, created_at) VALUES (?, ?, 20, 10, ?, ?)');
    ins.run('hoy', 'BBVA', '2026-11-20', '2026-12-11T03:00:00.000Z');
    ins.run('corte', 'Nu', '2026-11-20', '2026-11-20T18:00:00.000Z');
    ins.run('sin', 'Oro', null, '2026-12-10T18:00:00.000Z');
    await db.run(config());
    const asOf = Object.fromEntries((db.raw.prepare('SELECT id, balance_as_of AS d FROM cards').all() as { id: string; d: string | null }[]).map((r) => [r.id, r.d]));
    expect(asOf).toEqual({ hoy: '2026-12-10', corte: null, sin: null });
  });

  it('0016: pasa el presupuesto a mes y convierte los montos por periodo', async () => {
    const db = open();
    await db.run(config(16));
    db.raw.exec("INSERT INTO settings (id, budget_period) VALUES (1, 'weekly');");
    db.raw.exec("INSERT INTO buckets (key, label, pct, amount_cents, priority) VALUES ('fixed', 'Pagos fijos', 50, 50000, 1), ('savings', 'Ahorro', 10, NULL, 2);");
    db.raw.exec("INSERT INTO goals (id, name, target_cents, color, contribution_cents, created_at) VALUES ('a', 'Viaje', 100000, '#000', 12000, 'x'), ('b', 'Sola', 100000, '#000', NULL, 'x');");
    await db.run(config());
    expect(db.raw.prepare('SELECT budget_period AS p FROM settings').get()).toEqual({ p: 'monthly' });
    expect(db.raw.prepare('SELECT key, amount_cents AS a FROM buckets ORDER BY key').all()).toEqual([
      { key: 'fixed', a: 216667 },
      { key: 'savings', a: null },
    ]);
    expect(db.raw.prepare('SELECT id, contribution_cents AS c FROM goals ORDER BY id').all()).toEqual([
      { id: 'a', c: 52000 },
      { id: 'b', c: null },
    ]);
  });

  it('volver a correrlas sobre una base al día no hace nada', async () => {
    const db = open();
    await db.run(config());
    await db.run(config());
    expect(db.applied()).toBe(journal.entries.length);
  });

  it('si una migración falla, la base queda como estaba (por eso Reintentar es seguro)', async () => {
    const db = open();
    await db.run(config());
    const tablesBefore = db.tables().sort();
    const bad = 'CREATE TABLE `nueva` (`id` text PRIMARY KEY NOT NULL);\n--> statement-breakpoint\nALTER TABLE `no_existe` ADD `x` text;';
    await expect(db.run(config(undefined, { tag: '9999_rota', sql: bad }))).rejects.toThrow();
    expect(db.tables().sort()).toEqual(tablesBefore);
    expect(db.applied()).toBe(journal.entries.length);
  });
});
