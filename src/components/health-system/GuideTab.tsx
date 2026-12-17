"use client";

import React, { useState } from 'react';
import s from './health.module.css';
import { DoseLines, ExpiryTag, StateBadge, hasDoseLines } from './HealthBits';
import { SOURCE_LABELS, getStockState, isMissingText, todayISO, type HealthEntry } from '@/lib/health';
import { GUIDE_DISCLAIMER, SYMPTOM_GUIDES } from '@/lib/health-guide';
import type { Symptom } from '@/types/health-system';
import type { HealthItem } from '@/hooks/useHealthItems';

export function GuideTab({ entries, today = todayISO() }: { entries: HealthEntry<HealthItem>[]; today?: string }) {
  const [selected, setSelected] = useState<Symptom>('fever');
  const guide = SYMPTOM_GUIDES.find(g => g.id === selected) ?? SYMPTOM_GUIDES[0];

  const medicines = entries.filter(e => e.source !== 'supplements');
  const owned = medicines.filter(e => Array.isArray(e.item.symptoms) && e.item.symptoms.includes(guide.id));
  const needs = guide.needs.map(need => {
    const matches = medicines.filter(e => need.matches(e.item));
    const allEmpty = matches.length > 0 && matches.every(e => getStockState(e.item) === 'EMPTY');
    return { need, matches, missing: matches.length === 0, allEmpty };
  });
  const gaps = needs.filter(n => n.missing || n.allEmpty);

  return (
    <div>
      <p className={s.note}>{GUIDE_DISCLAIMER}</p>

      <div className={s.symptoms} role="tablist" aria-label="Symptoms">
        {SYMPTOM_GUIDES.map(g => (
          <button
            key={g.id}
            role="tab"
            aria-selected={selected === g.id}
            className={`${s.symptom} ${selected === g.id ? s.symptomActive : ''}`}
            onClick={() => setSelected(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      <h2 className={s.sectionTitle}>{guide.title}</h2>
      <p className={s.sectionHint}>{guide.summary}</p>
      {guide.important ? <div className={s.important}>{guide.important}</div> : null}

      <div className={s.guideGrid}>
        <section className={s.panel} aria-label="What you have">
          <h3 className={s.sectionTitle}>What you have <span className={s.count}>{owned.length}</span></h3>
          {owned.length === 0 ? (
            <p className={s.small}>Nothing in your kits is marked for {guide.title.toLowerCase()} yet.</p>
          ) : (
            <ul className={s.rows}>
              {owned.map(e => (
                <li key={e.key} className={s.row} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  <div className={s.cardFoot}>
                    <div>
                      <div className={s.rowName}>{e.item.itemName}</div>
                      <div className={s.rowMeta}>{SOURCE_LABELS[e.source]}</div>
                    </div>
                    <div className={s.rowRight}>
                      <ExpiryTag item={e.item} today={today} />
                      <StateBadge state={getStockState(e.item)} />
                    </div>
                  </div>
                  {hasDoseLines(e.item) && (
                    <div className={s.rx} style={{ marginTop: 8 }}>
                      <DoseLines item={e.item} />
                    </div>
                  )}
                  {!isMissingText(e.item.avoidIf) && <div className={s.small}>Do not take if: {e.item.avoidIf}</div>}
                  {!isMissingText(e.item.seeDoctorIf) && <div className={s.small}>See a doctor if: {e.item.seeDoctorIf}</div>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={s.panel} aria-label="What you are missing">
          <h3 className={s.sectionTitle}>What you&apos;re missing <span className={s.count}>{gaps.length}</span></h3>
          {gaps.length === 0 ? (
            <p className={s.small}>You have everything this guide suggests for {guide.title.toLowerCase()}.</p>
          ) : (
            <ul className={s.rows}>
              {gaps.map(({ need, missing }) => (
                <li key={need.label} className={s.row}>
                  <div className={s.rowName}>{need.label}</div>
                  <span className={`${s.chip} ${s.chipMissing}`}>{missing ? 'Not in your kits' : 'You have it, but it is empty'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={s.panel} aria-label="Key cautions">
          <h3 className={s.sectionTitle}>Be careful</h3>
          <ul className={s.bullets}>
            {guide.cautions.map(c => <li key={c}>{c}</li>)}
          </ul>
        </section>

        <section className={`${s.panel} ${s.doctor}`} aria-label="When to see a doctor">
          <h3 className={s.sectionTitle}>{guide.id === 'toothache' ? 'See a dentist' : 'See a doctor if'}</h3>
          <ul className={s.bullets}>
            {guide.seeDoctor.map(c => <li key={c}>{c}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
