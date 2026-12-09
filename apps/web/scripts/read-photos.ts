// Spec 094: reads, once, the photos of the reports still waiting for review that have no reading yet
// (for instance after `pnpm db:seed`, whose reports never went through the field upload). One pass,
// no loop: the database can sleep again right after.
//
//   pnpm --dir apps/web exec tsx --env-file=.env.local scripts/read-photos.ts [--org <id>] [--limit 20] [--demo-cache]
//
// --demo-cache also keeps each reading in scripts/demo/readings.json for the demo copies.
import * as core from '@struo/core';
import { createDocumentReader, createStorage } from '../src/server/adapters.server.ts';
import { env } from '../src/server/env.server.ts';
import { readingKey, saveReading } from './demo-readings.ts';

const args = process.argv.slice(2);
const flag = (name: string) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
const environment = env();
const reader = createDocumentReader(environment);
if (!reader.configured) { console.log('No reader configured: nothing to read (readings are never invented).'); process.exit(0); }
const storage = createStorage(environment);
const owner = core.createPool(environment.DATABASE_OWNER_URL || environment.DATABASE_URL, 2);
const app = core.createPool(environment.DATABASE_URL, 2);

const { rows } = await owner.query<{ id: string; org_id: string; author_id: string; locale: string }>(
  `select r.id, r.org_id, r.author_id, coalesce(s.locale, 'fr') as locale
     from site_report r join org_settings s on s.org_id = r.org_id
    where r.status = 'submitted' and r.ai_reading_status in ('none', 'failed')
      and exists (select 1 from report_photo f where f.report_id = r.id)
      and ($1::text is null or r.org_id = $1)
    order by r.taken_at desc limit $2`,
  [flag('--org') ?? null, Number(flag('--limit') ?? 20)]);

let done = 0;
for (const row of rows) {
  const job = { userId: row.author_id, orgId: row.org_id, door: 'job' as const };
  try {
    const photos = await owner.query<{ storage_key: string; media_type: string }>(
      'select storage_key, media_type from report_photo where report_id = $1 order by taken_at limit 4', [row.id]);
    const images = [];
    for (const photo of photos.rows) {
      const file = await storage.get(photo.storage_key);
      if (file) images.push({ body: file.body, mediaType: photo.media_type });
    }
    if (!images.length) throw new Error('photos missing from storage');
    await core.markReportReading(app, job, row.id);
    const context = await core.reportReadingContext(app, job, row.id);
    const reading = await reader.readSitePhotos(images, context ?? { phase: null, from: null, to: null, note: null }, row.locale === 'en' ? 'en' : 'fr');
    await core.setReportReading(app, job, row.id, { status: 'done', reading, model: reader.model });
    if (args.includes('--demo-cache') && context) saveReading(readingKey(context, photos.rows.map((photo) => photo.storage_key)), { ...reading, model: reader.model });
    done += 1;
    console.log(`${row.id}: ${reading.supports} · ${reading.seen}`);
  } catch (error) {
    console.error(`${row.id}: ${(error as Error).message}`);
    await core.setReportReading(app, job, row.id, { status: 'failed' }).catch(() => undefined);
  }
}
console.log(`${done} / ${rows.length} report(s) read.`);
await app.end();
await owner.end();
