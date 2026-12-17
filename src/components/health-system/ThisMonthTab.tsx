"use client";

import React from 'react';
import s from './health.module.css';
import { ItemRow, StateBadge } from './HealthBits';
import { KitPanel } from './Visuals';
import { STOCK_VIEWS, entriesForView, type StockView } from './StockTab';
import {
  SOURCE_LABELS,
  getDaysSinceChecked,
  getMonthlyActions,
  getSeasonalPrompt,
  getStockState,
  isMissingText,
  summarize,
  todayISO,
  type HealthEntry,
  type HealthSource,
} from '@/lib/health';
import type { HealthItem } from '@/hooks/useHealthItems';

interface Props {
  entries: HealthEntry<HealthItem>[];
  today?: string;
  onOpenKit?: (view: StockView) => void;
}

function Block({ title, hint, count, children }: { title: string; hint?: string; count: number; children: React.ReactNode }) {
  return (
    <section className={s.panel} aria-label={title}>
      <h3 className={s.sectionTitle}>
        {title} <span className={s.count}>{count}</span>
      </h3>
      {hint ? <p className={s.sectionHint}>{hint}</p> : null}
      {children}
    </section>
  );
}

export function ThisMonthTab({ entries, today = todayISO(), onOpenKit }: Props) {
  const actions = getMonthlyActions(entries, today);
  const seasonal = getSeasonalPrompt(today);
  const supplementsMissing = entries.filter(
    e => e.source === 'supplements' && (isMissingText(e.item.dose) || isMissingText(e.item.person) || isMissingText(e.item.frequency)),
  );

  const urgentCount =
    actions.expired.length + actions.expiringSoon.length + actions.lowOrOut.length +
    actions.checkOverdue.length + actions.openedNeedsLabel.length;
  const nothingChecked = entries.length > 0 && actions.neverChecked.length === entries.length;
  const someUnchecked = actions.neverChecked.length > 0;

  const neverBySource = (Object.keys(SOURCE_LABELS) as HealthSource[])
    .map(source => ({ source, count: actions.neverChecked.filter(e => e.source === source).length }))
    .filter(x => x.count > 0);

  return (
    <div>
      <p className={`${s.note} ${s.noteCalm}`}>
        Monthly check is done by chatting with Claude. This page only shows what needs attention.
      </p>

      <div className={s.kits}>
        {STOCK_VIEWS.map(v => (
          <KitPanel
            key={v.id}
            title={v.label}
            shape={v.shape}
            summary={summarize(entriesForView(entries, v.id).map(e => e.item), today)}
            onOpen={onOpenKit ? () => onOpenKit(v.id) : undefined}
          />
        ))}
      </div>

      {nothingChecked ? (
        <div className={`${s.panel} ${s.calm}`} style={{ marginBottom: 26 }}>
          <div aria-hidden="true" style={{ fontSize: 34 }}>🩺</div>
          <div className={s.calmTitle}>Nothing has been checked yet</div>
          <div>
            {entries.length} items are waiting for their first check. Open your kits with Claude, one at a time,
            and say what is full, half, low or out, and the expiry printed on each box.
          </div>
        </div>
      ) : urgentCount === 0 && !someUnchecked ? (
        <div className={`${s.panel} ${s.calm}`} style={{ marginBottom: 26 }}>
          <div aria-hidden="true" style={{ fontSize: 34 }}>✅</div>
          <div className={s.calmTitle}>All clear this month</div>
          <div>Nothing is expired, running out or overdue for a check.</div>
        </div>
      ) : null}

      <div className={s.monthGrid}>
        {actions.expired.length > 0 && (
          <Block title="Expired" hint="Replace these and throw the old ones away safely." count={actions.expired.length}>
            <ul className={s.rows}>
              {actions.expired.map(e => <ItemRow key={e.key} entry={e} today={today} />)}
            </ul>
          </Block>
        )}

        {actions.expiringSoon.length > 0 && (
          <Block title="Expiring within 60 days" hint="Use these first, and buy a fresh one before the date." count={actions.expiringSoon.length}>
            <ul className={s.rows}>
              {actions.expiringSoon.map(e => (
                <ItemRow key={e.key} entry={e} today={today} />
              ))}
            </ul>
          </Block>
        )}

        {actions.lowOrOut.length > 0 && (
          <Block title="Low or out" hint="Add these to the shopping list." count={actions.lowOrOut.length}>
            <ul className={s.rows}>
              {actions.lowOrOut.map(e => <ItemRow key={e.key} entry={e} today={today} />)}
            </ul>
          </Block>
        )}

        {actions.openedNeedsLabel.length > 0 && (
          <Block title="Opened: add the label's shelf life" hint='Look for "use within N days of opening" on the box.' count={actions.openedNeedsLabel.length}>
            <ul className={s.rows}>
              {actions.openedNeedsLabel.map(e => <ItemRow key={e.key} entry={e} today={today} />)}
            </ul>
          </Block>
        )}

        {actions.checkOverdue.length > 0 && (
          <Block title="Not checked in 30+ days" count={actions.checkOverdue.length}>
            <ul className={s.rows}>
              {actions.checkOverdue.map(e => {
                const days = getDaysSinceChecked(e.item, today) ?? 0;
                return <ItemRow key={e.key} entry={e} today={today} extra={<span className={s.chip}>{days} days</span>} />;
              })}
            </ul>
          </Block>
        )}

        <Block
          title={seasonal.active ? `${seasonal.prompt.title}: check these now` : `Next: ${seasonal.prompt.title.toLowerCase()}`}
          hint={seasonal.active ? undefined : `This check starts in ${seasonal.startsIn}. Here is where you stand today.`}
          count={seasonal.prompt.needs.length}
        >
          <ul className={s.rows}>
            {seasonal.prompt.needs.map(need => {
              const owned = entries.filter(e => need.matches(e.item));
              return (
                <li key={need.label} className={s.row}>
                  <div>
                    <div className={s.rowName}>{need.label}</div>
                    <div className={s.rowMeta}>
                      {owned.length
                        ? owned.map(e => SOURCE_LABELS[e.source]).filter((v, i, a) => a.indexOf(v) === i).join(' · ')
                        : 'Not in any of your kits'}
                    </div>
                  </div>
                  <div className={s.rowRight}>
                    {owned.length ? (
                      owned.map(e => <StateBadge key={e.key} state={getStockState(e.item)} />)
                    ) : (
                      <span className={`${s.chip} ${s.chipMissing}`}>Missing</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Block>

        {neverBySource.length > 0 && (
          <Block
            title="Waiting for a first check"
            hint="These have no stock level or check date yet, so they are not counted as missing."
            count={actions.neverChecked.length}
          >
            <ul className={s.rows}>
              {neverBySource.map(({ source, count }) => (
                <li key={source} className={s.row}>
                  <div className={s.rowName}>{SOURCE_LABELS[source]}</div>
                  <span className={s.chip}>{count} {count === 1 ? 'item' : 'items'}</span>
                </li>
              ))}
            </ul>
          </Block>
        )}

        {supplementsMissing.length > 0 && (
          <Block
            title="Supplements: details not set"
            hint="Dose, how often or who takes it is still missing. Copy the dose from the bottle."
            count={supplementsMissing.length}
          >
            <ul className={s.rows}>
              {supplementsMissing.map(e => {
                const missing = [
                  isMissingText(e.item.dose) && 'dose',
                  isMissingText(e.item.frequency) && 'how often',
                  isMissingText(e.item.person) && 'person',
                ].filter(Boolean).join(', ');
                return (
                  <li key={e.key} className={s.row}>
                    <div className={s.rowName}>{e.item.itemName}</div>
                    <span className={`${s.chip} ${s.chipMissing}`}>Not set: {missing}</span>
                  </li>
                );
              })}
            </ul>
          </Block>
        )}
      </div>
    </div>
  );
}
