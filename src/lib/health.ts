/**
 * Shared rules for Health items (MEDICINE_INVENTORY, FIRST_AID_HOME,
 * TRAVEL_MEDICAL_KIT, SUPPLEMENTS). The Health page, System Pulse and the
 * Growth score all read items through these helpers so they agree.
 *
 * Every field these helpers read is optional except quantity/targetQuantity/
 * expiryDate, so items written before 2026-12-17 still work.
 */
import type { ItemForm, StockLevel, StockFields } from '@/types/health-system';

/** Placeholder expiry used by seeded items. Means "not set", not a real date. */
export const EXPIRY_NOT_SET = '2030-12-31';

export const STOCK_LEVELS: StockLevel[] = ['Full', 'Half', 'Low', 'Out'];

export const ITEM_FORMS: ItemForm[] = [
  'tablet', 'capsule', 'syrup', 'drops', 'cream', 'ointment', 'gel',
  'spray', 'liquid', 'sachet', 'device', 'supply',
];

/** Forms that go off sooner once opened, so "opened on" applies. */
export const OPENABLE_FORMS: ItemForm[] = ['syrup', 'drops', 'cream', 'ointment', 'gel'];

/** Forms drawn as a blister pack; the rest are drawn as a bottle or box. */
export const BLISTER_FORMS: ItemForm[] = ['tablet', 'capsule'];

export const EXPIRING_SOON_DAYS = 60;
export const CHECK_EVERY_DAYS = 30;

/** Three display states, plus "not checked yet" for items nobody has looked at. */
export type StockState = 'STOCKED' | 'LOW' | 'EMPTY' | 'UNCHECKED';

export interface HealthItemLike extends StockFields {
  quantity?: number | string;
  targetQuantity?: number | string;
  expiryDate?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today as YYYY-MM-DD in the device's local time (same as the rest of the app). */
export const todayISO = (now: Date = new Date()): string => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/** Parses YYYY-MM-DD (or a longer ISO string) to a local-midnight Date. Null if empty or invalid. */
export const parseDay = (value?: string | null): Date | null => {
  if (!value || typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Whole days from `from` to `to` (negative if `to` is in the past). */
export const daysBetween = (from: Date, to: Date): number =>
  Math.round((to.getTime() - from.getTime()) / DAY_MS);

const toDay = (iso: string): Date => parseDay(iso) as Date;

/** True for a blank expiry or the 2030-12-31 placeholder. */
export const isExpiryNotSet = (expiryDate?: string): boolean => {
  const date = parseDay(expiryDate);
  return !date || (expiryDate ?? '').startsWith(EXPIRY_NOT_SET);
};

/** Printed expiry date, or null when it is not set. */
export const getExpiryDate = (item: HealthItemLike): Date | null =>
  isExpiryNotSet(item.expiryDate) ? null : parseDay(item.expiryDate);

/** Date the item stops being usable once opened, or null if it isn't opened or the label value is missing. */
export const getOpenedUseBy = (item: HealthItemLike): Date | null => {
  const opened = parseDay(item.openedOn);
  const days = Number(item.useWithinDaysAfterOpening);
  if (!opened || !Number.isFinite(days) || days <= 0) return null;
  return new Date(opened.getFullYear(), opened.getMonth(), opened.getDate() + days);
};

/** The earlier of the printed expiry and the opened use-by date. */
export const getUseByDate = (item: HealthItemLike): Date | null => {
  const dates = [getExpiryDate(item), getOpenedUseBy(item)].filter((d): d is Date => d !== null);
  if (!dates.length) return null;
  return dates.reduce((a, b) => (a < b ? a : b));
};

/** Days until the use-by date (negative = already past). Null when no date is known. */
export const getDaysUntilUseBy = (item: HealthItemLike, today: string = todayISO()): number | null => {
  const useBy = getUseByDate(item);
  return useBy ? daysBetween(toDay(today), useBy) : null;
};

export const isExpired = (item: HealthItemLike, today: string = todayISO()): boolean => {
  const days = getDaysUntilUseBy(item, today);
  return days !== null && days < 0;
};

export const isExpiringSoon = (
  item: HealthItemLike,
  today: string = todayISO(),
  withinDays: number = EXPIRING_SOON_DAYS,
): boolean => {
  const days = getDaysUntilUseBy(item, today);
  return days !== null && days >= 0 && days <= withinDays;
};

/** True when the item is opened but the label's "use within N days" is still missing. */
export const needsOpenedShelfLife = (item: HealthItemLike): boolean =>
  !!parseDay(item.openedOn) && !(Number(item.useWithinDaysAfterOpening) > 0);

const isStockLevel = (value: unknown): value is StockLevel =>
  typeof value === 'string' && (STOCK_LEVELS as string[]).includes(value);

/**
 * Has anyone actually looked at this item? Seeded placeholders (quantity 0,
 * no stockLevel, no lastChecked) haven't been, so they must not count as "missing".
 */
export const isChecked = (item: HealthItemLike): boolean =>
  !!parseDay(item.lastChecked) || isStockLevel(item.stockLevel) || Number(item.quantity) > 0;

/**
 * Stock level of an item. `stockLevel` wins when set; otherwise it is worked
 * out from quantity/targetQuantity. Null means "not checked yet".
 */
export const getStockLevel = (item: HealthItemLike): StockLevel | null => {
  if (isStockLevel(item.stockLevel)) return item.stockLevel;
  if (!isChecked(item)) return null;
  const qty = Math.max(0, Number(item.quantity) || 0);
  const target = Math.max(1, Number(item.targetQuantity) || 1);
  if (qty <= 0) return 'Out';
  if (qty >= target) return 'Full';
  if (qty * 2 >= target) return 'Half';
  return 'Low';
};

export const getStockState = (item: HealthItemLike): StockState => {
  switch (getStockLevel(item)) {
    case 'Full':
    case 'Half':
      return 'STOCKED';
    case 'Low':
      return 'LOW';
    case 'Out':
      return 'EMPTY';
    default:
      return 'UNCHECKED';
  }
};

/**
 * Quantity that matches a stock level, so older code that reads quantity
 * keeps working when only stockLevel is written.
 */
export const quantityForLevel = (level: StockLevel, targetQuantity?: number | string): number => {
  const target = Math.max(1, Number(targetQuantity) || 1);
  switch (level) {
    case 'Full':
      return target;
    case 'Half':
      return Math.max(1, Math.ceil(target / 2));
    case 'Low':
      return 1;
    case 'Out':
      return 0;
  }
};

/** Days since the item was last checked, or null if never. */
export const getDaysSinceChecked = (item: HealthItemLike, today: string = todayISO()): number | null => {
  const checked = parseDay(item.lastChecked);
  return checked ? daysBetween(checked, toDay(today)) : null;
};

/** Never checked, or last checked 30+ days ago. */
export const isCheckDue = (item: HealthItemLike, today: string = todayISO()): boolean => {
  const days = getDaysSinceChecked(item, today);
  return days === null || days >= CHECK_EVERY_DAYS;
};

/** Blank or placeholder text such as "TBD" or "Unassigned". */
export const isMissingText = (value?: string | null): boolean =>
  !value || /^\s*(tbd|unassigned|n\/?a|none|-+|\?+)?\s*$/i.test(value);

/** True for items that sit on the "openable" list (syrup, drops, cream, ointment, gel). */
export const isOpenable = (item: HealthItemLike): boolean =>
  !!item.form && OPENABLE_FORMS.includes(item.form);

/* =========================================================================
 * Collections, summaries and the "This month" panel
 * ========================================================================= */

export type HealthSource = 'home' | 'medicine' | 'travel' | 'supplements';

export const SOURCE_LABELS: Record<HealthSource, string> = {
  home: 'First Aid - Home',
  medicine: 'Medicine Inventory',
  travel: 'Carry / Travel Kit',
  supplements: 'Supplements',
};

export interface HealthEntry<T extends HealthItemLike = HealthItemLike & { id?: string; itemName?: string }> {
  item: T;
  source: HealthSource;
  key: string;
}

/** Flattens the per-key lists into one list that remembers where each item came from. */
export const toEntries = <T extends HealthItemLike & { id?: string }>(
  lists: Partial<Record<HealthSource, T[] | null | undefined>>,
): HealthEntry<T>[] =>
  (Object.keys(lists) as HealthSource[]).flatMap(source =>
    (Array.isArray(lists[source]) ? (lists[source] as T[]) : []).map((item, index) => ({
      item,
      source,
      key: `${source}:${item.id ?? index}`,
    })),
  );

/** Counted towards readiness: someone has checked it, or it has a real date that has passed. */
export const isCounted = (item: HealthItemLike, today: string = todayISO()): boolean =>
  isChecked(item) || isExpired(item, today);

/** Ready = checked, stocked (Full or Half) and not past its use-by date. */
export const isReady = (item: HealthItemLike, today: string = todayISO()): boolean =>
  getStockState(item) === 'STOCKED' && !isExpired(item, today);

export interface HealthSummary {
  total: number;
  checked: number;
  unchecked: number;
  stocked: number;
  low: number;
  empty: number;
  expired: number;
  expiringSoon: number;
  ready: number;
  /** 0-100, or null when nothing has been checked yet. */
  readiness: number | null;
}

export const summarize = (items: HealthItemLike[], today: string = todayISO()): HealthSummary => {
  const s: HealthSummary = {
    total: items.length, checked: 0, unchecked: 0, stocked: 0, low: 0, empty: 0,
    expired: 0, expiringSoon: 0, ready: 0, readiness: null,
  };
  let counted = 0;
  for (const item of items) {
    const state = getStockState(item);
    if (state === 'UNCHECKED') s.unchecked++;
    else s.checked++;
    if (state === 'STOCKED') s.stocked++;
    if (state === 'LOW') s.low++;
    if (state === 'EMPTY') s.empty++;
    if (isExpired(item, today)) s.expired++;
    else if (isExpiringSoon(item, today)) s.expiringSoon++;
    if (isCounted(item, today)) counted++;
    if (isReady(item, today)) s.ready++;
  }
  s.readiness = counted > 0 ? Math.round((s.ready / counted) * 100) : null;
  return s;
};

/* ---------- Seasonal prompts (India seasons) ---------- */

export interface SeasonalNeed {
  label: string;
  matches: (item: HealthItemLike & { itemName?: string; symptoms?: string[] }) => boolean;
}

export interface SeasonalPrompt {
  id: 'summer' | 'monsoon' | 'winter';
  title: string;
  /** Months (0 = January) in which the prompt shows. */
  months: number[];
  needs: SeasonalNeed[];
}

const nameHas = (pattern: RegExp) => (item: { itemName?: string }) => pattern.test(item.itemName ?? '');
const hasSymptom = (symptom: string) => (item: { symptoms?: string[] }) =>
  Array.isArray(item.symptoms) && item.symptoms.includes(symptom);

export const SEASONAL_PROMPTS: SeasonalPrompt[] = [
  {
    id: 'summer', title: 'Before summer', months: [1, 2],
    needs: [
      { label: 'ORS sachets', matches: nameHas(/\bORS\b/i) },
      { label: 'Sunscreen', matches: nameHas(/sunscreen/i) },
    ],
  },
  {
    id: 'monsoon', title: 'Before monsoon', months: [4, 5],
    needs: [
      { label: 'Mosquito repellent', matches: nameHas(/mosquito|repellent/i) },
      { label: 'ORS sachets', matches: nameHas(/\bORS\b/i) },
      { label: 'Anti-diarrhoeal', matches: nameHas(/anti-?diarrh/i) },
      { label: 'Antiseptic', matches: nameHas(/antiseptic|betadine|povidone|dettol|savlon/i) },
    ],
  },
  {
    id: 'winter', title: 'Before winter', months: [9, 10],
    needs: [
      { label: 'Cold medicine', matches: hasSymptom('cold') },
      { label: 'Cough medicine', matches: hasSymptom('cough') },
      { label: 'Antihistamine', matches: nameHas(/antihistamine|cetirizine/i) },
    ],
  },
];

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The prompt for this month, or the next one coming up (with the month it starts). */
export const getSeasonalPrompt = (today: string = todayISO()): { prompt: SeasonalPrompt; active: boolean; startsIn: string } => {
  const month = toDay(today).getMonth();
  const active = SEASONAL_PROMPTS.find(p => p.months.includes(month));
  if (active) return { prompt: active, active: true, startsIn: MONTH_NAMES[month] };
  for (let step = 1; step <= 12; step++) {
    const m = (month + step) % 12;
    const next = SEASONAL_PROMPTS.find(p => p.months[0] === m);
    if (next) return { prompt: next, active: false, startsIn: MONTH_NAMES[m] };
  }
  return { prompt: SEASONAL_PROMPTS[0], active: false, startsIn: MONTH_NAMES[SEASONAL_PROMPTS[0].months[0]] };
};

/* ---------- This month ---------- */

export interface MonthlyActions<T extends HealthItemLike> {
  expired: HealthEntry<T>[];
  expiringSoon: HealthEntry<T>[];
  lowOrOut: HealthEntry<T>[];
  /** Checked before, but 30+ days ago. */
  checkOverdue: HealthEntry<T>[];
  /** Not checked yet: no stock level, no check date and no quantity. */
  neverChecked: HealthEntry<T>[];
  openedNeedsLabel: HealthEntry<T>[];
}

export const getMonthlyActions = <T extends HealthItemLike>(
  entries: HealthEntry<T>[],
  today: string = todayISO(),
): MonthlyActions<T> => {
  const byUseBy = (a: HealthEntry<T>, b: HealthEntry<T>) =>
    (getDaysUntilUseBy(a.item, today) ?? 0) - (getDaysUntilUseBy(b.item, today) ?? 0);
  return {
    expired: entries.filter(e => isExpired(e.item, today)).sort(byUseBy),
    expiringSoon: entries.filter(e => isExpiringSoon(e.item, today)).sort(byUseBy),
    lowOrOut: entries
      .filter(e => ['LOW', 'EMPTY'].includes(getStockState(e.item)))
      .sort((a, b) => (getStockState(a.item) === 'EMPTY' ? 0 : 1) - (getStockState(b.item) === 'EMPTY' ? 0 : 1)),
    checkOverdue: entries.filter(e => getDaysSinceChecked(e.item, today) !== null && isCheckDue(e.item, today)),
    neverChecked: entries.filter(e => getStockState(e.item) === 'UNCHECKED'),
    openedNeedsLabel: entries.filter(e => needsOpenedShelfLife(e.item)),
  };
};

/** "in 12 days", "today", "3 days ago". */
export const describeDays = (days: number): string => {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${Math.abs(days)} days ago`;
};

/** "17 Dec 2026" style, or "" for an empty date. */
export const formatDay = (value?: string | Date | null): string => {
  const date = value instanceof Date ? value : parseDay(value ?? undefined);
  if (!date) return '';
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
};
