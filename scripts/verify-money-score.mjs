// Quick checks for the Money pillar (src/lib/money-score.ts).
// Run: node --no-warnings scripts/verify-money-score.mjs [path/to/fixture.json]
// Needs Node 22.18+ (runs the .ts file with built-in type stripping).
// With no argument it uses the synthetic data below. A fixture JSON may hold
// { expenses, income, emergencyFund, savingsGoals, liabilities } to check real data
// (keep real data out of the repo).
import { readFileSync } from 'node:fs';
import { scoreMoney } from '../src/lib/money-score.ts';

const TODAY = '2026-12-20';
let n = 0;
const e = (date, amount, category, type = 'need', extra = {}) => ({
  id: `e${++n}`, date, amount, category, type, items: [{ type: '', totalPrice: amount }], ...extra,
});

// Synthetic data: Oct-Dec 2026, no income except a 700 sale. Gap 2026-10-25..31 on purpose.
const synthetic = {
  income: [{ id: 'i1', date: '2026-11-29', amount: 700, source: 'sale' }],
  emergencyFund: { targetAmount: 300000, monthlyExpenses: 15000, contributions: [{ id: 'c1', date: '2026-11-29', amount: 300000 }] },
  savingsGoals: [{ id: 'g1', startDate: '2026-11-29', targetDate: '2027-11-29', targetAmount: 100000, initialAmount: 100000, contributions: [] }],
  liabilities: [],
  expenses: [
    e('2026-10-01', 1200, 'Groceries'), e('2026-10-03', 400, 'Eating out'), e('2026-10-06', 600, 'Fuel'),
    e('2026-10-09', 1500, 'Online orders', 'want'), e('2026-10-12', 900, 'Medical'), e('2026-10-15', 50000, '3D printing'),
    e('2026-10-18', 14000, 'Appliances', 'want'), e('2026-10-20', 2000, 'Bills & recharge'), e('2026-10-24', 700, 'Groceries'),
    e('2026-11-02', 1000, 'Groceries'), e('2026-11-04', 399, 'Subscriptions'), e('2026-11-06', 600, 'Fuel'),
    e('2026-11-09', 2500, 'Clothing & beauty', 'want'), e('2026-11-12', 1500, 'Medical'), e('2026-11-15', 1800, 'Online orders', 'want'),
    e('2026-11-18', 450, 'Eating out'), e('2026-11-21', 900, 'Groceries'), e('2026-11-23', 400, 'Eating out'),
    e('2026-11-26', 25000, 'Lent money (Gurmeet)'), e('2026-11-28', 600, 'Fuel'), e('2026-11-30', 300, 'Medical'),
    e('2026-12-02', 1000, 'Groceries'), e('2026-12-02', 400, 'Eating out'), e('2026-12-02', 1500, 'Online orders', 'want'),
    e('2026-12-02', 1000, 'Medical'), e('2026-12-04', 2200, 'Subscriptions'), e('2026-12-07', 500, 'Fuel'),
    e('2026-12-09', 300, 'Eating out'), e('2026-12-11', 800, 'Groceries'), e('2026-12-14', 1200, 'Clothing & beauty', 'want'),
    e('2026-12-15', 2500, 'Medical'), e('2026-12-16', 500, 'Fuel'), e('2026-12-17', 46571, 'Insurance'),
    e('2026-12-18', 400, 'Eating out'),
    // Invalid rows must be skipped, not crash.
    { id: 'bad1', date: '', amount: 500, category: 'Groceries' }, { id: 'bad2', date: '2026-12-03', amount: 'abc', category: 'Groceries' },
  ],
};

const fixturePath = process.argv[2];
const base = fixturePath ? JSON.parse(readFileSync(fixturePath, 'utf8')) : synthetic;
const withBudget = (data, monthlyBudget) => ({ ...data, budget: { monthlyBudget, subscriptionCap: 3000 } });
const r1 = (x) => (x === null ? 'null' : Math.round(x * 10) / 10);
const show = (label, res) => {
  console.log(`\n${label}`);
  console.log(`  Money = ${r1(res.score)}  |  ${res.detail}`);
  console.log('  sub:', Object.fromEntries(Object.entries(res.sub).map(([k, v]) => [k, r1(v)])));
};
const check = (name, ok) => { console.log(`  ${ok ? 'PASS' : 'FAIL'}: ${name}`); if (!ok) process.exitCode = 1; };

console.log(`Data: ${fixturePath ? fixturePath : 'synthetic'} · today ${TODAY}`);
const DEC = { start: '2026-12-01', end: '2026-12-31' };
const NOV = { start: '2026-11-01', end: '2026-11-30' };

// a) December, no income, budget 20000
const a = scoreMoney(withBudget(base, 20000), DEC, TODAY);
show('a) Dec 2026, no income, budget 20000', a);
check('Money between 85 and 95', a.score !== null && a.score >= 85 && a.score <= 95);
check('savings metric not used', a.sub.savings === null);
check('detail does not say "No income logged"', !a.detail.includes('No income'));

// b) November: 700 income must not trigger the savings metric
const b = scoreMoney(withBudget(base, 20000), NOV, TODAY);
show('b) Nov 2026, income 700 on 2026-11-29', b);
check('savings metric is null', b.sub.savings === null);

// c) 7-day window and single trend days use the trailing 30 days
const WEEK = { start: '2026-12-14', end: '2026-12-20' };
const big = { ...base, expenses: [...base.expenses, e('2026-12-19', 6000, 'Home & garden', 'want')] };
const c0 = scoreMoney(withBudget(base, 20000), WEEK, TODAY);
const c1 = scoreMoney(withBudget(big, 20000), WEEK, TODAY);
const cDay = scoreMoney(withBudget(big, 20000), { start: '2026-12-19', end: '2026-12-19' }, TODAY);
show('c) 7D 2026-12-14..20, before a ₹6,000 purchase', c0);
show('c) 7D 2026-12-14..20, with a ₹6,000 purchase on 12-19', c1);
show('c) single trend day 2026-12-19, with the purchase', cDay);
const weekLiving = (data) => data.expenses.filter(x => x.date >= WEEK.start && x.date <= WEEK.end && !['Insurance'].includes(x.category)).reduce((s, x) => s + x.amount, 0);
const naive = (spend) => { const allowed = 20000 * 7 / 30.4375; const ratio = spend / allowed; return ratio <= 1 ? 100 : Math.max(0, 100 - (ratio - 1) / 0.5 * 100); };
console.log(`  (for comparison, a naive 7-day allowance would score ${r1(naive(weekLiving(base)))} before and ${r1(naive(weekLiving(big)))} after)`);
check('budget detail says last 30 days', c1.detail.includes('last 30 days'));
check('7D budget score with the purchase is not 0', c1.sub.budget !== null && c1.sub.budget > 0);
check('7D budget score with the purchase is not 100', c1.sub.budget < 100);
check('single day with the purchase is neither 0 nor 100', cDay.sub.budget > 0 && cDay.sub.budget < 100);

// d) A period with no expense entries
if (!fixturePath) {
  const d = scoreMoney(withBudget(base, 20000), { start: '2026-10-25', end: '2026-10-31' }, TODAY);
  show('d) 2026-10-25..31, no expense entries', d);
  check('Money is null', d.score === null);
}
const dEarly = scoreMoney(withBudget(base, 20000), { start: '2026-09-01', end: '2026-09-30' }, TODAY);
show('d) Sep 2026, before tracking start', dEarly);
check('Money is null', dEarly.score === null);

// e) Insurance 46571 in December must not change the budget score
const noIns = { ...base, expenses: base.expenses.filter(x => !(x.category === 'Insurance' && x.date >= DEC.start)) };
const e1 = scoreMoney(withBudget(noIns, 20000), DEC, TODAY);
console.log(`\ne) Dec budget score with insurance ${r1(a.sub.budget)}, without ${r1(e1.sub.budget)}`);
check('budget score unchanged', a.sub.budget === e1.sub.budget);

// Fallback: no finances_budget saved, emergency fund monthlyExpenses is used
const f = scoreMoney({ ...base, budget: null }, DEC, TODAY);
show('extra) Dec 2026 with no budget saved (emergency fund fallback)', f);
check('budget sub-score still computed', f.sub.budget !== null);
