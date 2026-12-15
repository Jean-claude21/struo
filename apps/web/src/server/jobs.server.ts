import { companyKpis, digestRecipients, licenceNotice, licenceNoticeTargets, markNoticeOnce, recordPlatformEvent, getSettings, listAlerts, markNotified, reportRecipients, resolveActor, type Alert } from '@struo/core';
import { translate } from '@/i18n/index.tsx';
import { refillDemoPool } from './demo.server.ts';
import { runClientReports } from './notify.server.ts';
import { monitorJob, reportError } from './monitor.server.ts';
import type { Runtime } from './runtime.server.ts';

const LOCK = 727100;
const REPORT_LOCK = 727101;
const LICENCE_LOCK = 727102;
let started = false;

/** Formats an alert as a line of text (e-mail, WhatsApp, MCP). */
export function alertText(alert: Alert, locale: 'fr' | 'en'): string {
  const params: Record<string, string | number | null> = { ...alert.params };
  if (typeof params.amount === 'number' && typeof params.currency === 'string') {
    params.amount = new Intl.NumberFormat(locale, { style: 'currency', currency: params.currency, maximumFractionDigits: 0 }).format(
      params.amount / 10 ** (new Intl.NumberFormat('en', { style: 'currency', currency: params.currency }).resolvedOptions().maximumFractionDigits ?? 0),
    );
  }
  return `[${translate(locale, `alerts.severity.${alert.severity}`)}] ${translate(locale, `alerts.${alert.kind}`, params)}`;
}

/**
 * The daily digest: once a day per company, owners and admins receive what needs attention.
 * Runs in this process every 15 minutes; a database advisory lock lets one instance work at a time,
 * and notification_log guarantees one digest per company per day.
 */
export async function runDigest(rt: Runtime): Promise<number> {
  const client = await rt.owner.connect();
  let sent = 0;
  try {
    const { rows } = await client.query<{ locked: boolean }>('select pg_try_advisory_lock($1) as locked', [LOCK]);
    if (!rows[0]?.locked) return 0;
    try {
      for (const company of await digestRecipients(rt.owner)) {
        if (localClock(company.timeZone).hour < MORNING) continue;
        const alerts = (await listAlerts(rt.db, { userId: company.ownerId, orgId: company.orgId })).filter(
          (alert) => alert.severity !== 'info',
        );
        if (!alerts.length || !company.emails.length) {
          await markNotified(rt.owner, company.orgId, 'digest', company.orgId, 'none');
          continue;
        }
        if (!(await markNotified(rt.owner, company.orgId, 'digest', company.orgId, 'email'))) continue;
        const locale = company.locale;
        const lines = alerts.slice(0, 20).map((alert) => `• ${alertText(alert, locale)}`);
        await rt.mailer.send({
          to: company.emails,
          subject: translate(locale, 'digest.subject', { org: company.orgName, n: alerts.length }),
          text: [
            translate(locale, 'digest.intro', { org: company.orgName }),
            '',
            ...lines,
            '',
            translate(locale, 'digest.outro', { url: `${rt.env.APP_BASE_URL}/app` }),
          ].join('\n'),
        });
        sent += 1;
      }
    } finally {
      await client.query('select pg_advisory_unlock($1)', [LOCK]);
    }
  } finally {
    client.release();
  }
  return sent;
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** The hour and the calendar day in a company's time zone (Struo is used in many countries). */
export function localClock(timeZone: string, now = new Date()): { hour: number; day: Date } {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).map((part) => [part.type, part.value]));
  } catch {
    return localClock('UTC', now);
  }
  return { hour: Number(parts.hour), day: new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 12)) };
}
/** Messages leave from 7:00 in the morning, local time. */
const MORNING = 7;
function moneyText(locale: 'fr' | 'en', minor: number, currency: string): string {
  const decimals = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 0;
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(minor / 10 ** decimals);
}

export type ReportPeriod = { kind: 'weekly' | 'monthly'; key: string; from: string; to: string };

/** The periods whose report leaves today: the past week on Mondays, the past month on the 1st. */
export function reportPeriods(today: Date): ReportPeriod[] {
  const periods: ReportPeriod[] = [];
  const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 12));
  const yesterday = isoDay(new Date(day.getTime() - 86_400_000));
  if (day.getUTCDay() === 1) {
    const from = isoDay(new Date(day.getTime() - 7 * 86_400_000));
    periods.push({ kind: 'weekly', key: `week:${from}`, from, to: yesterday });
  }
  if (day.getUTCDate() === 1) {
    const from = isoDay(new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() - 1, 1, 12)));
    periods.push({ kind: 'monthly', key: `month:${from.slice(0, 7)}`, from, to: yesterday });
  }
  return periods;
}

/**
 * The weekly (Monday) and monthly (1st) reports (spec 039): owners and admins receive the key
 * indicators of the period and a link to the full printable report. One send per company and period.
 */
export async function runReports(rt: Runtime, now = new Date()): Promise<number> {
  const client = await rt.owner.connect();
  let sent = 0;
  try {
    const { rows } = await client.query<{ locked: boolean }>('select pg_try_advisory_lock($1) as locked', [REPORT_LOCK]);
    if (!rows[0]?.locked) return 0;
    try {
      for (const company of await reportRecipients(rt.owner)) {
        const local = localClock(company.timeZone, now);
        if (local.hour < MORNING) continue;
        for (const period of reportPeriods(local.day)) {
          if (!(await markNotified(rt.owner, company.orgId, `report.${period.kind}`, period.key, 'email'))) continue;
          try {
            const actor = await resolveActor(rt.db, company.ownerId, company.orgId, 'web');
            if (!actor) continue;
            const [k, settings] = await Promise.all([companyKpis(rt.db, actor, { from: period.from, to: period.to }), getSettings(rt.db, actor)]);
            const locale = company.locale;
            const tr = (key: string, params?: Record<string, string | number>) => translate(locale, key, params);
            const cur = (minor: number) => moneyText(locale, minor, settings.currencyCode);
            const lines: string[] = [];
            if (k.finance) {
              lines.push(`- ${tr('kpi.invoiced')} : ${cur(k.finance.invoicedMinor)}`);
              lines.push(`- ${tr('kpi.collected')} : ${cur(k.finance.collectedMinor)}`);
              lines.push(`- ${tr('kpi.spent')} : ${cur(k.finance.spentMinor)}`);
              lines.push(`- ${tr('kpi.receivable')} : ${cur(k.finance.receivableMinor)} (${tr('kpi.overdue')} ${cur(k.finance.overdueMinor)})`);
              if (k.finance.dsoDays !== null) lines.push(`- ${tr('kpi.dso')} : ${tr('kpi.days', { n: k.finance.dsoDays })}`);
              if (k.finance.runwayMonths !== null) lines.push(`- ${tr('kpi.runway')} : ${tr('kpi.months', { n: new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 1 }).format(k.finance.runwayMonths) })}`);
            }
            if (k.planning.spi !== null) lines.push(`- ${tr('kpi.spi')} : ${new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(k.planning.spi)} (${tr('kpi.sitesBehind', { n: k.planning.sitesBehind })})`);
            lines.push(`- ${tr('kpi.lateMilestones')} : ${k.planning.lateMilestones}`);
            lines.push(`- ${tr('kpi.reports')} : ${k.field.reports} · ${tr('kpi.toReview')} : ${k.field.toReview}`);
            lines.push(`- ${tr('kpi.incidents')} : ${k.field.openIncidents} (${tr('kpi.critical', { n: k.field.criticalIncidents, created: k.field.newIncidents })})`);
            if (k.compliance.pct !== null) lines.push(`- ${tr('kpi.compliance')} : ${k.compliance.pct} %`);
            await rt.mailer.send({
              to: company.emails,
              subject: tr(period.kind === 'weekly' ? 'kpi.mail.weeklySubject' : 'kpi.mail.monthlySubject', { company: company.orgName }),
              text: [
                tr('kpi.mail.intro', { company: company.orgName, from: period.from, to: period.to }), '', ...lines, '',
                `${tr('kpi.mail.open')} : ${rt.env.APP_BASE_URL}/print/report?from=${period.from}&to=${period.to}`,
              ].join('\n'),
            });
            sent += 1;
          } catch (error) {
            reportError(error, { where: 'job:reports', orgId: company.orgId });
          }
        }
      }
    } finally {
      await client.query('select pg_advisory_unlock($1)', [REPORT_LOCK]);
    }
  } finally {
    client.release();
  }
  return sent;
}

/**
 * Spec 060: owners and admins are warned before their licence ends (at the start of the
 * window, then 7, 3 and 1 days before), when it has ended (grace period), and when the space turns
 * read-only. Each message leaves once per period, from 7:00 in the company's time zone.
 */
export async function runLicenceNotices(rt: Runtime, now = new Date()): Promise<number> {
  const client = await rt.owner.connect();
  let sent = 0;
  try {
    const { rows } = await client.query<{ locked: boolean }>('select pg_try_advisory_lock($1) as locked', [LICENCE_LOCK]);
    if (!rows[0]?.locked) return 0;
    try {
      for (const company of await licenceNoticeTargets(rt.owner, now)) {
        if (localClock(company.timeZone, now).hour < MORNING) continue;
        const notice = licenceNotice(company.access, company.warnDays);
        if (!notice) continue;
        if (!(await markNoticeOnce(rt.owner, company.orgId, notice.target))) continue;
        const locale = company.locale;
        const day = (iso: string | null) => (iso ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'long' }).format(new Date(iso)) : '');
        const params = { company: company.orgName, n: company.access.daysLeft ?? 0, end: day(company.access.endsAt), grace: day(company.access.graceEndsAt), url: `${rt.env.APP_BASE_URL}/app/settings` };
        await rt.mailer.send({
          to: company.emails,
          subject: translate(locale, `licence.mail.${notice.stage}.subject`, params),
          text: [translate(locale, `licence.mail.${notice.stage}.body`, params), '', translate(locale, 'licence.mail.renew', params), '', translate(locale, 'licence.mail.sign')].join('\n'),
        });
        sent += 1;
      }
    } finally {
      await client.query('select pg_advisory_unlock($1)', [LICENCE_LOCK]);
    }
  } finally {
    client.release();
  }
  return sent;
}

export function startJobs(rt: Runtime): void {
  if (started) return;
  started = true;
  // Spec 103: right after a deploy, the shared demo of this version is made once, so the first
  // visitor does not wait for it (one database wake-up per deploy).
  void refillDemoPool(rt).catch((error: unknown) => reportError(error, { where: 'demo:boot' }));
  // Every hour, on the hour, the jobs check in with the error tracker: if they stop, an alert is
  // raised. Hourly, not every 15 minutes: between two runs the Neon database can sleep
  // (LEARNINGS-BASES-SERVERLESS.md); the digest and reports still leave from 7:00 local time.
  const tick = () => {
    monitorJob('struo-jobs', '0 * * * *', async () => {
      // The shared demo (spec 103): made again after a day, older copies deleted.
      // Spec 055: every run is noted (ok or failed) for the founder's console.
      const run = async (name: string, work: () => Promise<unknown>) => {
        try { const result = await work(); await recordPlatformEvent(rt.owner, { kind: 'job', name, ok: true, detail: typeof result === 'number' ? { done: result } : null }); }
        catch (error) { reportError(error, { where: `job:${name}` }); await recordPlatformEvent(rt.owner, { kind: 'job', name, ok: false, detail: { error: String((error as Error)?.message ?? error).slice(0, 200) } }); }
      };
      await run('demo', () => refillDemoPool(rt));
      // The digest and the reports leave from 7:00 in each company's own time zone.
      await run('digest', () => runDigest(rt));
      await run('reports', () => runReports(rt));
      await run('licence-notices', () => runLicenceNotices(rt));
      // Spec 049: the weekly client report, Monday morning, for the companies that chose it.
      await run('client-reports', () => runClientReports(rt, new Date(), localClock));
    }).catch((error: unknown) => reportError(error, { where: 'jobs' }));
  };
  const hour = 60 * 60_000;
  const plan = () => {
    setTimeout(() => { tick(); plan(); }, hour - (Date.now() % hour) || hour).unref?.();
  };
  plan();
}
