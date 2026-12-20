/* eslint-disable @typescript-eslint/no-explicit-any -- reads loosely-typed JSON from several finance stores */

/**
 * Money pillar of the Life Growth Index (v2).
 *
 * Works without income: the score is built from how well spending stays
 * inside a monthly budget, plus a savings-rate metric that only joins in when
 * real income was logged. Pure functions only: nothing here writes or mutates
 * stored data. This file has no runtime imports so it can be tested with plain
 * `node` (see scripts/verify-money-score.ts).
 */

// ---------------------------------------------------------------------------
// Definitions. Edit these lists to change what counts as living spend.
// Category names must match the expense `category` field exactly.
// ---------------------------------------------------------------------------

/** Money moving between people or accounts, not spending. Excluded from everything, including the savings rate. */
export const MONEY_MOVEMENT = ['Cash withdrawal', 'Lent money (Gurmeet)', 'Family transfer'];

/**
 * Not day-to-day living cost: money movement, debt repayment, insurance,
 * saving/investing and business costs.
 * 'Hardware & materials' and 'Photography services' are guesses (business
 * costs); remove them if they are personal spending.
 */
export const NON_LIVING = [
  ...MONEY_MOVEMENT,
  'Loan or limit repayment',
  'Insurance',
  'investment',
  'savings',
  'Business: crochet',
  '3D printing',
  'Hardware & materials',
  'Photography services',
];

/** Big one-off purchases. Any entry with `oneOff: true` is treated the same way. */
export const ONE_OFF = ['Appliances', 'Mobile & electronics'];

/** Category whose spend is checked against the subscription cap. */
export const SUBSCRIPTIONS_CATEGORY = 'Subscriptions';

/** Subscription cap (₹ a month) when the budget has none set. */
export const DEFAULT_SUBSCRIPTION_CAP = 3000;

/** Spending data before this date is not trusted; periods starting earlier score null. */
export const MONEY_TRACKING_START = '2026-10-01';

/** Average days in a month, to turn a monthly budget into a period allowance. */
export const DAYS_PER_MONTH = 30.4375;

/** Periods shorter than this are judged on the trailing 30 days instead. */
const MIN_BUDGET_PERIOD_DAYS = 28;
/** A month still in progress (1st to today) is judged month-to-date once this many days have passed. */
const MIN_MONTH_TO_DATE_DAYS = 14;

/** Weights when income is meaningful (savings rate is scored). */
const WEIGHTS_WITH_INCOME = { savings: 30, budget: 25, needsWants: 15, logging: 10, subscriptions: 5, runway: 10, goalsDebt: 5 };
/** Weights when there is no meaningful income. */
const WEIGHTS_NO_INCOME = { savings: 0, budget: 40, needsWants: 20, logging: 15, subscriptions: 10, runway: 10, goalsDebt: 5 };

// ---------------------------------------------------------------------------

export interface MoneyBudget { monthlyBudget?: number; subscriptionCap?: number }

export interface MoneyInputs {
  expenses: any[];
  income: any[];
  /** finances_budget */
  budget?: MoneyBudget | null;
  /** finances_emergency_fund: { targetAmount, contributions[{amount}], monthlyExpenses } */
  emergencyFund?: any;
  /** finances_goals */
  savingsGoals?: any[];
  /** finances_liabilities */
  liabilities?: any[];
}

export interface MoneySubScores {
  budget: number | null;
  needsWants: number | null;
  logging: number | null;
  subscriptions: number | null;
  runway: number | null;
  goalsDebt: number | null;
  savings: number | null;
}

export interface MoneyResult {
  score: number | null;
  detail: string;
  sub: MoneySubScores;
}

interface Row { date: string; amount: number; category: string; raw: any }

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const toUTC = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const addDays = (s: string, n: number) => new Date(toUTC(s) + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / 86400000) + 1;
const num = (v: any) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);

/** Valid rows only: a YYYY-MM-DD date and a finite, positive amount. */
function cleanRows(list: any[] | undefined): Row[] {
  const out: Row[] = [];
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || typeof r !== 'object') continue;
    const date = String(r.date ?? '').slice(0, 10);
    const amount = num(r.amount);
    if (!isDay(date) || !Number.isFinite(amount) || amount <= 0) continue;
    out.push({ date, amount, category: String(r.category ?? ''), raw: r });
  }
  return out;
}

const isLiving = (r: Row) => !NON_LIVING.includes(r.category) && !ONE_OFF.includes(r.category) && r.raw.oneOff !== true;

/** The part of an entry that is a 'want'. Item types are often blank, so fall back to the entry's own type. */
function wantPart(r: Row): number {
  const items = Array.isArray(r.raw.items) ? r.raw.items : [];
  const itemTotal = items.reduce((s: number, it: any) => s + (Number(it?.totalPrice) || 0), 0);
  if (items.length && itemTotal > 0) {
    const wants = items.reduce((s: number, it: any) => s + ((it?.type || r.raw.type) === 'want' ? Number(it?.totalPrice) || 0 : 0), 0);
    return r.amount * (wants / itemTotal);
  }
  return r.raw.type === 'want' ? r.amount : 0;
}

const sum = (rows: Row[]) => rows.reduce((s, r) => s + r.amount, 0);
const within = (rows: Row[], start: string, end: string) => rows.filter(r => r.date >= start && r.date <= end);
const overCap = (ratio: number) => (ratio <= 1 ? 100 : clamp(100 - ((ratio - 1) / 0.5) * 100));

/** ₹ amount in short form: ₹950, ₹13.6k, ₹2.4L */
export function formatINR(n: number): string {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${Math.round(n)}`;
}

/** Goals that are behind/ahead of a straight-line pace, and debts paid down. Null when unsure. */
function goalsDebtScore(goals: any[] | undefined, liabilities: any[] | undefined, today: string): number | null {
  const scores: number[] = [];
  for (const g of Array.isArray(goals) ? goals : []) {
    if (!g || typeof g !== 'object') continue;
    const target = num(g.targetAmount);
    const initial = num(g.initialAmount) || 0;
    const contributions = Array.isArray(g.contributions) ? g.contributions : [];
    const start = String(g.startDate ?? '').slice(0, 10);
    const end = String(g.targetDate ?? '').slice(0, 10);
    if (!Number.isFinite(target) || target <= 0 || !isDay(start) || !isDay(end) || end <= start) continue;
    // Already complete when created and never touched: nothing to track.
    if (initial >= target && contributions.length === 0) continue;
    const needed = target - initial;
    if (needed <= 0) { scores.push(100); continue; }
    const asOf = today < end ? today : end;
    // Too early to judge pace (under a week in).
    if (daysBetween(start, asOf) < 7) continue;
    const expected = (daysBetween(start, asOf) - 1) / (daysBetween(start, end) - 1);
    const gained = contributions.reduce((s: number, c: any) => s + (Number(c?.amount) || 0), 0);
    scores.push(clamp((gained / needed / expected) * 100));
  }
  // Liabilities only store total and remaining (see calculateLiabilityBalance in finances.ts,
  // which returns remainingBalance), with no start date, so score the share paid down.
  for (const l of Array.isArray(liabilities) ? liabilities : []) {
    if (!l || typeof l !== 'object') continue;
    const total = num(l.totalAmount);
    const remaining = num(l.remainingBalance);
    if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(remaining) || remaining < 0 || remaining > total) continue;
    const logs = Array.isArray(l.paymentLogs) ? l.paymentLogs : [];
    // A loan that was just added and has no payments yet tells us nothing.
    if (remaining === total && logs.length === 0) continue;
    scores.push(clamp(((total - remaining) / total) * 100));
  }
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}

/**
 * Score the Money pillar for an inclusive period (YYYY-MM-DD).
 * `today` is passed in so the result is deterministic in tests.
 */
export function scoreMoney(data: MoneyInputs, period: { start: string; end: string }, today: string): MoneyResult {
  const sub: MoneySubScores = { budget: null, needsWants: null, logging: null, subscriptions: null, runway: null, goalsDebt: null, savings: null };
  const empty = (detail: string): MoneyResult => ({ score: null, detail, sub });

  const start = period.start;
  const end = period.end > today ? today : period.end;
  if (!isDay(start) || !isDay(end) || end < start) return empty('No expenses logged');
  if (start < MONEY_TRACKING_START) return empty('Money tracking starts Oct 2026');

  const all = cleanRows(data.expenses);
  const inPeriod = within(all, start, end);
  if (!inPeriod.length) return empty('No expenses logged');

  const days = daysBetween(start, end);
  const firstExpense = all.reduce((m, r) => (r.date < m ? r.date : m), all[0].date);

  // Budget: own key first, then the emergency fund's monthly expenses.
  const ownBudget = num(data.budget?.monthlyBudget);
  const efBudget = num(data.emergencyFund?.monthlyExpenses);
  const budget = Number.isFinite(ownBudget) && ownBudget > 0 ? ownBudget : Number.isFinite(efBudget) && efBudget > 0 ? efBudget : null;

  const living = inPeriod.filter(isLiving);
  const L = sum(living);
  const W = living.reduce((s, r) => s + wantPart(r), 0);

  // 1. Budget adherence
  let spend = L, allowed = 0, trailing = false;
  if (budget !== null && end >= firstExpense) {
    // The current month (1st to today) counts as a month once it is half over, so
    // "Spent X of Y budget" reads month-to-date; earlier than that it is too noisy.
    const monthToDate = start.endsWith('-01') && end === today && days >= MIN_MONTH_TO_DATE_DAYS;
    if (days >= MIN_BUDGET_PERIOD_DAYS || monthToDate) {
      allowed = (budget * days) / DAYS_PER_MONTH;
    } else {
      trailing = true;
      spend = sum(within(all, addDays(end, -29), end).filter(isLiving));
      allowed = budget;
    }
    sub.budget = overCap(spend / allowed);
  }

  // 2. Needs / wants balance
  if (L >= 1000 && living.length >= 3) {
    const share = W / L;
    sub.needsWants = share <= 0.3 ? 100 : clamp(100 - ((share - 0.3) / 0.3) * 100);
  }

  // 3. Logging consistency
  const logStart = start > firstExpense ? start : firstExpense;
  const logDays = logStart <= end ? daysBetween(logStart, end) : 0;
  const loggedDays = new Set(within(all, logStart, end).map(r => r.date)).size;
  if (logDays >= 7) sub.logging = clamp((loggedDays / logDays / 0.7) * 100);

  // 4. Subscriptions under cap (read from expense category; the subscriptions key is incomplete)
  const subSpend = sum(inPeriod.filter(r => r.category === SUBSCRIPTIONS_CATEGORY));
  if (subSpend > 0) {
    const capSetting = num(data.budget?.subscriptionCap);
    const cap = Number.isFinite(capSetting) && capSetting > 0 ? capSetting : DEFAULT_SUBSCRIPTION_CAP;
    sub.subscriptions = overCap(subSpend / ((cap * days) / DAYS_PER_MONTH));
  }

  // 5. Runway (not period-dependent)
  const efContribs = Array.isArray(data.emergencyFund?.contributions) ? data.emergencyFund.contributions : [];
  const saved = efContribs.reduce((s: number, c: any) => s + (Number(c?.amount) || 0), 0);
  const months = budget !== null ? saved / budget : null;
  if (months !== null) sub.runway = clamp((months / 6) * 100);

  // 6. Goals / debt progress
  sub.goalsDebt = goalsDebtScore(data.savingsGoals, data.liabilities, today);

  // 7. Savings rate, only when income is meaningful (a few hundred rupees is ignored)
  const income = sum(within(cleanRows(data.income), start, end));
  if (budget !== null && income > 0 && income >= 0.5 * ((budget * days) / DAYS_PER_MONTH)) {
    const expenses = sum(inPeriod.filter(r => !MONEY_MOVEMENT.includes(r.category)));
    sub.savings = clamp(((income - expenses) / income / 0.4) * 100);
  }

  const weights = sub.savings !== null ? WEIGHTS_WITH_INCOME : WEIGHTS_NO_INCOME;
  let total = 0, weightSum = 0;
  for (const k of Object.keys(weights) as (keyof MoneySubScores)[]) {
    const v = sub[k];
    if (v === null || weights[k] === 0) continue;
    total += v * weights[k];
    weightSum += weights[k];
  }
  const score = weightSum ? total / weightSum : null;

  const parts: string[] = [];
  if (sub.savings !== null) parts.push(`Saved ${Math.round(((income - sum(inPeriod.filter(r => !MONEY_MOVEMENT.includes(r.category)))) / income) * 100)}% of income`);
  if (sub.budget !== null) parts.push(`Spent ${formatINR(spend)} of ${formatINR(allowed)} budget${trailing ? ' (last 30 days)' : ''}`);
  else parts.push(`Spent ${formatINR(L)} on living${budget === null ? ' · set a budget' : ''}`);
  if (sub.needsWants !== null) parts.push(`wants ${Math.round((W / L) * 100)}%`);
  if (sub.logging !== null) parts.push(`logged ${loggedDays}/${logDays} days`);

  return { score, detail: parts.join(' · '), sub };
}
