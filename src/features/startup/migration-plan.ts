/** Entrada del diario de drizzle-kit (drizzle/meta/_journal.json). */
export interface JournalEntry {
  idx: number;
  when: number;
  tag: string;
}

/**
 * Migraciones que drizzle aplicará: las posteriores a la última registrada en __drizzle_migrations
 * (misma regla que SQLiteDialect.migrate). `lastApplied` es null en una base nueva.
 */
export function pendingMigrations(entries: readonly JournalEntry[], lastApplied: number | null): JournalEntry[] {
  return entries.filter((e) => lastApplied == null || lastApplied < e.when);
}

/** P2: solo vale la pena copiar la base si ya tiene datos (no es la primera vez) y hay algo que cambiar. */
export function needsSafetyCopy(entries: readonly JournalEntry[], lastApplied: number | null): boolean {
  return lastApplied != null && pendingMigrations(entries, lastApplied).length > 0;
}
