"use client";

import React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageContainer } from '@/components/PageContainer';
import { ThisMonthTab } from '@/components/health-system/ThisMonthTab';
import { StockTab, type StockView } from '@/components/health-system/StockTab';
import { GuideTab } from '@/components/health-system/GuideTab';
import s from '@/components/health-system/health.module.css';
import { useHealthItems } from '@/hooks/useHealthItems';
import { summarize, todayISO } from '@/lib/health';

type Tab = 'month' | 'stock' | 'guide';

const TABS: { id: Tab; label: string }[] = [
  { id: 'month', label: 'This month' },
  { id: 'stock', label: 'Stock' },
  { id: 'guide', label: "What's it for" },
];

/** ?tab=month|stock|guide. Old links (?filter=EXPIRED etc.) open "This month". */
const tabFromParams = (params: URLSearchParams | null): Tab => {
  const tab = params?.get('tab');
  if (tab === 'stock' || tab === 'guide' || tab === 'month') return tab;
  return 'month';
};

export default function HealthSystemPage() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = tabFromParams(params);
  const entries = useHealthItems();
  const today = todayISO();
  const summary = summarize(entries.map(e => e.item), today);

  const viewParam = params?.get('view');
  const stockView: StockView = viewParam === 'travel' || viewParam === 'supplements' ? viewParam : 'home';

  const selectTab = (id: Tab) => router.replace(`?tab=${id}`, { scroll: false });
  const openStock = (view: StockView) => router.replace(`?tab=stock&view=${view}`, { scroll: false });

  const readinessColour =
    summary.readiness === null ? undefined : summary.readiness >= 80 ? 'var(--green)' : summary.readiness >= 50 ? 'var(--amber)' : 'var(--crimson)';

  return (
    <main className={s.page}>
      <PageContainer>
        <header className={s.header}>
          <div>
            <h1 className={s.title}>Health</h1>
            <p className={s.subtitle}>Have the medicines you need, nothing expired, and know what each one is for.</p>
          </div>
          <div className={s.readiness} aria-label="Readiness">
            {summary.readiness === null ? (
              <div>
                <div className={s.readinessUnchecked}>Not checked yet</div>
                <div className={s.readinessLabel}>Readiness appears after the first check</div>
              </div>
            ) : (
              <div>
                <div className={s.readinessValue} style={{ color: readinessColour }}>{summary.readiness}%</div>
                <div className={s.readinessLabel}>ready, of {summary.checked} checked items</div>
                {summary.unchecked > 0 && (
                  <div className={s.readinessLabel}>{summary.unchecked} items not checked yet</div>
                )}
              </div>
            )}
          </div>
        </header>

        <nav className={s.tabs} role="tablist" aria-label="Health sections">
          {TABS.map(t => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`${s.tab} ${tab === t.id ? s.tabActive : ''}`}
              onClick={() => selectTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === 'month' && <ThisMonthTab entries={entries} today={today} onOpenKit={openStock} />}
        {tab === 'stock' && <StockTab entries={entries} today={today} view={stockView} onViewChange={openStock} />}
        {tab === 'guide' && <GuideTab entries={entries} today={today} />}
      </PageContainer>
    </main>
  );
}
