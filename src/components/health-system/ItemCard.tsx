"use client";

import React from 'react';
import s from './health.module.css';
import { DoseLines, ExpiryTag, StateBadge, checkedWords, levelWords } from './HealthBits';
import { ItemVisual } from './Visuals';
import { formatDay, getStockState, isMissingText, isOpenable, todayISO } from '@/lib/health';
import type { HealthItem } from '@/hooks/useHealthItems';

/** Read-only card for one item: bottle or blister picture, Rx label, expiry tag. */
export function ItemCard({ item, today = todayISO(), supplement = false }: { item: HealthItem; today?: string; supplement?: boolean }) {
  const state = getStockState(item);
  return (
    <article className={s.card} aria-label={item.itemName}>
      <div className={s.cardTop}>
        <ItemVisual item={item} />
        <div className={s.cardLevel}>
          <div className={s.levelText}>{levelWords(item)}</div>
          <div className={s.levelSub}>Stock level</div>
          {state !== 'UNCHECKED' && <StateBadge state={state} />}
        </div>
      </div>

      <div className={s.rx}>
        <div className={s.rxName}>{item.itemName}</div>
        {item.purpose ? <div className={s.rxFor}>For: {item.purpose}</div> : null}
        {supplement ? (
          <div className={s.rxDose}>
            <div>Dose: {isMissingText(item.dose) ? <span className={s.fillFromBox}>not set, copy from the bottle</span> : item.dose}</div>
            <div>How often: {isMissingText(item.frequency) ? <span className={s.fillFromBox}>not set</span> : item.frequency}</div>
            <div>Who: {isMissingText(item.person) ? <span className={s.fillFromBox}>person not set</span> : item.person}</div>
          </div>
        ) : (
          <DoseLines item={item} />
        )}
      </div>

      <div className={s.cardFoot}>
        <ExpiryTag item={item} today={today} />
        <span className={s.small}>{checkedWords(item, today)}</span>
      </div>
      {isOpenable(item) ? (
        <div className={s.small}>
          {item.openedOn
            ? `Opened ${formatDay(item.openedOn)}${item.useWithinDaysAfterOpening ? `, use within ${item.useWithinDaysAfterOpening} days` : ', add "use within" days from the label'}`
            : 'Not opened yet'}
        </div>
      ) : null}
    </article>
  );
}
