"use client";

import React, { useId } from 'react';
import s from './health.module.css';
import { BLISTER_FORMS, getStockLevel, getStockState, type HealthSummary } from '@/lib/health';
import type { StockLevel } from '@/types/health-system';
import type { HealthItem } from '@/hooks/useHealthItems';

const FILL: Record<StockLevel, number> = { Full: 0.9, Half: 0.5, Low: 0.18, Out: 0 };
const PILLS: Record<StockLevel, number> = { Full: 10, Half: 5, Low: 2, Out: 0 };

const levelColour = (item: HealthItem): string => {
  const state = getStockState(item);
  return state === 'LOW' ? 'var(--crimson)' : 'var(--green)';
};

/** Pill bottle; the liquid level shows the stock level. Dashed and empty when not checked yet. */
export function Bottle({ item }: { item: HealthItem }) {
  const clipId = useId();
  const level = getStockLevel(item);
  const unchecked = level === null;
  const bodyTop = 44;
  const bodyHeight = 108;
  const liquidHeight = unchecked ? 0 : bodyHeight * FILL[level];
  const colour = levelColour(item);
  const label = unchecked ? 'Bottle, not checked yet' : `Bottle, ${level.toLowerCase()}`;

  return (
    <svg className={s.visual} viewBox="0 0 110 160" role="img" aria-label={label}>
      <defs>
        <clipPath id={clipId}>
          <rect x="14" y={bodyTop} width="82" height={bodyHeight} rx="16" />
        </clipPath>
      </defs>
      {/* cap */}
      <rect x="30" y="6" width="50" height="22" rx="5" fill={unchecked ? '#3a3e48' : 'var(--crimson)'} />
      <rect x="30" y="11" width="50" height="3" fill="#0004" />
      <rect x="30" y="18" width="50" height="3" fill="#0004" />
      {/* neck */}
      <rect x="36" y="28" width="38" height="18" rx="3" fill="#2a2e37" />
      {/* liquid */}
      {liquidHeight > 0 && (
        <g clipPath={`url(#${clipId})`}>
          <rect
            className={s.liquid}
            x="14"
            y={bodyTop + bodyHeight - liquidHeight}
            width="82"
            height={liquidHeight}
            fill={colour}
            opacity="0.85"
          />
          <rect className={s.liquid} x="14" y={bodyTop + bodyHeight - liquidHeight - 2} width="82" height="4" fill="#ffffff55" />
        </g>
      )}
      {/* glass */}
      <rect
        x="14"
        y={bodyTop}
        width="82"
        height={bodyHeight}
        rx="16"
        fill="#ffffff0a"
        stroke={unchecked ? '#6b7180' : '#5a606c'}
        strokeWidth="2.5"
        strokeDasharray={unchecked ? '6 5' : undefined}
      />
      <rect x="22" y="56" width="6" height="70" rx="3" fill="#ffffff1f" />
      {unchecked && (
        <text x="55" y="112" textAnchor="middle" fill="#7d838f" fontSize="34" fontWeight="800">?</text>
      )}
    </svg>
  );
}

/** Blister strip of 10; filled pockets show the stock level. */
export function Blister({ item }: { item: HealthItem }) {
  const level = getStockLevel(item);
  const unchecked = level === null;
  const filled = unchecked ? 0 : PILLS[level];
  const capsule = item.form === 'capsule';
  const label = unchecked ? 'Blister strip, not checked yet' : `Blister strip, ${level.toLowerCase()}: ${filled} of 10 pockets full`;

  return (
    <div className={`${s.blister} ${unchecked ? s.blisterUnchecked : ''}`} role="img" aria-label={label}>
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className={`${s.pocket} ${i < filled ? '' : unchecked ? s.pocketUnknown : s.pocketPopped}`}>
          {i < filled && (
            <span
              className={`${s.pill} ${capsule ? s.pillCapsule : ''}`}
              style={{ animationDelay: `${i * 45}ms` }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/** Bottle for liquids, creams and supplies; blister for tablets and capsules. */
export function ItemVisual({ item }: { item: HealthItem }) {
  return item.form && BLISTER_FORMS.includes(item.form) ? <Blister item={item} /> : <Bottle item={item} />;
}

/** Ring gauge: how ready a kit is. Dashed grey ring when nothing has been checked yet. */
export function Gauge({ summary, size = 120 }: { summary: HealthSummary; size?: number }) {
  const r = 46;
  const circ = 2 * Math.PI * r;
  const pct = summary.readiness;
  const colour = pct === null ? '#6b7180' : pct >= 80 ? 'var(--green)' : pct >= 50 ? 'var(--amber)' : 'var(--crimson)';
  const label = pct === null ? 'Not checked yet' : `${pct} percent ready`;

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={label} className={s.gauge}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="#2a2e37" strokeWidth="12" />
      {pct === null ? (
        <circle cx="60" cy="60" r={r} fill="none" stroke="#6b7180" strokeWidth="4" strokeDasharray="6 7" />
      ) : (
        <circle
          className={s.arc}
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={colour}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct / 100)}
          transform="rotate(-90 60 60)"
          style={{ ['--circ' as string]: circ } as React.CSSProperties}
        />
      )}
      {pct === null ? (
        <>
          <text x="60" y="58" textAnchor="middle" fill="#d5d9e0" fontSize="15" fontWeight="800">Not</text>
          <text x="60" y="76" textAnchor="middle" fill="#d5d9e0" fontSize="15" fontWeight="800">checked</text>
        </>
      ) : (
        <>
          <text x="60" y="64" textAnchor="middle" fill="#f2f3f5" fontSize="28" fontWeight="800">{pct}%</text>
          <text x="60" y="82" textAnchor="middle" fill="#b0b5bf" fontSize="12">ready</text>
        </>
      )}
    </svg>
  );
}

export type KitShape = 'case' | 'pouch' | 'jar';

/** First-aid case, carry pouch or supplement jar. */
export function KitIcon({ shape }: { shape: KitShape }) {
  if (shape === 'pouch') {
    return (
      <svg width="108" height="92" viewBox="0 0 108 92" aria-hidden="true">
        <path d="M8 26 Q8 12 22 12 H86 Q100 12 100 26 V74 Q100 86 86 86 H22 Q8 86 8 74 Z" fill="#c4233c" />
        <rect x="8" y="12" width="92" height="12" rx="6" fill="#e0314b" />
        <path d="M14 18 H94" stroke="#9b1a2e" strokeWidth="2" strokeDasharray="3 3" />
        <rect x="90" y="8" width="8" height="18" rx="3" fill="#b0b5bf" />
        <rect x="46" y="36" width="16" height="40" rx="3" fill="#fff" />
        <rect x="34" y="48" width="40" height="16" rx="3" fill="#fff" />
      </svg>
    );
  }
  if (shape === 'jar') {
    return (
      <svg width="108" height="92" viewBox="0 0 108 92" aria-hidden="true">
        <rect x="30" y="4" width="48" height="16" rx="4" fill="var(--green)" />
        <rect x="22" y="20" width="64" height="68" rx="14" fill="#ffffff10" stroke="#5a606c" strokeWidth="2.5" />
        <rect x="28" y="38" width="52" height="30" rx="5" fill="var(--paper)" />
        <text x="54" y="59" textAnchor="middle" fill="var(--crimson)" fontSize="18" fontWeight="800" fontFamily="Georgia, serif">Rx</text>
        <ellipse cx="42" cy="78" rx="7" ry="4" fill="#f3d2d7" />
        <ellipse cx="62" cy="80" rx="7" ry="4" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg width="108" height="92" viewBox="0 0 108 92" aria-hidden="true">
      <path d="M38 18 V10 a6 6 0 0 1 6-6 h20 a6 6 0 0 1 6 6 v8" fill="none" stroke="#8a909c" strokeWidth="6" strokeLinecap="round" />
      <rect x="4" y="18" width="100" height="70" rx="12" fill="#c4233c" />
      <rect x="4" y="18" width="100" height="12" rx="6" fill="#e0314b" />
      <rect x="46" y="38" width="16" height="42" rx="3" fill="#fff" />
      <rect x="33" y="51" width="42" height="16" rx="3" fill="#fff" />
    </svg>
  );
}

/** Kit case + gauge + counts, used at the top of each Stock view and on "This month". */
export function KitPanel({
  title,
  shape,
  summary,
  onOpen,
}: {
  title: string;
  shape: KitShape;
  summary: HealthSummary;
  onOpen?: () => void;
}) {
  const body = (
    <>
      <div className={s.kitVisuals}>
        <KitIcon shape={shape} />
        <Gauge summary={summary} size={104} />
      </div>
      <div>
        <div className={s.kitTitle}>{title}</div>
        <div className={s.stats}>
          <span><b>{summary.total}</b> {summary.total === 1 ? 'item' : 'items'}</span>
          {summary.checked > 0 && <span><b>{summary.stocked}</b> stocked</span>}
          {summary.low > 0 && <span><b>{summary.low}</b> low</span>}
          {summary.empty > 0 && <span><b>{summary.empty}</b> empty</span>}
          {summary.unchecked > 0 && <span><b>{summary.unchecked}</b> not checked</span>}
          {summary.expired > 0 && <span className={s.statAlert}><b>{summary.expired}</b> expired</span>}
          {summary.expiringSoon > 0 && <span className={s.statSoon}><b>{summary.expiringSoon}</b> expiring soon</span>}
        </div>
      </div>
    </>
  );
  return onOpen ? (
    <button type="button" className={`${s.kit} ${s.kitButton}`} onClick={onOpen} aria-label={`Open ${title} in Stock`}>
      {body}
    </button>
  ) : (
    <div className={s.kit}>{body}</div>
  );
}
