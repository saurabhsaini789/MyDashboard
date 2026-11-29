"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- projects are loosely-typed synced JSON */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, ListPlus, Plus, Printer, X } from 'lucide-react';
import type { SystemPulseData } from '@/lib/pulse-logic';
import { SYNC_KEYS } from '@/lib/sync-keys';
import { useStorageSubscription } from '@/hooks/useStorageSubscription';
import { localDateStr } from '@/lib/content-system';
import { addPlannedTask, PLAN_BUCKETS, REASON_LABEL, setPlanned, suggestions, todaysPlan, toggleDone, type PlanTask, type Suggestion, type SuggestReason } from '@/lib/today-plan';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EMPTY: any[] = [];

function daysFrom(today: string, date?: string): number | null {
  if (!date) return null;
  const a = new Date(today + 'T00:00:00').getTime();
  const b = new Date(date.slice(0, 10) + 'T00:00:00').getTime();
  return isNaN(b) ? null : Math.round((b - a) / 86400000);
}

/** "Due today" / "Due in 3 days" / "4 days overdue". */
function dueNote(today: string, due?: string): { text: string; overdue: boolean } | null {
  const d = daysFrom(today, due);
  if (d === null) return null;
  if (d < 0) return { text: `${-d} day${d === -1 ? '' : 's'} overdue`, overdue: true };
  if (d === 0) return { text: 'Due today', overdue: false };
  if (d === 1) return { text: 'Due tomorrow', overdue: false };
  return { text: `Due in ${d} days`, overdue: false };
}

function whenLabel(diff: number, date: string): string {
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  const d = new Date(date + 'T00:00:00');
  return diff < 7 ? DOW[d.getDay()] : `${d.getDate()} ${MON[d.getMonth()]}`;
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{children}</div>
);

function PlanRow({ task, today, projects }: { task: PlanTask; today: string; projects: any[] }) {
  const due = task.isCompleted ? null : dueNote(today, task.dueDate);
  return (
    <li className="group flex items-start gap-3 py-3 first:pt-0">
      <button
        type="button"
        onClick={() => toggleDone(projects, task.projectId, task.taskId)}
        aria-label={task.isCompleted ? 'Mark as not done' : 'Mark as done'}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${task.isCompleted ? 'border-teal-500 bg-teal-500 text-white' : 'border-zinc-300 hover:border-teal-500 dark:border-zinc-600'}`}
      >
        {task.isCompleted && <Check size={12} strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={`text-[15px] font-medium leading-snug ${task.isCompleted ? 'text-zinc-400 line-through' : 'text-zinc-900 dark:text-zinc-100'}`}>{task.title}</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          {task.projectTitle}
          {due && <> · <span className={due.overdue ? 'text-rose-600 dark:text-rose-400' : ''}>{due.text}</span></>}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setPlanned(projects, task.projectId, task.taskId, false)}
        title="Remove from today"
        className="mt-0.5 shrink-0 rounded-md p-1 text-zinc-300 opacity-0 transition hover:bg-zinc-100 hover:text-zinc-600 group-hover:opacity-100 dark:hover:bg-zinc-800"
      >
        <X size={14} />
      </button>
    </li>
  );
}

function Picker({ projects, today, onClose }: { projects: any[]; today: string; onClose: () => void }) {
  const [expanded, setExpanded] = useState<Set<SuggestReason>>(new Set());
  const [creating, setCreating] = useState(false);
  const toggleGroup = (r: SuggestReason) => setExpanded(prev => { const n = new Set(prev); if (n.has(r)) n.delete(r); else n.add(r); return n; });
  const plan = todaysPlan(projects, today);
  const list = suggestions(projects, today);
  const groups = new Map<SuggestReason, Suggestion[]>();
  list.forEach(s => groups.set(s.reason, [...(groups.get(s.reason) || []), s]));
  const openCount = plan.filter(t => !t.isCompleted).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-3xl bg-white shadow-2xl dark:bg-zinc-900" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-zinc-100 px-7 py-5 dark:border-zinc-800">
          <div>
            <h3 className="text-lg font-semibold">Plan my day</h3>
            <p className="mt-0.5 text-sm text-zinc-500">
              Pick 3–5 tasks to focus on today.{' '}
              <span className={openCount > 5 ? 'text-amber-600 dark:text-amber-400' : ''}>{openCount} picked</span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">Done</button>
        </div>

        <div className="custom-scrollbar flex-1 overflow-y-auto px-7 py-5">
          {creating ? (
            <NewTaskForm projects={projects} today={today} onDone={() => setCreating(false)} />
          ) : (
            <button type="button" onClick={() => setCreating(true)} className="mb-6 flex w-full items-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-semibold text-teal-600 hover:border-teal-400 hover:bg-teal-50/50 dark:border-zinc-700 dark:text-teal-400 dark:hover:bg-teal-500/5">
              <Plus size={15} /> New task
              <span className="font-normal text-zinc-400">— add one that isn&apos;t in a project yet</span>
            </button>
          )}

          {plan.length > 0 && (
            <section className="mb-6">
              <Label>On today&apos;s plan</Label>
              <ul className="mt-2 space-y-1">
                {plan.map(t => (
                  <PickRow key={t.taskId} task={t} added projects={projects} today={today} />
                ))}
              </ul>
            </section>
          )}

          {list.length === 0 && <p className="py-6 text-center text-sm text-zinc-500">No open tasks. Add tasks to a project on the Goals page.</p>}

          {[...groups.entries()].map(([reason, items]) => {
            // "Other" starts hidden; every other group shows its first 6.
            const open = expanded.has(reason);
            const limit = reason === 'other' ? 0 : 6;
            const shown = open ? items : items.slice(0, limit);
            return (
              <section key={reason} className="mb-6 last:mb-0">
                <div className="flex items-baseline justify-between">
                  <Label>{REASON_LABEL[reason]} · {items.length}</Label>
                  {items.length > limit && (
                    <button type="button" onClick={() => toggleGroup(reason)} className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                      {open ? 'Show less' : `Show all ${items.length}`}
                    </button>
                  )}
                </div>
                {shown.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {shown.map(t => <PickRow key={t.taskId} task={t} added={false} projects={projects} today={today} />)}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const NEW_PROJECT = '__new__';
const field = 'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500/40 dark:border-zinc-700 dark:bg-zinc-950';
const fieldLabel = 'mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-400';

function endOfMonth(today: string): string {
  const d = new Date(today + 'T00:00:00');
  return localDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

/** Writes a brand-new task onto today's plan, in an existing project or one made on the spot. */
function NewTaskForm({ projects, today, onDone }: { projects: any[]; today: string; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [bucket, setBucket] = useState('Admin');
  const openIn = (b: string) => projects.filter(p => p.bucketId === b && !p.isCompleted && p.status !== 'completed');
  const [projectId, setProjectId] = useState<string>(() => openIn('Admin')[0]?.id || NEW_PROJECT);
  const [projectTitle, setProjectTitle] = useState('');
  const [projectDue, setProjectDue] = useState(endOfMonth(today));
  const [error, setError] = useState('');
  const options = openIn(bucket);
  const isNew = projectId === NEW_PROJECT;

  const pickBucket = (b: string) => {
    setBucket(b);
    setProjectId(openIn(b)[0]?.id || NEW_PROJECT);
    setError('');
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError('Write the task first'); return; }
    if (isNew && !projectTitle.trim()) { setError('Name the new project'); return; }
    if (isNew && !projectDue) { setError('Give the new project a due date'); return; }
    addPlannedTask(
      projects,
      { title: title.trim(), dueDate: due || undefined },
      isNew ? { newProject: { title: projectTitle.trim(), bucketId: bucket, dueDate: projectDue } } : { projectId },
    );
    onDone();
  };

  return (
    <form onSubmit={save} className="mb-6 space-y-3 rounded-2xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-500/30 dark:bg-teal-500/5">
      <div>
        <label className={fieldLabel} htmlFor="plan-new-task">New task</label>
        <input id="plan-new-task" autoFocus value={title} onChange={e => { setTitle(e.target.value); setError(''); }} placeholder="What needs doing?" className={field} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block">
          <span className={fieldLabel}>Bucket</span>
          <select value={bucket} onChange={e => pickBucket(e.target.value)} className={field}>
            {PLAN_BUCKETS.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={fieldLabel}>Project</span>
          <select value={projectId} onChange={e => { setProjectId(e.target.value); setError(''); }} className={field}>
            {options.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
            <option value={NEW_PROJECT}>+ New project…</option>
          </select>
        </label>
        <label className="block">
          <span className={fieldLabel}>Task due (optional)</span>
          <input type="date" value={due} onChange={e => setDue(e.target.value)} className={field} />
        </label>
      </div>
      {isNew && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block sm:col-span-2">
            <span className={fieldLabel}>New project in {bucket}</span>
            <input value={projectTitle} onChange={e => { setProjectTitle(e.target.value); setError(''); }} placeholder="Project name" className={field} />
          </label>
          <label className="block">
            <span className={fieldLabel}>Project due</span>
            <input type="date" value={projectDue} onChange={e => setProjectDue(e.target.value)} className={field} />
          </label>
        </div>
      )}
      <div className="flex items-center justify-end gap-2">
        {error && <span className="mr-auto text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</span>}
        <button type="button" onClick={onDone} className="rounded-xl px-3 py-2 text-sm font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">Cancel</button>
        <button type="submit" className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700">Add to today</button>
      </div>
    </form>
  );
}

function PickRow({ task, added, projects, today }: { task: PlanTask; added: boolean; projects: any[]; today: string }) {
  const due = task.isCompleted ? null : dueNote(today, task.dueDate);
  return (
    <li>
      <button
        type="button"
        onClick={() => setPlanned(projects, task.projectId, task.taskId, !added)}
        className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${added ? 'bg-teal-50 dark:bg-teal-500/10' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'}`}
      >
        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${added ? 'bg-teal-500 text-white' : 'border border-zinc-300 text-zinc-400 dark:border-zinc-600'}`}>
          {added ? <Check size={12} strokeWidth={3} /> : <Plus size={12} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-sm leading-snug ${task.isCompleted ? 'text-zinc-400 line-through' : 'text-zinc-900 dark:text-zinc-100'}`}>{task.title}</span>
          <span className="mt-0.5 block text-xs text-zinc-400">
            {task.projectTitle}
            {due && <> · <span className={due.overdue ? 'text-rose-600 dark:text-rose-400' : ''}>{due.text}</span></>}
          </span>
        </span>
      </button>
    </li>
  );
}

type Upcoming = SystemPulseData['upcomingMilestones'];

/** Shared card shell so the three Today Actions columns line up. */
export const CARD = 'h-full rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-zinc-900 flex flex-col min-w-0';

const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

const blankRow = '<li><span class="box"></span><div class="blank"></div></li>';

/** Opens an A4 print view of today's plan; the browser's print dialog can save it as PDF. */
function printPlan(plan: PlanTask[], upcoming: Upcoming, today: string, dateLabel: string) {
  const rows = plan.length
    ? plan.map(t => {
        const due = t.isCompleted ? null : dueNote(today, t.dueDate);
        return `<li><span class="box">${t.isCompleted ? '&#10003;' : ''}</span><div><div class="t${t.isCompleted ? ' done' : ''}">${esc(t.title)}</div><div class="m">${esc(t.projectTitle)}${due ? ` · <span class="${due.overdue ? 'od' : ''}">${due.text}</span>` : ''}</div></div></li>`;
      }).join('')
    : blankRow.repeat(5);
  const coming = upcoming.slice(0, 6).map(u =>
    `<tr><td class="w">${whenLabel(u.diff, u.dueDate)}</td><td>${u.kind === 'start' ? '<b>Starts</b> ' : ''}${esc(u.title)}<div class="m">${esc(u.kind === 'project' ? `Project · ${u.bucket}` : u.parent || '')}</div></td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Today's plan — ${esc(dateLabel)}</title><style>
    @page { size: A4; margin: 18mm 16mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #18181b; margin: 0; }
    h1 { font-size: 26px; margin: 0; } .date { color: #71717a; font-size: 14px; margin-top: 4px; }
    h2 { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #71717a; margin: 28px 0 10px; }
    ul { list-style: none; padding: 0; margin: 0; }
    li { display: flex; gap: 14px; align-items: flex-start; padding: 12px 0; border-bottom: 1px solid #e4e4e7; break-inside: avoid; }
    .box { width: 18px; height: 18px; border: 1.6px solid #52525b; border-radius: 4px; flex: none; margin-top: 2px; font-size: 13px; line-height: 15px; text-align: center; }
    .t { font-size: 16px; font-weight: 500; line-height: 1.35; } .t.done { text-decoration: line-through; color: #a1a1aa; }
    .m { font-size: 12px; color: #71717a; margin-top: 3px; } .od { color: #e11d48; }
    .blank { flex: 1; height: 20px; }
    .notes div { border-bottom: 1px solid #e4e4e7; height: 30px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; } td { padding: 7px 0; border-bottom: 1px solid #f4f4f5; vertical-align: top; } td.w { width: 90px; color: #52525b; font-weight: 600; }
  </style></head><body>
    <h1>Today's plan</h1><div class="date">${esc(dateLabel)}</div>
    <h2>Focus</h2><ul>${rows}</ul>
    <h2>Also today</h2><ul>${blankRow.repeat(3)}</ul>
    <h2>Notes</h2><div class="notes">${'<div></div>'.repeat(6)}</div>
    ${coming ? `<h2>Coming up</h2><table>${coming}</table>` : ''}
  </body></html>`;
  const w = window.open('', '_blank', 'width=820,height=1000');
  if (!w) { alert('Allow pop-ups for this site to print your plan.'); return; }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

export function TodayPlan({ upcoming }: { upcoming: Upcoming }) {
  const projects = useStorageSubscription<any[]>(SYNC_KEYS.GOALS_PROJECTS, EMPTY);
  const [picking, setPicking] = useState(false);
  const today = localDateStr();
  const now = new Date(today + 'T00:00:00');
  const dateLabel = `${DAY_FULL[now.getDay()]} ${now.getDate()} ${MONTH_FULL[now.getMonth()]}`;
  const plan = todaysPlan(projects, today);
  const done = plan.filter(t => t.isCompleted).length;
  const carried = suggestions(projects, today).filter(s => s.reason === 'carried').length;

  return (
    <div className={CARD}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Today</h2>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => printPlan(plan, upcoming, today, dateLabel)} title="Print today's plan on A4, or save it as PDF" className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
            <Printer size={14} /> Print
          </button>
          {plan.length > 0 && (
            <button type="button" onClick={() => setPicking(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400">
              <ListPlus size={14} /> Edit plan
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 flex h-10 flex-col justify-center rounded-xl bg-zinc-50 px-3 dark:bg-zinc-800/50">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-zinc-600 dark:text-zinc-300">{dateLabel}</span>
          {plan.length > 0 && <span className="tabular-nums text-zinc-500">{done} of {plan.length} done</span>}
        </div>
        {plan.length > 0 && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-zinc-200/70 dark:bg-zinc-700">
            <div className="h-full rounded-full bg-teal-500 transition-all duration-700" style={{ width: `${(done / plan.length) * 100}%` }} />
          </div>
        )}
      </div>

      {plan.length > 0 ? (
        <ul className="custom-scrollbar flex-1 divide-y divide-zinc-100 lg:max-h-[420px] lg:overflow-y-auto lg:pr-1 dark:divide-zinc-800">
          {plan.map(t => <PlanRow key={t.taskId} task={t} today={today} projects={projects} />)}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col items-start justify-center gap-2 rounded-2xl border border-dashed border-zinc-200 p-6 dark:border-zinc-800">
          <p className="text-[15px] font-medium text-zinc-800 dark:text-zinc-100">What will you get done today?</p>
          <p className="text-xs text-zinc-500">
            Pick 3–5 tasks to focus on.
            {carried > 0 && <> {carried} task{carried === 1 ? '' : 's'} left over from an earlier plan.</>}
          </p>
          <button type="button" onClick={() => setPicking(true)} className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700">
            <ListPlus size={15} /> Plan my day
          </button>
        </div>
      )}

      {picking && <Picker projects={projects} today={today} onClose={() => setPicking(false)} />}
    </div>
  );
}

export function ComingUp({ upcoming }: { upcoming: Upcoming }) {
  return (
    <div className={CARD}>
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">Coming up</h2>
        <Link href="/goals" className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400">
          Goals <ArrowUpRight size={13} />
        </Link>
      </div>

      <div className="mb-4 flex h-10 items-center rounded-xl bg-zinc-50 px-3 text-xs font-semibold text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-300">
        Due or starting in the next 30 days
      </div>

      {upcoming.length ? (
        <ul className="custom-scrollbar flex-1 divide-y divide-zinc-100 lg:max-h-[420px] lg:overflow-y-auto lg:pr-1 dark:divide-zinc-800">
          {upcoming.map(ms => (
            <li key={ms.id} className="flex gap-4 py-3 first:pt-0">
              <span className={`w-[4.5rem] shrink-0 pt-0.5 text-xs font-semibold ${ms.diff === 0 ? 'text-teal-600 dark:text-teal-400' : 'text-zinc-500'}`}>
                {whenLabel(ms.diff, ms.dueDate)}
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-medium leading-snug text-zinc-900 dark:text-zinc-100">
                  {ms.kind === 'start' && <span className="mr-1.5 rounded bg-sky-50 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase text-sky-600 dark:bg-sky-500/10 dark:text-sky-300">Starts</span>}
                  {ms.title}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">{ms.kind === 'project' ? `Project · ${ms.bucket}` : ms.parent}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-500">Nothing due or starting in the next 30 days.</p>
      )}
    </div>
  );
}
