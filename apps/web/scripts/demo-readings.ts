// Spec 094: the readings of the demo photos. The demo company is rebuilt for every visitor with the
// same seeded choices, so its reports always carry the same photos and proposals. Their readings are
// made once by the real reader (`scripts/read-photos.ts --demo-cache`) and kept here, with the model
// that made them; a demo copy reuses them instead of calling the model on every visit.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PhotoReading } from '@struo/core';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'demo', 'readings.json');
export type CachedReading = PhotoReading & { model: string };

/** The same report (phase, proposed progress, photos) always gives the same key. */
export const readingKey = (context: { phase: string | null; to: number | null }, storageKeys: string[]) =>
  `${context.phase ?? '-'}|${context.to ?? '-'}|${[...storageKeys].sort().join(',')}`;

export const loadReadings = (): Record<string, CachedReading> => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, CachedReading> : {});

export function saveReading(key: string, reading: CachedReading) {
  const all = loadReadings();
  all[key] = reading;
  writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(all).sort()), null, 2)}\n`);
}
