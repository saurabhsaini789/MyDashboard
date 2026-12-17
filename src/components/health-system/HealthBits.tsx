"use client";

import React from 'react';
import s from './health.module.css';
import {
  SOURCE_LABELS,
  describeDays,
  formatDay,
  getDaysSinceChecked,
  getDaysUntilUseBy,
  getOpenedUseBy,
  getStockLevel,
  getStockState,
  getUseByDate,
  isExpiryNotSet,
  isMissingText,
  needsOpenedShelfLife,
  todayISO,
  type HealthEntry,
  type StockState,
} from '@/lib/health';
import type { HealthItem } from '@/hooks/useHealthItems';

export const STATE_LABELS: Record<StockState, string> = {
  STOCKED: 'Stocked',
  LOW: 'Low',
  EMPTY: 'Empty',
  UNCHECKED: 'Not checked yet',
};

/** Capsule-shaped status badge. Low is half green, half red. */
export function StateBadge({ state }: { state: StockState }) {
  if (state === 'LOW') {
    return (
      <span className={`${s.capsule} ${s.capLow}`} aria-label="Status: Low">
        <span>Lo</span>
        <span>w</span>
      </span>
    );
  }
  const cls = state === 'STOCKED' ? s.capStocked : state === 'EMPTY' ? s.capEmpty : s.capUnchecked;
  return (
    <span className={`${s.capsule} ${cls}`} aria-label={`Status: ${STATE_LABELS[state]}`}>
      <span>{STATE_LABELS[state]}</span>
    </span>
  );
}

/** Tear-off tag showing the use-by date (earlier of printed expiry and opened use-by). */
export function ExpiryTag({ item, today = todayISO() }: { item: HealthItem; today?: string }) {
  const useBy = getUseByDate(item);
  const days = getDaysUntilUseBy(item, today);
  if (!useBy || days === null) {
    return <span className={`${s.tag} ${s.tagNotSet}`}>Expiry not set</span>;
  }
  const opened = getOpenedUseBy(item);
  const prefix = opened && opened.getTime() === useBy.getTime() ? 'Use by' : 'Exp';
  if (days < 0) {
    return <span className={`${s.tag} ${s.tagExpired}`}>Expired {formatDay(useBy)}</span>;
  }
  if (days <= 60) {
    return <span className={`${s.tag} ${s.tagSoon}`}>{prefix} {formatDay(useBy)} · {describeDays(days)}</span>;
  }
  return <span className={s.tag}>{prefix} {formatDay(useBy)}</span>;
}

export function levelWords(item: HealthItem): string {
  return getStockLevel(item) ?? 'Not checked yet';
}

export function checkedWords(item: HealthItem, today = todayISO()): string {
  const days = getDaysSinceChecked(item, today);
  if (days === null) return 'No check date yet';
  if (days <= 0) return 'Checked today';
  return `Checked ${days} day${days === 1 ? '' : 's'} ago`;
}

const TAKEN_FORMS = ['tablet', 'capsule', 'syrup', 'drops', 'sachet'];
const APPLIED_FORMS = ['cream', 'ointment', 'gel', 'spray', 'liquid'];

/** False for devices and supplies, which have no dose. */
export const hasDoseLines = (item: HealthItem): boolean =>
  [...TAKEN_FORMS, ...APPLIED_FORMS].includes(item.form ?? 'tablet');

/**
 * Dose lines from the item, or "fill from the box" when empty. Never guessed.
 * Medicines you take get dose / max per day / gap; things you apply get
 * "how to use"; devices and supplies get none.
 */
export function DoseLines({ item }: { item: HealthItem }) {
  const form = item.form ?? 'tablet';
  let lines: [string, string | undefined][];
  if (TAKEN_FORMS.includes(form)) {
    lines = [['Dose', item.dose], ['Max per day', item.maxPerDay], ['Gap between doses', item.doseGap]];
  } else if (APPLIED_FORMS.includes(form)) {
    lines = [['How to use', item.dose]];
  } else {
    return null;
  }
  return (
    <div className={s.rxDose}>
      {lines.map(([label, value]) => (
        <div key={label}>
          {label}: {isMissingText(value) ? <span className={s.fillFromBox}>fill from the box</span> : value}
        </div>
      ))}
    </div>
  );
}

/** One compact line used in "This month" and the guide. */
export function ItemRow({
  entry,
  today = todayISO(),
  showSource = true,
  extra,
}: {
  entry: HealthEntry<HealthItem>;
  today?: string;
  showSource?: boolean;
  extra?: React.ReactNode;
}) {
  const { item } = entry;
  const opened = needsOpenedShelfLife(item);
  return (
    <li className={s.row}>
      <div>
        <div className={s.rowName}>{item.itemName}</div>
        <div className={s.rowMeta}>
          {showSource ? SOURCE_LABELS[entry.source] : item.purpose}
          {opened ? ' · opened, add "use within" days from the label' : ''}
        </div>
      </div>
      <div className={s.rowRight}>
        {extra}
        {!isExpiryNotSet(item.expiryDate) || item.openedOn ? <ExpiryTag item={item} today={today} /> : null}
        <StateBadge state={getStockState(item)} />
      </div>
    </li>
  );
}
