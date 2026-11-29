"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { setSyncedItem } from '@/lib/storage';
import { Modal } from '../ui/Modal';
import { DynamicForm } from '../ui/DynamicForm';
import { Text } from '../ui/Text';
import { Baby, Flame, Zap, Sunrise, Sun, Moon, Sparkles, Pencil, X } from 'lucide-react';
import { useStorageSubscription } from '@/hooks/useStorageSubscription';
import { HabitDetailPanel } from './HabitDetailPanel';

type HabitStatus = 'none' | 'done' | 'missed';
type HabitPeriod = 'Morning' | 'Midday' | 'Evening' | 'Anytime';

interface Habit {
  id: string;
  name: string;
  records: Record<string, HabitStatus[]>;
  monthScope?: string[];
  monthlyTarget?: number; // e.g. 5 = aim for 5 times this month
  time?: string; // HH:MM, 24-hour
  period?: HabitPeriod;
}

const PERIOD_ORDER: HabitPeriod[] = ['Morning', 'Midday', 'Evening', 'Anytime'];

const PERIOD_META: Record<HabitPeriod, { icon: React.ElementType; color: string }> = {
  Morning: { icon: Sunrise, color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
  Midday: { icon: Sun, color: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20' },
  Evening: { icon: Moon, color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
  Anytime: { icon: Sparkles, color: 'text-zinc-400 bg-zinc-100 dark:bg-zinc-800' },
};

/**
 * Turns blank days red for every daily habit in one month, from day 1 up to `lastIdx` (inclusive).
 * Green and red days are left as they are. Habits with a monthly target are skipped,
 * since a blank day isn't a miss for them.
 */
const fillMissed = (habits: Habit[], monthKey: string, daysInMonth: number, lastIdx: number) => {
  let cells = 0;
  let habitsTouched = 0;
  const next = habits.map(h => {
    const inScope = !h.monthScope || h.monthScope.length === 0 || h.monthScope.includes(monthKey);
    if (!inScope || (h.monthlyTarget && h.monthlyTarget > 0)) return h;
    const days: HabitStatus[] = h.records?.[monthKey] ? [...h.records[monthKey]] : Array(daysInMonth).fill('none');
    let changed = 0;
    for (let i = 0; i <= lastIdx; i++) {
      if (!days[i] || days[i] === 'none') { days[i] = 'missed'; changed++; }
    }
    if (!changed) return h;
    cells += changed;
    habitsTouched++;
    return { ...h, records: { ...h.records, [monthKey]: days } };
  });
  return { next, cells, habitsTouched };
};

const getHabitPeriod = (h: Habit): HabitPeriod =>
  h.period && (PERIOD_ORDER as string[]).includes(h.period) ? h.period : 'Anytime';

// Sort by period (Morning → Midday → Evening → Anytime), then by time ascending within each period.
// Habits without a time keep a stable position after timed habits in the same period.
const sortHabitsByTime = (habits: Habit[]): Habit[] => {
  return [...habits].sort((a, b) => {
    const pA = PERIOD_ORDER.indexOf(getHabitPeriod(a));
    const pB = PERIOD_ORDER.indexOf(getHabitPeriod(b));
    if (pA !== pB) return pA - pB;
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time) return -1;
    if (b.time) return 1;
    return 0;
  });
};

const formatTime12 = (time: string): string => {
  const [hStr, mStr] = time.split(':');
  const h = parseInt(hStr, 10);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
};

const defaultInitialHabits: Habit[] = [
  { id: '1', name: 'No Phone AM', records: {} },
  { id: '2', name: 'No Fap', records: {} },
  { id: '3', name: 'Brush AM', records: {} },
  { id: '4', name: 'Shower AM', records: {} },
  { id: '5', name: 'Exercise AM', records: {} },
  { id: '6', name: 'Meditate AM', records: {} },
  { id: '7', name: 'Work Log', records: {} },
  { id: '8', name: 'Home Call', records: {} },
  { id: '9', name: 'Book (Eng)', records: {} },
  { id: '10', name: 'Book (Hin)', records: {} },
  { id: '11', name: 'Side Project', records: {} },
  { id: '12', name: 'Portfolio', records: {} },
  { id: '13', name: 'Learning', records: {} },
  { id: '15', name: 'Insta Post', records: {} },
  { id: '16', name: 'LinkedIn Post', records: {} },
  { id: '17', name: 'LinkedIn Network', records: {} },
  { id: '18', name: 'Exercise PM', records: {} },
  { id: '19', name: 'Meditate PM', records: {} },
  { id: '20', name: 'Daily Log', records: {} },
  { id: '21', name: 'Brush PM', records: {} },
  { id: '22', name: 'No Phone PM', records: {} },
  { id: '23', name: 'Activity', records: {} },
  { id: '24', name: 'Adventure', records: {} },
];

const HabitRow = React.memo(({
  habit,
  monthKey,
  daysInMonth,
  isCurrentViewRealTodayMonth,
  todayDateIndex,
  onDayClick,
  onHabitSelect,
  onDelete,
  onEdit,
  calcStreak
}: {
  habit: Habit,
  monthKey: string,
  daysInMonth: number,
  isCurrentViewRealTodayMonth: boolean,
  todayDateIndex: number,
  onDayClick: (habitId: string, dayIndex: number, e: React.MouseEvent) => void,
  onHabitSelect?: (habit: Habit) => void,
  onDelete: (habit: Habit) => void,
  onEdit: (habit: Habit) => void,
  calcStreak: (habit: Habit) => number
}) => {
  const [viewYear, viewMonth] = monthKey.split('-').map(Number);
  const days = habit.records?.[monthKey] || [];
  const completed = days.filter((d: string) => d === 'done').length;
  const missed = days.filter((d: string) => d === 'missed').length;
  const score = completed - missed;
  const streak = useMemo(() => calcStreak(habit), [habit, calcStreak]);
  const hasTarget = habit.monthlyTarget && habit.monthlyTarget > 0;
  const targetMet = hasTarget && completed >= habit.monthlyTarget!;
  const periodMeta = PERIOD_META[getHabitPeriod(habit)];
  const PeriodIcon = periodMeta.icon;

  return (
    <tr className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 border-b border-zinc-100 dark:border-zinc-800/50 transition-colors">
      <td className="p-2 md:p-4 sticky left-0 z-20 bg-white dark:bg-zinc-900 group-hover:bg-zinc-50 dark:group-hover:bg-zinc-800/50 border-r border-zinc-100 dark:border-zinc-800/50 transition-colors w-[104px] max-w-[104px] md:w-[150px] md:max-w-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1 md:gap-2">
          <div
            className="flex items-start gap-1.5 cursor-pointer hover:text-teal-600 transition-colors min-w-0"
            onClick={() => onHabitSelect?.(habit)}
          >
            <span className={`shrink-0 inline-flex items-center justify-center w-4 h-4 md:w-5 md:h-5 rounded-full mt-0.5 ${periodMeta.color}`} title={getHabitPeriod(habit)}>
              <PeriodIcon className="w-2.5 h-2.5 md:w-3 md:h-3" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-xs md:text-sm text-zinc-900 dark:text-zinc-100 break-words leading-tight">{habit.name}</span>
              <div className="flex items-center gap-1 flex-wrap mt-0.5">
                {streak >= 2 && <span className="text-[9px] md:text-[10px] bg-orange-50 dark:bg-orange-900/30 text-orange-500 dark:text-orange-400 px-1 md:px-1.5 py-0.5 rounded-full shrink-0"><Flame className="w-2.5 h-2.5 inline" />{streak}</span>}
                {habit.time && <span className="text-[9px] md:text-[10px] font-normal normal-case text-zinc-400 shrink-0">{formatTime12(habit.time)}</span>}
              </div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-1 shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(habit);
              }}
              className="text-zinc-300 hover:text-teal-500 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(habit);
              }}
              className="text-zinc-300 hover:text-red-500 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </td>
      {Array.from({ length: daysInMonth }).map((_, i) => {
        const isFuture = new Date(viewYear, viewMonth, i + 1) > new Date();
        const status = isFuture ? 'none' : (days[i] || 'none');
        return (
          <td key={i} className={`p-0.5 text-center transition-colors duration-300 ${isCurrentViewRealTodayMonth && i === todayDateIndex ? 'bg-teal-500/10 dark:bg-teal-500/20 border-x border-teal-500/10 dark:border-teal-500/20' : ''}`}>
            <button
              onClick={e => !isFuture && onDayClick(habit.id, i, e)}
              disabled={isFuture}
              aria-disabled={isFuture}
              className={`w-10 h-10 md:w-8 md:h-8 rounded-full transition-all flex items-center justify-center group mx-auto ${isFuture ? 'cursor-default' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'}`}
            >
              <div className={`rounded-full transition-all ${
                status === 'done'
                  ? 'w-4 h-4 md:w-3 md:h-3 bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                  : status === 'missed'
                    ? 'w-4 h-4 md:w-3 md:h-3 bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]'
                    : 'w-2 h-2 md:w-1.5 md:h-1.5 bg-zinc-200 dark:bg-zinc-700 group-hover:scale-125'
              }`} />
            </button>
          </td>
        );
      })}
      <td className="p-4 sticky right-0 z-10 bg-white dark:bg-zinc-900 border-l border-zinc-100 dark:border-zinc-800/50 text-right hidden md:table-cell">
        {hasTarget ? (
          <div className="flex flex-col items-end gap-1">
            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              targetMet
                ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-teal-400'
                : completed > 0
                  ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
            }`}>
              {completed}<span className="opacity-50">/{habit.monthlyTarget}</span>
              {targetMet && <span className="ml-1">✓</span>}
            </span>
            <div className="w-12 h-1 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  targetMet ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                style={{ width: `${Math.min(100, (completed / habit.monthlyTarget!) * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${score > 0 ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-teal-400' : score < 0 ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'}`}>
            {score > 0 ? `+${score}` : score}
          </span>
        )}
      </td>
    </tr>
  );
});

HabitRow.displayName = 'HabitRow';

export function Habits() {
  const rawHabits = useStorageSubscription<any[]>('os_habits', []);
  
  // Migration & Default logic
  const syncedHabits = useMemo(() => {
    if (!rawHabits || rawHabits.length === 0) return defaultInitialHabits;
    
    return rawHabits.map((h: any) => {
      const records = h.records || {};
      
      // Migrate legacy boolean arrays
      if (h.days) {
        const legacyKey = `${new Date().getFullYear()}-${new Date().getMonth()}`;
        if (!records[legacyKey]) {
           records[legacyKey] = h.days.map((d: any) => d === true ? 'done' : d === false ? 'none' : d);
        }
        delete h.days;
      }
      
      return { ...h, records };
    });
  }, [rawHabits]);

  // Local state for optimistic updates
  const [localHabits, setLocalHabits] = useState<Habit[]>(syncedHabits);
  const [isFirstRender, setIsFirstRender] = useState(true);

  // Sync local habits with storage when storage changes (external update)
  useEffect(() => {
    if (isFirstRender) {
      setLocalHabits(syncedHabits);
      setIsFirstRender(false);
      return;
    }
    // Only update local state if it differs from synced state (avoid overwriting during local edits)
    const syncedJson = JSON.stringify(syncedHabits);
    const localJson = JSON.stringify(localHabits);
    if (syncedJson !== localJson) {
      setLocalHabits(syncedHabits);
    }
  }, [syncedHabits]);

  // Debounced storage sync
  useEffect(() => {
    const timer = setTimeout(() => {
      const syncedJson = JSON.stringify(syncedHabits);
      const localJson = JSON.stringify(localHabits);
      if (localJson !== syncedJson) {
        setSyncedItem('os_habits', localJson);
      }
    }, 800); // 800ms debounce
    return () => clearTimeout(timer);
  }, [localHabits, syncedHabits]);

  const [currentDate, setCurrentDate] = useState(new Date());
  const [isAddingHabit, setIsAddingHabit] = useState(false);
  const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [selectedHabit, setSelectedHabit] = useState<Habit | null>(null);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitTarget, setNewHabitTarget] = useState<number | ''>('');
  const [newHabitTime, setNewHabitTime] = useState('');
  const [newHabitPeriod, setNewHabitPeriod] = useState<HabitPeriod>('Anytime');
  const [editName, setEditName] = useState('');
  const [editTarget, setEditTarget] = useState<number | ''>('');
  const [editTime, setEditTime] = useState('');
  const [editPeriod, setEditPeriod] = useState<HabitPeriod>('Anytime');
  const [selectedScope, setSelectedScope] = useState<'this-month' | 'next-1' | 'next-2' | 'next-3' | 'next-6' | 'this-year' | 'all'>('this-month');
  const [isFillTodayConfirm, setIsFillTodayConfirm] = useState(false);
  const [isMissConfirm, setIsMissConfirm] = useState(false);
  const [missIncludeToday, setMissIncludeToday] = useState(false);
  const [missUndo, setMissUndo] = useState<{ before: Habit[]; cells: number } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const monthKey = `${currentYear}-${currentMonth}`;

  // For highlighting today
  const realToday = new Date();
  const isCurrentViewRealTodayMonth = realToday.getFullYear() === currentYear && realToday.getMonth() === currentMonth;
  const todayDateIndex = realToday.getDate() - 1;

  const updateHabits = (newHabits: Habit[]) => {
    setLocalHabits(newHabits);
  };

  const getScopeMonths = (scope: typeof selectedScope, baseDate: Date) => {
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const months: string[] = [];
    if (scope === 'all') return undefined;

    let count = 0;
    if (scope === 'this-month') count = 1;
    else if (scope === 'next-1') count = 2;
    else if (scope === 'next-2') count = 3;
    else if (scope === 'next-3') count = 4;
    else if (scope === 'next-6') count = 7;
    else if (scope === 'this-year') count = 12 - month;

    for (let i = 0; i < count; i++) {
      const d = new Date(year, month + i, 1);
      months.push(`${d.getFullYear()}-${d.getMonth()}`);
    }
    return months;
  };

  const handleAddHabit = () => {
    if (!newHabitName.trim()) return;
    const scope = getScopeMonths(selectedScope, currentDate);
    const newHabit: Habit = {
      id: Math.random().toString(36).substr(2, 9),
      name: newHabitName.trim(),
      records: {},
      monthScope: scope,
      period: newHabitPeriod,
      ...(newHabitTime ? { time: newHabitTime } : {}),
      ...(newHabitTarget !== '' && newHabitTarget > 0 ? { monthlyTarget: Number(newHabitTarget) } : {}),
    };
    updateHabits([...localHabits, newHabit]);
    setNewHabitName('');
    setNewHabitTarget('');
    setNewHabitTime('');
    setNewHabitPeriod('Anytime');
    setIsAddingHabit(false);
  };

  const startEditingHabit = (habit: Habit) => {
    setEditingHabit(habit);
    setEditName(habit.name);
    setEditTarget(habit.monthlyTarget ?? '');
    setEditTime(habit.time || '');
    setEditPeriod(getHabitPeriod(habit));
  };

  const handleEditHabit = () => {
    if (!editingHabit || !editName.trim()) return;
    updateHabits(localHabits.map(h => h.id === editingHabit.id ? {
      ...h,
      name: editName.trim(),
      period: editPeriod,
      time: editTime || undefined,
      monthlyTarget: editTarget !== '' && editTarget > 0 ? Number(editTarget) : undefined,
    } : h));
    setEditingHabit(null);
  };

  const handleDeleteHabit = () => {
    if (!habitToDelete) return;
    if (selectedScope === 'all') {
      updateHabits(localHabits.filter(h => h.id !== habitToDelete.id));
    } else {
      const monthsToRemove = getScopeMonths(selectedScope, currentDate) || [];
      updateHabits(localHabits.map(h => {
        if (h.id === habitToDelete.id) {
          return {
            ...h,
            monthScope: (h.monthScope || []).filter((m: string) => !monthsToRemove.includes(m))
          };
        }
        return h;
      }).filter(h => !h.monthScope || h.monthScope.length > 0)); 
    }
    setHabitToDelete(null);
  };

  const visibleHabits = useMemo(() => sortHabitsByTime(localHabits.filter(h => {
    if (!h.monthScope || h.monthScope.length === 0) return true;
    return h.monthScope.includes(monthKey);
  })), [localHabits, monthKey]);

  const handleDayClick = useCallback((habitId: string, dayIndex: number, e: React.MouseEvent) => {
    e.preventDefault();
    const [viewYear, viewMonth] = monthKey.split('-').map(Number);
    if (new Date(viewYear, viewMonth, dayIndex + 1) > new Date()) return;
    if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }

    setLocalHabits(prev => prev.map(h => {
      if (h.id === habitId) {
        const newRecords = { ...h.records };
        const monthDays = newRecords[monthKey] ? [...newRecords[monthKey]] : Array(daysInMonth).fill('none');
        const current = monthDays[dayIndex];
        
        if (current === 'none') monthDays[dayIndex] = 'done';
        else if (current === 'done') monthDays[dayIndex] = 'missed';
        else monthDays[dayIndex] = 'none';
        
        newRecords[monthKey] = monthDays;
        return { ...h, records: newRecords };
      }
      return h;
    }));
  }, [monthKey, daysInMonth]);

  const handleFillToday = useCallback(() => {
    if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
      navigator.vibrate([10, 30, 10]);
    }
    const today = new Date();
    const tKey = `${today.getFullYear()}-${today.getMonth()}`;
    const tIdx = today.getDate() - 1;
    const tDays = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

    setLocalHabits(prev => prev.map(h => {
      const isActive = !h.monthScope || h.monthScope.length === 0 || h.monthScope.includes(tKey);
      if (!isActive) return h;
      const newRecords = { ...h.records };
      const monthDays = newRecords[tKey] ? [...newRecords[tKey]] : Array(tDays).fill('none');
      monthDays[tIdx] = 'done';
      newRecords[tKey] = monthDays;
      return { ...h, records: newRecords };
    }));
    setIsFillTodayConfirm(false);
  }, []);

  // "Mark rest missed": this month up to yesterday (or today), or all of a past month. Never future days.
  const isPastMonth = currentYear < realToday.getFullYear() || (currentYear === realToday.getFullYear() && currentMonth < realToday.getMonth());
  const missLastIdx = isPastMonth ? daysInMonth - 1 : isCurrentViewRealTodayMonth ? (missIncludeToday ? todayDateIndex : todayDateIndex - 1) : -1;
  const missPreview = useMemo(
    () => (missLastIdx >= 0 ? fillMissed(localHabits, monthKey, daysInMonth, missLastIdx) : { next: localHabits, cells: 0, habitsTouched: 0 }),
    [localHabits, monthKey, daysInMonth, missLastIdx]
  );
  const skippedTargetHabits = visibleHabits.filter(h => h.monthlyTarget && h.monthlyTarget > 0).length;

  const handleMarkMissed = () => {
    if (!missPreview.cells) { setIsMissConfirm(false); return; }
    setMissUndo({ before: localHabits, cells: missPreview.cells });
    setLocalHabits(missPreview.next);
    setIsMissConfirm(false);
  };

  useEffect(() => {
    if (!missUndo) return;
    const t = setTimeout(() => setMissUndo(null), 10000);
    return () => clearTimeout(t);
  }, [missUndo]);

  const datesOfMonth = Array.from({ length: daysInMonth }, (_, i) => ({
    date: i + 1,
    dayName: new Date(currentYear, currentMonth, i + 1).toLocaleDateString('en-US', { weekday: 'short' }),
  }));

  const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString('en-US', { month: 'long' }));
  const years = Array.from({ length: 10 }, (_, i) => 2026 + i);

  useEffect(() => {
    if (isCurrentViewRealTodayMonth && scrollContainerRef.current) {
        const timer = setTimeout(() => {
          const container = scrollContainerRef.current;
          if (!container) return;
          
          const todayElement = container.querySelector(`[data-date-index="${todayDateIndex}"]`) as HTMLElement;
          if (todayElement) {
            const isMobile = window.innerWidth < 768;
            
            let scrollPosition = 0;
            if (isMobile) {
              // Centered in the second half of the screen (excluding the 150px habit column)
              const habitColumnWidth = 150;
              const containerWidth = container.offsetWidth;
              const visibleWidth = containerWidth - habitColumnWidth;
              const centerOfVisible = habitColumnWidth + (visibleWidth / 2);
              const todayCenter = todayElement.offsetLeft + (todayElement.offsetWidth / 2);
              scrollPosition = todayCenter - centerOfVisible;
            } else {
              // Standard center for desktop
              scrollPosition = todayElement.offsetLeft - container.offsetWidth / 2 + todayElement.offsetWidth / 2;
            }
            
            container.scrollTo({ left: scrollPosition, behavior: 'smooth' });
          }
        }, 100); // 100ms delay to ensure layout is ready
        return () => clearTimeout(timer);
    }
  }, [currentMonth, currentYear, isCurrentViewRealTodayMonth, todayDateIndex, visibleHabits.length]);

  const calcCurrentStreak = useCallback((habit: Habit): number => {
    const today = new Date();
    const streakDate = new Date(today);
    const todayKey = `${today.getFullYear()}-${today.getMonth()}`;
    const todayStatus = habit.records?.[todayKey]?.[today.getDate() - 1];

    if (!todayStatus || todayStatus === 'none') streakDate.setDate(streakDate.getDate() - 1);

    let streak = 0;
    for (let i = 0; i < 500; i++) {
        const k = `${streakDate.getFullYear()}-${streakDate.getMonth()}`;
        const idx = streakDate.getDate() - 1;
        const isActive = !habit.monthScope || habit.monthScope.length === 0 || habit.monthScope.includes(k);
        if (!isActive) break;
        if (habit.records?.[k]?.[idx] === 'done') { streak++; streakDate.setDate(streakDate.getDate() - 1); }
        else break;
    }
    return streak;
  }, []);

  // Badge is now managed centrally by PulseDashboard (Priority Queue count)

  return (
    <div className="w-full pb-12 flex flex-col gap-4 font-bold uppercase">
      {/* Date Selectors & Actions */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 px-4 mb-4">
        <div className="flex gap-3">
          <select value={currentMonth} onChange={e => setCurrentDate(new Date(currentYear, parseInt(e.target.value), 1))} className="bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-xl border-none cursor-pointer">
            {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          <select value={currentYear} onChange={e => setCurrentDate(new Date(parseInt(e.target.value), currentMonth, 1))} className="bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-2 rounded-xl border-none cursor-pointer">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <button onClick={() => setIsAddingHabit(true)} className="bg-teal-500 text-white px-6 py-2.5 rounded-xl transition-all hover:scale-105">+ Add Habit</button>
          {isCurrentViewRealTodayMonth && <button onClick={() => setIsFillTodayConfirm(true)} className="bg-amber-500 text-white px-5 py-2.5 rounded-xl transition-all hover:scale-105"><Zap className="w-4 h-4 inline mr-2" />Today Done</button>}
          {(isCurrentViewRealTodayMonth || isPastMonth) && <button onClick={() => { setMissIncludeToday(false); setIsMissConfirm(true); }} className="bg-rose-500 text-white px-5 py-2.5 rounded-xl transition-all hover:scale-105"><X className="w-4 h-4 inline mr-2" />Mark Rest Missed</button>}
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm">
        <div ref={scrollContainerRef} className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-max">
            <thead className="sticky top-0 z-40 bg-zinc-50 dark:bg-zinc-900">
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="p-2 md:p-4 sticky left-0 top-0 z-50 bg-zinc-50 dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 w-[104px] max-w-[104px] md:w-[150px] md:max-w-none text-zinc-900 dark:text-zinc-100">Habit</th>
                {datesOfMonth.map((d, i) => (
                  <th 
                    key={i} 
                    data-date-index={i} 
                    className={`p-2 text-center text-[10px] min-w-[44px] md:min-w-[40px] transition-colors sticky top-0 bg-zinc-50 dark:bg-zinc-900 z-40 ${
                      isCurrentViewRealTodayMonth && i === todayDateIndex 
                        ? 'bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 border-x border-teal-500/10' 
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {d.dayName}<br/>{d.date}
                  </th>
                ))}
                <th className="p-4 sticky right-0 top-0 z-50 bg-zinc-50 dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 text-right hidden md:table-cell text-zinc-900 dark:text-zinc-100">Score</th>
              </tr>
            </thead>
            <tbody>
              {visibleHabits.map((h, i) => {
                const period = getHabitPeriod(h);
                const showDivider = i === 0 || getHabitPeriod(visibleHabits[i - 1]) !== period;
                const periodMeta = PERIOD_META[period];
                const PeriodIcon = periodMeta.icon;
                return (
                  <React.Fragment key={h.id}>
                    {showDivider && (
                      <tr>
                        <td colSpan={daysInMonth + 2} className={`py-1.5 text-[10px] font-black tracking-widest normal-case ${periodMeta.color}`}>
                          <span className="sticky left-0 z-20 inline-flex items-center gap-1.5 px-4">
                            <PeriodIcon className="w-3 h-3" />
                            {period}
                          </span>
                        </td>
                      </tr>
                    )}
                    <HabitRow
                      habit={h}
                      monthKey={monthKey}
                      daysInMonth={daysInMonth}
                      isCurrentViewRealTodayMonth={isCurrentViewRealTodayMonth}
                      todayDateIndex={todayDateIndex}
                      onDayClick={handleDayClick}
                      onHabitSelect={setSelectedHabit}
                      onDelete={setHabitToDelete}
                      onEdit={startEditingHabit}
                      calcStreak={calcCurrentStreak}
                    />
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={isAddingHabit} onClose={() => { setIsAddingHabit(false); setNewHabitName(''); setNewHabitTarget(''); setNewHabitTime(''); setNewHabitPeriod('Anytime'); }} title="New Habit" onSubmit={handleAddHabit}>
        <DynamicForm
          sections={[{ id: 'h', fields: [
            { name: 'name', label: 'Habit Name', type: 'text', required: true },
            { name: 'scope', label: 'Scope', type: 'select', options: [
              { value: 'this-month', label: 'This Month' },
              { value: 'all', label: 'All Time' }
            ]},
          ]}]}
          formData={{ name: newHabitName, scope: selectedScope }}
          onChange={(n, v) => { if (n === 'name') setNewHabitName(v); if (n === 'scope') setSelectedScope(v as any); }}
        />
        <TimePeriodFields time={newHabitTime} setTime={setNewHabitTime} period={newHabitPeriod} setPeriod={setNewHabitPeriod} />
        {/* Monthly Target — outside DynamicForm for number input control */}
        <div className="flex flex-col gap-1.5 mt-3">
          <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
            Monthly Target <span className="normal-case font-normal text-zinc-400">(optional)</span>
          </label>
          <div className="relative">
            <input
              type="number"
              min={1}
              max={31}
              placeholder="e.g. 5  (times per month)"
              value={newHabitTarget}
              onChange={e => setNewHabitTarget(e.target.value === '' ? '' : Math.min(31, Math.max(1, parseInt(e.target.value) || 1)))}
              className="w-full bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-3 py-2 rounded-xl text-sm border border-transparent focus:border-teal-500 focus:outline-none transition-colors"
            />
            {newHabitTarget !== '' && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 pointer-events-none">/ mo</span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
            Leave blank for a daily habit. Set a number to track partial-month goals (e.g. call home 8×/month).
          </p>
        </div>
      </Modal>

      {editingHabit && (
        <Modal isOpen={true} onClose={() => setEditingHabit(null)} title="Edit Habit" onSubmit={handleEditHabit}>
          <DynamicForm
            sections={[{ id: 'eh', fields: [
              { name: 'name', label: 'Habit Name', type: 'text', required: true },
            ]}]}
            formData={{ name: editName }}
            onChange={(n, v) => { if (n === 'name') setEditName(v); }}
          />
          <TimePeriodFields time={editTime} setTime={setEditTime} period={editPeriod} setPeriod={setEditPeriod} />
          <div className="flex flex-col gap-1.5 mt-3">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
              Monthly Target <span className="normal-case font-normal text-zinc-400">(optional)</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min={1}
                max={31}
                placeholder="e.g. 5  (times per month)"
                value={editTarget}
                onChange={e => setEditTarget(e.target.value === '' ? '' : Math.min(31, Math.max(1, parseInt(e.target.value) || 1)))}
                className="w-full bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-3 py-2 rounded-xl text-sm border border-transparent focus:border-teal-500 focus:outline-none transition-colors"
              />
              {editTarget !== '' && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 pointer-events-none">/ mo</span>
              )}
            </div>
          </div>
        </Modal>
      )}

      {habitToDelete && <Modal isOpen={true} onClose={()=>setHabitToDelete(null)} title="Delete Habit" onSubmit={handleDeleteHabit} submitText="Confirm Delete"><p>Delete <b>{habitToDelete.name}</b>?</p></Modal>}
      {isFillTodayConfirm && <Modal isOpen={true} onClose={()=>setIsFillTodayConfirm(false)} title="Fill Today" onSubmit={handleFillToday} submitText="Mark Done"><p>Mark all active habits as <b>done</b> for today?</p></Modal>}
      {isMissConfirm && (
        <Modal isOpen={true} onClose={() => setIsMissConfirm(false)} title="Mark Rest Missed" onSubmit={handleMarkMissed} submitText={missPreview.cells ? `Mark ${missPreview.cells} Missed` : 'Nothing to mark'} accentColor="rose" isSubmitDisabled={!missPreview.cells}>
          <div className="normal-case font-normal space-y-4 text-sm text-zinc-600 dark:text-zinc-300">
            {isCurrentViewRealTodayMonth && (
              <div className="flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
                {([[false, 'Up to yesterday'], [true, 'Include today']] as const).map(([v, t]) => (
                  <button key={t} type="button" onClick={() => setMissIncludeToday(v)} aria-pressed={missIncludeToday === v}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold ${missIncludeToday === v ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm' : 'text-zinc-500'}`}>
                    {t}
                  </button>
                ))}
              </div>
            )}
            <p>
              {missPreview.cells
                ? <>Turn <b className="text-rose-600 dark:text-rose-400">{missPreview.cells} blank {missPreview.cells === 1 ? 'box' : 'boxes'}</b> across {missPreview.habitsTouched} {missPreview.habitsTouched === 1 ? 'habit' : 'habits'} red, from the 1st {isPastMonth ? `to the end of ${months[currentMonth]}` : missIncludeToday ? 'to today' : 'to yesterday'}.</>
                : <>No blank days left {isPastMonth ? `in ${months[currentMonth]}` : missIncludeToday ? 'up to today' : 'up to yesterday'}.</>}
            </p>
            <p className="text-xs text-zinc-400">Green ticks stay as they are.{skippedTargetHabits > 0 && <> {skippedTargetHabits} {skippedTargetHabits === 1 ? 'habit' : 'habits'} with a monthly target {skippedTargetHabits === 1 ? 'is' : 'are'} skipped.</>}</p>
          </div>
        </Modal>
      )}
      {missUndo && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-4 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 pl-5 pr-2 py-2 rounded-2xl shadow-lg normal-case">
          <span className="text-sm font-medium">{missUndo.cells} marked missed</span>
          <button onClick={() => { setLocalHabits(missUndo.before); setMissUndo(null); }} className="px-3 py-1.5 rounded-xl text-sm font-bold text-rose-300 dark:text-rose-600 hover:bg-white/10 dark:hover:bg-zinc-900/10">Undo</button>
        </div>
      )}

      <HabitDetailPanel
        habit={selectedHabit}
        onClose={() => setSelectedHabit(null)}
        onEdit={selectedHabit ? () => {
          const h = selectedHabit;
          setSelectedHabit(null);
          startEditingHabit(h);
        } : undefined}
        onDelete={selectedHabit ? () => {
          const h = selectedHabit;
          setSelectedHabit(null);
          setHabitToDelete(h);
        } : undefined}
      />
    </div>
  );
}

function TimePeriodFields({ time, setTime, period, setPeriod }: {
  time: string;
  setTime: (v: string) => void;
  period: HabitPeriod;
  setPeriod: (v: HabitPeriod) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 mt-3">
      <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
        Time & Period <span className="normal-case font-normal text-zinc-400">(optional)</span>
      </label>
      <div className="flex gap-2">
        <input
          type="time"
          value={time}
          onChange={e => setTime(e.target.value)}
          className="bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-3 py-2 rounded-xl text-sm border border-transparent focus:border-teal-500 focus:outline-none transition-colors"
        />
        <div className="flex gap-1.5 flex-wrap">
          {PERIOD_ORDER.map(p => {
            const meta = PERIOD_META[p];
            const Icon = meta.icon;
            const active = period === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold normal-case transition-colors ${
                  active ? meta.color + ' ring-1 ring-inset ring-current' : 'text-zinc-400 bg-zinc-100 dark:bg-zinc-800 hover:text-zinc-600 dark:hover:text-zinc-300'
                }`}
              >
                <Icon className="w-3 h-3" />
                {p}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
        Period groups habits visually (Morning → Midday → Evening → Anytime); time fine-sorts within a period.
      </p>
    </div>
  );
}

import { Trash2 } from 'lucide-react';
