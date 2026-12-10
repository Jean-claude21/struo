import { z } from 'zod';
import { asActor, ensure, journal, orgToday, parse } from './access.ts';
import type { Actor, Db } from './db.ts';
import { DomainError, notFound } from './errors.ts';

export const EXPENSE_CATEGORIES = ['materials', 'labour', 'subcontracting', 'equipment', 'transport', 'fees', 'other'] as const;

const expenseInput = z.object({
  projectId: z.string().uuid(),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).optional(),
  category: z.enum(EXPENSE_CATEGORIES),
  supplier: z.string().trim().max(200).nullable().optional(),
  label: z.string().trim().min(1).max(200),
  amountMinor: z.number().int().positive(),
});

export async function addExpense(db: Db, actor: Actor, input: unknown): Promise<{ id: string }> {
  ensure(actor, 'expenses.write');
  const data = parse(expenseInput, input);
  return asActor(db, actor, async (tx) => {
    const project = (
      await tx.query<{ currency: string }>('select currency_code as currency from project where id = $1 and org_id = $2', [data.projectId, actor.orgId])
    ).rows[0];
    if (!project) throw notFound();
    // Money spent is money gone: a date still to come would count in margins and cash before it happens.
    const today = await orgToday(tx, actor.orgId);
    if (data.spentOn && data.spentOn > today) throw new DomainError('spent_in_future', 422);
    const { rows } = await tx.query<{ id: string }>(
      `insert into expense (org_id, project_id, spent_on, category, supplier, label, amount_minor, currency_code, created_by)
       values ($1, $2, coalesce($3::date, current_date), $4, $5, $6, $7, $8, $9) returning id`,
      [actor.orgId, data.projectId, data.spentOn ?? today, data.category, data.supplier ?? null, data.label,
        data.amountMinor, project.currency, actor.userId],
    );
    await journal(tx, actor, 'expense.add', rows[0]!.id, null, data);
    return { id: rows[0]!.id };
  });
}

export async function removeExpense(db: Db, actor: Actor, id: string): Promise<void> {
  ensure(actor, 'expenses.write');
  await asActor(db, actor, async (tx) => {
    const before = (await tx.query('delete from expense where id = $1 and org_id = $2 returning *', [id, actor.orgId])).rows[0];
    if (!before) throw notFound();
    await journal(tx, actor, 'expense.remove', id, before, null);
  });
}

export async function listExpenses(db: Db, actor: Actor, filters: { projectId?: string; limit?: number } = {}) {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query(
      `select e.id, e.project_id as "projectId", p.code as "projectCode", p.name as "projectName", e.spent_on as "spentOn",
              e.category, e.supplier, e.label, e.amount_minor as "amountMinor", e.currency_code as "currencyCode"
         from expense e join project p on p.id = e.project_id
        where e.org_id = $1 and ($2::uuid is null or e.project_id = $2)
        order by e.spent_on desc, e.created_at desc limit $3`,
      [actor.orgId, filters.projectId || null, Math.min(filters.limit ?? 200, 1000)],
    );
    return rows as {
      id: string; projectId: string; projectCode: string; projectName: string; spentOn: string; category: string;
      supplier: string | null; label: string; amountMinor: number; currencyCode: string;
    }[];
  });
}

/**
 * Margin per project: what was collected and invoiced against what was spent, and the cost
 * performance (budget share of progress over real cost). All figures from the database.
 */
export async function marginByProject(db: Db, actor: Actor) {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query(
      `select p.id as "projectId", p.code, p.name, t.name as "typeName", f.budget_minor as "budgetMinor",
              f.invoiced_minor as "invoicedMinor", f.collected_minor as "collectedMinor", f.spent_minor as "spentMinor",
              f.progress_pct as "progressPct",
              (f.invoiced_minor - f.spent_minor)::bigint as "marginMinor",
              case when f.invoiced_minor > 0
                   then round((f.invoiced_minor - f.spent_minor)::numeric * 100 / f.invoiced_minor)::int end as "marginPct",
              case when f.spent_minor > 0 and f.budget_minor > 0
                   then round(f.budget_minor::numeric * f.progress_pct / 100 / f.spent_minor, 2) end as cpi
         from project p join project_finance f on f.project_id = p.id left join project_type t on t.id = p.type_id
        where p.org_id = $1 and p.archived_at is null order by p.code`,
      [actor.orgId],
    );
    return rows as {
      projectId: string; code: string; name: string; typeName: string | null; budgetMinor: number; invoicedMinor: number;
      collectedMinor: number; spentMinor: number; progressPct: number; marginMinor: number; marginPct: number | null;
      cpi: number | null;
    }[];
  });
}

/**
 * Spec 100: the expenses page's totals, from the database (never summed in the browser, and over
 * every expense, not only the rows the page lists): spent, invoiced and margin over open sites, and
 * the spending per category, per site and per supplier (the table's groups).
 */
export async function expenseSummary(db: Db, actor: Actor) {
  return asActor(db, actor, async (tx) => {
    const totals = await tx.query<{ spentMinor: number; invoicedMinor: number; marginMinor: number; marginPct: number | null }>(
      `select coalesce(sum(f.spent_minor), 0)::float8 as "spentMinor", coalesce(sum(f.invoiced_minor), 0)::float8 as "invoicedMinor",
              coalesce(sum(f.invoiced_minor - f.spent_minor), 0)::float8 as "marginMinor",
              case when sum(f.invoiced_minor) > 0 then round(sum(f.invoiced_minor - f.spent_minor)::numeric * 100 / sum(f.invoiced_minor))::int end as "marginPct"
         from project p join project_finance f on f.project_id = p.id where p.org_id = $1 and p.archived_at is null`,
      [actor.orgId]);
    const groups = await tx.query<{ kind: 'category' | 'site' | 'supplier'; key: string; totalMinor: number }>(
      `select 'category' as kind, e.category as key, sum(e.amount_minor)::float8 as "totalMinor" from expense e where e.org_id = $1 group by e.category
       union all
       select 'site', p.code, sum(e.amount_minor)::float8 from expense e join project p on p.id = e.project_id where e.org_id = $1 group by p.code
       union all
       select 'supplier', coalesce(e.supplier, ''), sum(e.amount_minor)::float8 from expense e where e.org_id = $1 group by coalesce(e.supplier, '')`,
      [actor.orgId]);
    const shares = await tx.query<{ key: string; pct: number }>(
      `select category as key, round(sum(amount_minor)::numeric * 100 / nullif(sum(sum(amount_minor)) over (), 0))::int as pct
         from expense where org_id = $1 group by category`, [actor.orgId]);
    const by = (kind: string) => Object.fromEntries(groups.rows.filter((row) => row.kind === kind).map((row) => [row.key, Number(row.totalMinor)]));
    return {
      ...totals.rows[0]!, byCategory: by('category'), bySite: by('site'), bySupplier: by('supplier'),
      categoryPct: Object.fromEntries(shares.rows.map((row) => [row.key, row.pct])) as Record<string, number>,
    };
  });
}

/** Profitability per segment (project type). */
export async function marginBySegment(db: Db, actor: Actor) {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query(
      `select coalesce(t.name, '—') as segment, count(*)::int as projects,
              sum(f.invoiced_minor)::bigint as "invoicedMinor", sum(f.spent_minor)::bigint as "spentMinor",
              (sum(f.invoiced_minor) - sum(f.spent_minor))::bigint as "marginMinor",
              case when sum(f.invoiced_minor) > 0
                   then round((sum(f.invoiced_minor) - sum(f.spent_minor))::numeric * 100 / sum(f.invoiced_minor))::int end
                as "marginPct"
         from project p join project_finance f on f.project_id = p.id left join project_type t on t.id = p.type_id
        where p.org_id = $1 and p.archived_at is null
        group by t.name order by "marginMinor" desc nulls last`,
      [actor.orgId],
    );
    return rows as { segment: string; projects: number; invoicedMinor: number; spentMinor: number; marginMinor: number; marginPct: number | null }[];
  });
}
