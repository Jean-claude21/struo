// Spec 089: cells that speak. Each kind of value has one rendering, the same in every table: a client
// with its initials, its kind and (when abroad) its flag; an amount with its currency, never
// converted; what is paid and what is left; a due date with how late it is; a site with its photo.
// Flags are static SVG files (public/flags, MIT, country-flag-icons), never emoji (Windows has none).
import { Avatar } from '@/components/kit.tsx';
import { DateText, decimalsOf, formatMoney } from '@/components/ui.tsx';
import { countryName } from '@/features/settings/countries.ts';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';
import { FolderKanban } from 'lucide-react';

export function Flag({ code }: { code: string }) {
  const { locale } = useI18n();
  return <img className="flag" src={`/flags/${code}.svg`} alt={countryName(code, locale)} width={16} height={11} loading="lazy" />;
}

/** A client: initials, name, then its kind and, when it lives in another country than the company, its flag. */
export function ClientCell({ name, kind, country, home }: { name: string | null; kind?: string | null; country?: string | null; home?: string | null }) {
  const { t, locale } = useI18n();
  if (!name) return <span className="faint">—</span>;
  const abroad = country && country !== home ? country : null;
  return (
    <span className="cell-who">
      <Avatar name={name} />
      <span className="cell-two">
        <span className="trunc cell-main">{name}</span>
        {kind || abroad ? (
          <span className="cell-sub">
            {abroad ? <><Flag code={abroad} />{countryName(abroad, locale)}{kind ? ' · ' : ''}</> : null}
            {kind ? t(`clients.kinds.${kind}` as MessageKey) : null}
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** A site: its latest photo, its code and its name. */
export function SiteCell({ code, name, coverId }: { code?: string | null; name: string; coverId?: string | null }) {
  return (
    <span className="cell-who">
      <span className="cell-thumb">{coverId ? <img src={`/api/files/photo/${coverId}`} alt="" loading="lazy" /> : <FolderKanban size={15} />}</span>
      <span className="cell-two">
        <span className="trunc cell-main">{name}</span>
        {code ? <span className="cell-sub mono">{code}</span> : null}
      </span>
    </span>
  );
}

/** An amount and its currency, aligned for reading in a column. */
export function MoneyCell({ minor, currency, strong }: { minor: number; currency: string; strong?: boolean }) {
  const { locale } = useI18n();
  const digits = decimalsOf(currency);
  const text = new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(minor / 10 ** digits).replace(/\u202f/gu, ' ');
  // The same sign as everywhere else (« F CFA », « € »), not the ISO code.
  const sign = new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { style: 'currency', currency }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency;
  return <span className={`cell-money ${strong ? 'strong' : ''}`}><span className="num">{text}</span><span className="cur">{sign}</span></span>;
}

/** What is paid of an invoice, and what is left. */
export function PaidCell({ net, balance, currency }: { net: number; balance: number; currency: string }) {
  const { t, locale } = useI18n();
  const paid = Math.max(0, net - balance);
  const pct = net > 0 ? Math.round((paid / net) * 100) : 0;
  return (
    <span className="cell-paid">
      <span className="cell-bar"><i className={pct >= 100 ? 'done' : ''} style={{ width: `${pct}%` }} /></span>
      <span className="cell-sub num">{pct >= 100 ? t('cells.paid') : pct === 0 ? t('cells.nothingPaid') : t('cells.paidPct', { pct, left: formatMoney(locale, balance, currency) })}</span>
    </span>
  );
}

/** A due date and how far it is: late in red, close in amber, paid in green. */
export function DueCell({ due, overdueDays, settled }: { due: string; overdueDays: number; settled?: boolean }) {
  const { t } = useI18n();
  const days = Math.round((new Date(`${due}T12:00:00Z`).getTime() - Date.now()) / 86_400_000);
  const chip = settled ? ['ok', t('cells.settled')] : overdueDays > 0 ? [overdueDays > 60 ? 'bad' : 'warn', `+${overdueDays} j`] : days <= 7 ? ['warn', t('cells.inDays', { n: Math.max(0, days) })] : ['info', t('cells.inDays', { n: days })];
  return <span className="cell-due"><span className="num"><DateText value={due} /></span><span className={`badge ${chip[0]}`}>{chip[1]}</span></span>;
}
