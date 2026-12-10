// The top of Finances (spec 094): one sentence with the key figures, the cash over 13 weeks against a
// cushion of two weeks of spending, then the overdue invoices with their reminder already drafted on
// opening (one filled button, on the first line). Every figure comes from the server.
import { useMemo, useState } from 'react';
import { Receipt } from 'lucide-react';
import type { CashForecast } from '@struo/core';
import { ReminderDialog } from '@/components/forms.tsx';
import { useRelative } from '@/components/kit.tsx';
import { formatMoney, formatMoneyShort } from '@/components/ui.tsx';
import { useI18n } from '@/i18n/index.tsx';

const shortDate = (locale: string, value: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));

/** The sentence: what is overdue, and whether the cash goes under the cushion. */
export function FinanceSentence({ overdueMinor, overdueCount, cash, currency }: { overdueMinor: number; overdueCount: number; cash: CashForecast | null; currency: string }) {
  const { t, locale } = useI18n();
  return (
    <span className="fx-phrase">
      {overdueCount ? <b className="is-hot">{t(overdueCount === 1 ? 'finx.overdueOne' : 'finx.overdue', { amount: formatMoneyShort(locale, overdueMinor, currency), n: overdueCount })}</b> : <b>{t('finx.noOverdue')}</b>}
      {' '}{cash ? (cash.below
        ? t('finx.below', { from: shortDate(locale, cash.below.from), to: shortDate(locale, cash.below.to) })
        : t('finx.above')) : null}
    </span>
  );
}

/** The balance week by week, the cushion as a dashed line; the weeks under it are marked. */
export function CashCurve({ cash }: { cash: CashForecast }) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const W = 720, H = 220, L = 8, R = 8, T = 16, B = 28;
  const points = [cash.start.balanceMinor, ...cash.weeks.map((week) => week.balanceMinor)];
  const max = Math.max(...points, cash.threshold.minor) * 1.08;
  const min = Math.min(0, ...points);
  const x = (index: number) => L + (index * (W - L - R)) / (points.length - 1);
  const y = (value: number) => T + ((max - value) * (H - T - B)) / Math.max(1, max - min);
  const line = points.map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${y(min).toFixed(1)} L${x(0).toFixed(1)},${y(min).toFixed(1)} Z`;
  const short = (minor: number) => formatMoneyShort(locale, minor, cash.currency);
  const week = active !== null && active > 0 ? cash.weeks[active - 1]! : null;
  const day = (value: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
  return (
    <figure className="fx-curve">
      <div className="fx-figures">
        <span><small>{t('finx.today')}</small><b className="num">{short(cash.start.balanceMinor)}</b>{cash.start.estimated ? <em>{t('cash.estimated')}</em> : null}</span>
        <span><small>{t('finx.lowest', { date: day(cash.lowest.weekFrom) })}</small><b className={`num${cash.lowest.balanceMinor < cash.threshold.minor ? ' is-bad' : ''}`}>{short(cash.lowest.balanceMinor)}</b></span>
        <span><small>{t('finx.in13')}</small><b className="num">{short(cash.weeks.at(-1)?.balanceMinor ?? 0)}</b></span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('finx.curveLabel', { today: short(cash.start.balanceMinor), low: short(cash.lowest.balanceMinor), cushion: short(cash.threshold.minor) })}
        onPointerLeave={() => setActive(null)}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - box.left) / box.width;
          setActive(Math.max(0, Math.min(points.length - 1, Math.round((ratio * W - L) / ((W - L - R) / (points.length - 1))))));
        }}>
        <path d={area} className="fx-area" />
        <line x1={L} x2={W - R} y1={y(cash.threshold.minor)} y2={y(cash.threshold.minor)} className="fx-cushion" />
        <text x={W - R} y={y(cash.threshold.minor) - 6} textAnchor="end" className="fx-cushion-label">{t('finx.cushion', { amount: short(cash.threshold.minor) })}</text>
        {min < 0 ? <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} className="fx-zero" /> : null}
        <path d={line} className="fx-line" />
        {points.map((value, index) => (value < cash.threshold.minor
          ? <circle key={index} cx={x(index)} cy={y(value)} r={3.5} className="fx-low" /> : null))}
        {active !== null ? <line x1={x(active)} x2={x(active)} y1={T} y2={H - B} className="fx-cursor" /> : null}
        {points.map((_, index) => (index % 2 === 0 ? (
          <text key={index} x={x(index)} y={H - 8} textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'} className="fx-axis">
            {index === 0 ? t('finx.now') : day(cash.weeks[index - 1]!.from)}
          </text>
        ) : null))}
      </svg>
      <figcaption className="fx-detail" aria-live="polite">
        {week ? t('finx.weekDetail', { from: day(week.from), in: short(week.inMinor + week.plannedInMinor), out: short(week.outMinor), balance: short(week.balanceMinor) })
          : t('finx.hint')}
      </figcaption>
    </figure>
  );
}

interface OverdueInvoice { id: string; number: string; projectName: string; clientName: string | null; balanceMinor: number; overdueDays: number; reminders: number; lastReminderAt: string | null }

/** The overdue invoices, oldest or biggest first; each reminder is drafted when its dialog opens. */
export function OverdueInvoices({ invoices, currency, canWrite, channels, onOpen }: {
  invoices: OverdueInvoice[]; currency: string; canWrite: boolean; channels: { whatsapp: boolean; email: boolean }; onOpen: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const ago = useRelative();
  const [sort, setSort] = useState<'age' | 'amount'>('age');
  const rows = useMemo(() => [...invoices].sort((a, b) => (sort === 'age' ? b.overdueDays - a.overdueDays : b.balanceMinor - a.balanceMinor)), [invoices, sort]);
  if (!rows.length) return <p className="mn-empty">{t('finx.noneOverdue')}</p>;
  return (
    <>
      <div className="fx-sort" role="group" aria-label={t('finx.sortLabel')}>
        <button type="button" aria-pressed={sort === 'age'} onClick={() => setSort('age')}>{t('finx.sortAge')}</button>
        <button type="button" aria-pressed={sort === 'amount'} onClick={() => setSort('amount')}>{t('finx.sortAmount')}</button>
      </div>
      <ul className="mn-decisions">
        {rows.map((invoice, index) => (
          <li key={invoice.id} className={invoice.overdueDays > 30 ? 'is-block' : 'is-watch'}>
            <span className="mn-ico" aria-hidden="true"><Receipt size={16} /></span>
            <span className="mn-what">{invoice.clientName ?? invoice.projectName} · <span className="fx-num">{invoice.number}</span></span>
            <span className="mn-amount num">{formatMoney(locale, invoice.balanceMinor, currency)}</span>
            <span className="mn-ctx">{t('finx.context', { project: invoice.projectName, days: invoice.overdueDays })}
              {' · '}{invoice.reminders ? t(invoice.reminders === 1 ? 'finx.reminderOne' : 'finx.reminders', { n: invoice.reminders, when: invoice.lastReminderAt ? ago(invoice.lastReminderAt) : '' }) : t('finx.noReminder')}</span>
            <span className="mn-act">
              <button type="button" className="btn ghost small" onClick={() => onOpen(invoice.id)}>{t('finx.see')}</button>
              {canWrite ? <ReminderDialog invoiceId={invoice.id} channels={channels} reminders={invoice.reminders} primary={index === 0}
                label={invoice.reminders >= 3 ? t('finx.prepareFirm') : t('finx.prepare')} /> : null}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
