"use client";

import React, { useMemo, useState } from 'react';
import s from './health.module.css';
import { ItemCard } from './ItemCard';
import { KitPanel, type KitShape } from './Visuals';
import { getStockState, isExpired, isExpiringSoon, summarize, todayISO, type HealthEntry, type StockState } from '@/lib/health';
import type { HealthItem } from '@/hooks/useHealthItems';

export type StockView = 'home' | 'travel' | 'supplements';
type View = StockView;

export const STOCK_VIEWS: { id: View; label: string; hint: string; shape: KitShape }[] = [
  { id: 'home', label: 'Home', hint: 'First Aid - Home and Medicine Inventory', shape: 'case' },
  { id: 'travel', label: 'Carry / Travel Kit', hint: 'The pouch you carry when you go out or travel', shape: 'pouch' },
  { id: 'supplements', label: 'Supplements', hint: 'Vitamins and other supplements', shape: 'jar' },
];
const VIEWS = STOCK_VIEWS;

export const entriesForView = <T extends { source: string }>(entries: T[], view: View): T[] =>
  entries.filter(e => (view === 'home' ? e.source === 'home' || e.source === 'medicine' : e.source === view));

// Needs attention first: expired, empty, low, expiring soon, not checked, stocked.
const rank = (item: HealthItem, today: string): number => {
  if (isExpired(item, today)) return 0;
  const order: Record<StockState, number> = { EMPTY: 1, LOW: 2, UNCHECKED: 4, STOCKED: 5 };
  const base = order[getStockState(item)];
  return isExpiringSoon(item, today) && base > 3 ? 3 : base;
};

export function StockTab({
  entries,
  today = todayISO(),
  view,
  onViewChange,
}: {
  entries: HealthEntry<HealthItem>[];
  today?: string;
  view: View;
  onViewChange: (view: View) => void;
}) {
  const [category, setCategory] = useState('All');

  const inView = useMemo(() => entriesForView(entries, view), [entries, view]);
  const categories = useMemo(
    () => Array.from(new Set(inView.map(e => e.item.category).filter((c): c is string => !!c))).sort(),
    [inView],
  );
  const shown = useMemo(
    () =>
      inView
        .filter(e => view !== 'home' || category === 'All' || e.item.category === category)
        .sort((a, b) => rank(a.item, today) - rank(b.item, today) || a.item.itemName.localeCompare(b.item.itemName)),
    [inView, view, category, today],
  );
  const summary = summarize(inView.map(e => e.item), today);
  const current = VIEWS.find(v => v.id === view)!;

  return (
    <div>
      <div className={s.subTabs} role="tablist" aria-label="Stock views">
        {VIEWS.map(v => (
          <button
            key={v.id}
            role="tab"
            aria-selected={view === v.id}
            className={`${s.subTab} ${view === v.id ? s.subTabActive : ''}`}
            onClick={() => { onViewChange(v.id); setCategory('All'); }}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className={s.toolbar}>
        <div>
          <KitPanel title={current.label} shape={current.shape} summary={summary} />
          <p className={s.sectionHint} style={{ marginTop: 8 }}>{current.hint}</p>
        </div>
        {view === 'home' && categories.length > 1 && (
          <label className={s.small}>
            Category{' '}
            <select className={s.filter} value={category} onChange={e => setCategory(e.target.value)}>
              <option value="All">All categories</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        )}
      </div>

      {shown.length === 0 ? (
        <div className={`${s.panel} ${s.calm}`}>
          <div className={s.calmTitle}>Nothing here yet</div>
          <div>Tell Claude what you have, and it will appear here.</div>
        </div>
      ) : (
        <div className={s.grid}>
          {shown.map(e => (
            <ItemCard key={e.key} item={e.item} today={today} supplement={e.source === 'supplements'} />
          ))}
        </div>
      )}
    </div>
  );
}
