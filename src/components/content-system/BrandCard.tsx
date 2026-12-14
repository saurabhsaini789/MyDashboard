"use client";

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, BarChart3, Calendar, Camera, Check, ChevronDown, ChevronUp, ExternalLink, GripVertical, ImageMinus, Lightbulb, MoreHorizontal, Pencil, Plus, Target, Trash2, Users } from 'lucide-react';
import type { BusinessChannel, ChannelStat, ContentIdea } from '@/types/business';
import { accountStatus, brandLogo, brandOwner, daysInStatus, daysSinceStat, formatStat, headlineStat, initials, lastPostedLabel, postingStreak, recentChange, statAgeLabel, statHistory, STATS_STALE_DAYS, statusLabel, TARGET_LABEL, targetProgress, type Brand, type TargetState } from '@/lib/content-system';
import { PlatformLogo } from './PlatformLogo';
import { displayNumerals } from './fonts';

interface Props {
  brand: Brand;
  /** 1-based position, shown as a large numeral. */
  index: number;
  ideas: ContentIdea[];
  stats: ChannelStat[];
  onOpenStats: (channel: BusinessChannel) => void;
  onUploadLogo: (file: File) => void;
  onRemoveLogo: () => void;
  filter: string;
  onPost: (channel: BusinessChannel) => void;
  onAddIdea: (text: string) => void;
  onDeleteIdea: (id: string) => void;
  /** New queue order for this brand's ideas (all ids, first = up next). */
  onReorderIdeas: (ids: string[]) => void;
  onEdit: (channel: BusinessChannel) => void;
  onAddAccount: (brandName: string) => void;
  /** Drafts and paused brand: shows each account's status and an Activate button instead of posting. */
  inactive?: boolean;
  onActivate?: (channel: BusinessChannel) => void;
}

const TARGET_TONE: Record<TargetState, { ring: string; pill: string }> = {
  reached: { ring: 'stroke-emerald-500', pill: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-500/10' },
  'on-pace': { ring: 'stroke-emerald-500', pill: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-500/10' },
  behind: { ring: 'stroke-amber-500', pill: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-500/10' },
  missed: { ring: 'stroke-rose-500', pill: 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-500/10' },
  'no-date': { ring: 'stroke-zinc-400', pill: 'text-zinc-500 bg-zinc-100 dark:text-zinc-400 dark:bg-zinc-800' },
  'no-data': { ring: 'stroke-zinc-400', pill: 'text-zinc-500 bg-zinc-100 dark:text-zinc-400 dark:bg-zinc-800' },
};

/** Platform icon wrapped in a ring that fills with target progress (empty track when there is no target). */
function TargetRing({ pct, state, title, children }: { pct: number; state: TargetState | null; title: string; children: React.ReactNode }) {
  const r = 17, c = 2 * Math.PI * r;
  return (
    <span className="relative w-10 h-10 shrink-0" title={title}>
      <svg width={40} height={40} viewBox="0 0 40 40" aria-hidden className="absolute inset-0">
        <circle cx={20} cy={20} r={r} strokeWidth={2.5} className="fill-white dark:fill-zinc-900 stroke-zinc-200 dark:stroke-zinc-700" />
        {state && pct > 0 && (
          <circle
            cx={20} cy={20} r={r} fill="none" strokeWidth={2.5} strokeLinecap="round"
            strokeDasharray={`${(Math.min(pct, 100) / 100) * c} ${c}`}
            transform="rotate(-90 20 20)"
            className={TARGET_TONE[state].ring}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">{children}</span>
    </span>
  );
}

/** One labelled line in a channel panel: label on the left, value on the right, fixed height. */
function DetailRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="h-7 flex items-center justify-between gap-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
      <span className="flex items-center gap-1.5 text-zinc-400 font-medium shrink-0">{icon} {label}</span>
      <span className="flex items-center gap-2 min-w-0 whitespace-nowrap">{children}</span>
    </div>
  );
}

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${className}`}>{children}</span>;
}

/** Trend line of the last entries for one metric; a dashed flat line when there is no history yet. */
function Sparkline({ values, w = 40, h = 14 }: { values: number[]; w?: number; h?: number }) {
  if (values.length < 2) {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="shrink-0">
        <line x1={0} y1={h / 2} x2={w} y2={h / 2} strokeWidth={1.5} strokeDasharray="3 3" className="stroke-zinc-300 dark:stroke-zinc-700" />
      </svg>
    );
  }
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 1 - ((v - min) / span) * (h - 2)).toFixed(1)}`).join(' ');
  const up = values[values.length - 1] >= values[0];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="shrink-0">
      <polyline points={pts} fill="none" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" className={up ? 'stroke-emerald-500' : 'stroke-rose-500'} />
    </svg>
  );
}

function statusClasses(next: number) {
  if (isNaN(next)) return 'text-zinc-400 bg-zinc-50 dark:bg-zinc-800 border-zinc-100 dark:border-zinc-700';
  if (next < 0) return 'text-rose-600 bg-rose-50 border-rose-100 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/20';
  if (next === 0) return 'text-amber-600 bg-amber-50 border-amber-100 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/20';
  return 'text-zinc-500 bg-transparent border-zinc-200 dark:text-zinc-400 dark:border-zinc-700';
}

export function BrandCard({ brand, index, ideas, stats, onOpenStats, onUploadLogo, onRemoveLogo, filter, onPost, onAddIdea, onDeleteIdea, onReorderIdeas, onEdit, onAddAccount, inactive = false, onActivate }: Props) {
  const [showIdeas, setShowIdeas] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const logo = brandLogo(brand);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const statuses = brand.accounts.map(accountStatus);
  const scheduled = statuses.filter(s => !isNaN(s.next));
  const onTrack = scheduled.length ? Math.round((scheduled.filter(s => s.next > 0).length / scheduled.length) * 100) : 0;
  const dueCount = inactive ? 0 : brand.accounts.filter((a, i) => !a.trackOnly && statuses[i].isDue).length;
  /** Every account is stats-only: no posting, so no on-track ring or ideas queue. */
  const statsOnly = brand.accounts.every(a => a.trackOnly);
  const noRing = statsOnly || inactive;
  const pausedCount = brand.accounts.filter(a => a.status === 'Paused').length;
  const draftCount = brand.accounts.length - pausedCount;
  const streak = inactive || statsOnly ? 0 : postingStreak(brand);
  const subtitle = inactive
    ? [brandOwner(brand), pausedCount && `${pausedCount} paused`, draftCount && `${draftCount} ${draftCount === 1 ? 'draft' : 'drafts'}`].filter(Boolean).join(' Â· ')
    : statsOnly ? 'Tracking stats only' : `${onTrack}% on track`;

  /** Moves idea `id` to sit where `beforeId` is (or to the end). */
  const moveIdea = (id: string, beforeId: string | null) => {
    const ids = ideas.map(i => i.id).filter(x => x !== id);
    const at = beforeId ? ids.indexOf(beforeId) : ids.length;
    ids.splice(at < 0 ? ids.length : at, 0, id);
    onReorderIdeas(ids);
  };

  const submitIdea = () => {
    if (!draft.trim()) { setError('Type an idea first'); return; }
    onAddIdea(draft.trim());
    setDraft('');
  };

  return (
    <div className={`h-full rounded-2xl p-5 flex flex-col ${inactive
      ? 'bg-zinc-50/60 dark:bg-zinc-900/50 border border-dashed border-zinc-200 dark:border-zinc-700'
      : 'bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 shadow-sm'}`}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <span
          aria-label={`Brand ${index}`}
          className={`${displayNumerals.className} w-12 shrink-0 text-[40px] leading-none tracking-tight text-zinc-900 dark:text-white tabular-nums`}
        >
          {String(index).padStart(2, '0')}
        </span>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative w-12 h-12 rounded-full p-[3px] shrink-0"
          style={{ background: noRing ? 'rgba(161,161,170,0.25)' : `conic-gradient(#10b981 ${onTrack * 3.6}deg, rgba(161,161,170,0.25) 0)` }}
          title={`${subtitle} Â· ${logo ? 'change' : 'add'} logo`}
          aria-label={`${logo ? 'Change' : 'Add'} logo for ${brand.name}`}
        >
          <span className="w-full h-full rounded-full bg-white dark:bg-zinc-900 flex items-center justify-center overflow-hidden text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
            {logo
              // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing for next/image to optimise
              ? <img src={logo} alt="" className="w-full h-full object-cover" />
              : initials(brand.name)}
          </span>
          <span className="absolute inset-[3px] rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Camera size={14} />
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onUploadLogo(f);
          }}
        />
        <div className="flex-1 min-w-0">
          <div className="font-bold leading-tight text-zinc-900 dark:text-zinc-100 line-clamp-2 break-words" title={brand.name}>{brand.name}</div>
          <div className="text-[11px] font-bold text-zinc-400 truncate">
            {subtitle}
            {dueCount > 0 && <span className="text-rose-500"> · {dueCount} due</span>}
            {streak > 0 && <span className="text-emerald-600 dark:text-emerald-400" title="Weeks in a row with at least one post"> Â· {streak}-week streak</span>}
          </div>
        </div>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen(o => !o)}
            aria-label={`${brand.name} options`}
            aria-expanded={menuOpen}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <MoreHorizontal size={18} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-9 z-20 w-56 rounded-xl border border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg p-1.5">
              {brand.accounts.map(a => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => { setMenuOpen(false); onEdit(a); }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-left"
                >
                  <PlatformLogo platform={a.platform} size={16} />
                  <span className="flex-1 truncate">Edit {a.platform}</span>
                  <Pencil size={12} className="text-zinc-400" />
                </button>
              ))}
              <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
              <button
                type="button"
                onClick={() => { setMenuOpen(false); onOpenStats(brand.accounts[0]); }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-left"
              >
                <BarChart3 size={14} /> Log stats
              </button>
              <button
                type="button"
                onClick={() => { setMenuOpen(false); fileRef.current?.click(); }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-left"
              >
                <Camera size={14} /> {logo ? 'Change logo' : 'Upload logo'}
              </button>
              {logo && (
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); onRemoveLogo(); }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-left"
                >
                  <ImageMinus size={14} /> Remove logo
                </button>
              )}
              <button
                type="button"
                onClick={() => { setMenuOpen(false); onAddAccount(brand.name); }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-left"
              >
                <Plus size={14} /> Add platform
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Accounts: one panel per channel, every panel the same shape */}
      <div className="mt-2 flex flex-col gap-2.5">
        {brand.accounts.map((a, i) => {
          const st = statuses[i];
          const dimmed = filter !== 'All' && a.platform !== filter;
          const showName = a.name.trim().toLowerCase() !== brand.name.toLowerCase();
          const title = showName ? a.name : a.platform;
          const head = headlineStat(stats, a);
          const trend = head ? statHistory(stats, a.id, head.metric).slice(-12).map(h => h.value) : [];
          const change = head ? recentChange(stats, a.id, head.metric) : null;
          const delta = change ? change.delta : head?.delta ?? null;
          const target = targetProgress(stats, a);
          const sitting = daysInStatus(a);
          const metricLabel = head?.metric ?? a.target?.metric ?? 'Followers';
          const statAge = a.trackOnly ? daysSinceStat(stats, a.id) : NaN;
          const statStale = a.trackOnly && (isNaN(statAge) || statAge > STATS_STALE_DAYS);
          return (
            <div key={a.id} className={`rounded-2xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 p-3 ${dimmed ? 'opacity-40' : ''}`}>
              {/* Channel header: ringed icon, name, action */}
              <div className="flex items-center gap-3 mb-2">
                <TargetRing pct={target?.pct ?? 0} state={target?.state ?? null} title={target && a.target ? `Target: ${a.target.value.toLocaleString()} ${a.target.metric.toLowerCase()}${a.target.by ? ` by ${a.target.by}` : ''}` : 'No target set'}>
                  <PlatformLogo platform={a.platform} size={20} variant="glyph" />
                </TargetRing>
                <div className="flex-1 min-w-0">
                  {a.url ? (
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open ${a.platform} profile`}
                      className="group/link max-w-full inline-flex items-center gap-1 text-[13px] font-bold text-zinc-900 dark:text-zinc-100"
                    >
                      <span className="truncate group-hover/link:underline underline-offset-2">{title}</span>
                      <ExternalLink size={11} className="shrink-0 text-zinc-400" />
                    </a>
                  ) : (
                    <div className="text-[13px] font-bold text-zinc-900 dark:text-zinc-100 truncate">{title}</div>
                  )}
                  <div className="text-[11px] font-medium text-zinc-400 truncate">{a.platform}</div>
                </div>
                {inactive ? (
                  onActivate && (
                    <button
                      type="button"
                      onClick={() => onActivate(a)}
                      aria-label={`Activate ${brand.name} on ${a.platform}`}
                      className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    >
                      Activate
                    </button>
                  )
                ) : a.trackOnly ? (
                  <button
                    type="button"
                    onClick={() => onOpenStats(a)}
                    aria-label={`Log stats for ${brand.name} on ${a.platform}`}
                    title="Log stats"
                    className="w-8 h-8 shrink-0 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 flex items-center justify-center hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-white dark:hover:bg-zinc-800"
                  >
                    <BarChart3 size={15} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onPost(a)}
                    aria-label={`Mark ${brand.name} on ${a.platform} as posted`}
                    title={st.isDue ? 'Mark as posted' : 'Mark as posted (not due yet)'}
                    className={`w-8 h-8 shrink-0 rounded-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95 ${st.isDue
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                      : 'border border-zinc-200 dark:border-zinc-700 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'}`}
                  >
                    <Check size={15} strokeWidth={3} />
                  </button>
                )}
              </div>

              {/* Metric */}
              <button
                type="button"
                onClick={() => onOpenStats(a)}
                title={head ? `${head.metric} â€” log a new value` : 'Log followers, views and more'}
                className="w-full h-7 flex items-center justify-between gap-2 border-t border-zinc-100 dark:border-zinc-800 text-xs group/metric"
              >
                <span className="flex items-center gap-1.5 text-zinc-400 font-medium"><Users size={13} /> {metricLabel}</span>
                <span className="flex items-center gap-2 min-w-0">
                  <Sparkline values={trend} w={56} h={16} />
                  <span className="font-bold text-zinc-900 dark:text-zinc-100 tabular-nums group-hover/metric:underline underline-offset-2">{head ? formatStat(head.value) : 'â€”'}</span>
                  {delta !== null && delta !== 0 ? (
                    <span className={`w-16 text-right text-[11px] font-bold ${delta > 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {delta > 0 ? '+' : 'âˆ’'}{formatStat(Math.abs(delta))}{change && <span className="font-medium"> Â· {change.days}d</span>}
                    </span>
                  ) : (
                    <span className="w-16 text-right text-[11px] font-medium text-zinc-400">{head ? 'no change' : 'add stats'}</span>
                  )}
                </span>
              </button>

              {/* Last post / status */}
              <DetailRow icon={<Calendar size={13} />} label={inactive ? 'Status' : a.trackOnly ? 'Stats' : 'Last post'}>
                {inactive ? (
                  <>
                    <span className="text-zinc-400 font-medium">
                      {isNaN(sitting) ? (a.trackOnly ? 'Stats only' : a.status === 'Paused' ? lastPostedLabel(st.sinceLast) : 'Not started')
                        : sitting <= 0 ? 'Here since today' : `Sitting ${sitting} ${sitting === 1 ? 'day' : 'days'}`}
                    </span>
                    <Pill className="border border-dashed border-zinc-300 dark:border-zinc-600 text-zinc-500 dark:text-zinc-400">{a.status === 'Paused' ? 'Paused' : 'Draft'}</Pill>
                  </>
                ) : a.trackOnly ? (
                  <>
                    <span className={statStale ? 'font-bold text-amber-600 dark:text-amber-400' : 'font-medium text-zinc-400'}>{statAgeLabel(statAge).replace(/^Stats updated /, 'Updated ')}</span>
                    <Pill className="text-sky-700 bg-sky-50 dark:text-sky-300 dark:bg-sky-500/10">Stats only</Pill>
                  </>
                ) : (
                  <>
                    <span className="font-medium text-zinc-700 dark:text-zinc-200">{lastPostedLabel(st.sinceLast).replace(/^Posted /, '').replace(/^./, c => c.toUpperCase())}</span>
                    <Pill className={`border ${statusClasses(st.next)}`}>{statusLabel(st.next)}</Pill>
                  </>
                )}
              </DetailRow>

              {/* Target */}
              <DetailRow icon={<Target size={13} />} label="Target">
                {target && a.target ? (
                  <>
                    <span className="font-medium text-zinc-700 dark:text-zinc-200">{target.pct}% of {formatStat(a.target.value)}</span>
                    <Pill className={TARGET_TONE[target.state].pill}>{TARGET_LABEL[target.state].replace(/^./, c => c.toUpperCase())}</Pill>
                  </>
                ) : (
                  <span className="font-medium text-zinc-400">No target</span>
                )}
              </DetailRow>
            </div>
          );
        })}
      </div>

      {/* Ideas (not shown for stats-only brands: nothing is posted from here) */}
      {!statsOnly && <div className="mt-auto pt-3 border-t border-zinc-100 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs min-w-0 truncate">
            {ideas.length ? (
              <><span className="text-zinc-400 font-medium">Up next: </span><span className="font-bold text-zinc-700 dark:text-zinc-200">{ideas[0].title}</span></>
            ) : (
              <span className={`font-bold ${inactive ? 'text-zinc-400' : 'text-rose-500'}`}>No ideas queued</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowIdeas(s => !s)}
            aria-expanded={showIdeas}
            className="shrink-0 flex items-center gap-1 text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 px-2 py-1 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <Lightbulb size={14} /> {ideas.length} {showIdeas ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {showIdeas && (
          <div className="mt-3">
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {ideas.map((idea, i) => (
                <div
                  key={idea.id}
                  draggable
                  onDragStart={e => { setDragId(idea.id); e.dataTransfer.effectAllowed = 'move'; }}
                  onDragOver={e => { if (dragId && dragId !== idea.id) e.preventDefault(); }}
                  onDrop={e => { e.preventDefault(); if (dragId && dragId !== idea.id) moveIdea(dragId, idea.id); setDragId(null); }}
                  onDragEnd={() => setDragId(null)}
                  className={`group flex items-start gap-2 py-1.5 text-xs border-b border-zinc-50 dark:border-zinc-800/60 ${dragId === idea.id ? 'opacity-40' : ''}`}
                >
                  <GripVertical size={12} className="mt-px shrink-0 text-zinc-300 cursor-grab hidden sm:block" aria-hidden />
                  <span className="text-zinc-400 font-bold w-4 shrink-0">{i + 1}.</span>
                  <span className="flex-1 font-medium text-zinc-700 dark:text-zinc-200">{idea.title}</span>
                  {i > 0 && (
                    <button
                      type="button"
                      onClick={() => moveIdea(idea.id, ideas[i - 1].id)}
                      aria-label={`Move ${idea.title} up`}
                      title="Move up"
                      className="text-zinc-300 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
                    >
                      <ArrowUp size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteIdea(idea.id)}
                    aria-label={`Delete idea ${idea.title}`}
                    className="text-zinc-300 hover:text-rose-500 shrink-0"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={draft}
                onChange={e => { setDraft(e.target.value); setError(''); }}
                onKeyDown={e => e.key === 'Enter' && submitIdea()}
                placeholder="Behind the scenes of my week"
                className={`flex-1 min-w-0 bg-zinc-50 dark:bg-zinc-800 rounded-xl px-3 py-2 text-xs font-medium outline-none border ${error ? 'border-rose-300' : 'border-transparent'}`}
              />
              <button type="button" onClick={submitIdea} aria-label="Add idea" className="bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 p-2 rounded-xl">
                <Plus size={16} />
              </button>
            </div>
            {error && <div className="mt-1 text-[11px] font-bold text-rose-500">{error}</div>}
          </div>
        )}
      </div>}
    </div>
  );
}
