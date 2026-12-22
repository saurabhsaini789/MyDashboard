import type { Contact, ContactCategory, ContactInteraction, ContactStatus, ContactWarmth } from '@/types/contacts';
import { CATEGORY_LABEL, CONTACT_WARMTHS, INTERACTION_TYPES, STATUS_LABEL } from '@/types/contacts';
import { addDaysStr, daysFromToday, localDateStr } from '@/lib/content-system';

const CATEGORY_ALIASES: Record<string, ContactCategory> = { 'freelance-contact': 'freelance-lead' };
const STATUS_ALIASES: Record<string, ContactStatus> = { prospect: 'lead' };

/**
 * Maps known old category/status values to current ones. Other unknown values are
 * left as they are (only displayed as Other / Lead), so saving never erases them.
 */
export function normalizeContact(c: Contact): Contact {
  const category = CATEGORY_ALIASES[c.category] ?? c.category;
  const status = STATUS_ALIASES[c.status] ?? c.status;
  return category === c.category && status === c.status ? c : { ...c, category, status };
}

export const categoryOf = (c: Contact): ContactCategory =>
  Object.hasOwn(CATEGORY_LABEL, c.category) ? c.category : 'other';

export const statusOf = (c: Contact): ContactStatus =>
  Object.hasOwn(STATUS_LABEL, c.status) ? c.status : 'lead';

export const warmthOf = (c: Contact): ContactWarmth =>
  CONTACT_WARMTHS.find(w => w.value === c.warmth)?.value ?? 'warm';

export const interactionLabel = (type: string): string =>
  INTERACTION_TYPES.find(t => t.value === type)?.label ?? (type || 'Other');

/** Interaction history, newest first. On the same date, the one logged last comes first. */
export function interactionsOf(c: Contact): ContactInteraction[] {
  return Array.isArray(c.interactions)
    ? [...c.interactions].reverse().sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    : [];
}

/** Adds an interaction; lastContactDate always follows the newest one in the history. */
export function logInteraction(c: Contact, entry: ContactInteraction, nextFollowUpDate?: string): Contact {
  const next: Contact = {
    ...c,
    interactions: [...(Array.isArray(c.interactions) ? c.interactions : []), entry],
    nextFollowUpDate,
  };
  return { ...next, lastContactDate: interactionsOf(next)[0].date };
}

export const defaultFollowUp = (date: string, warmth: ContactWarmth): string =>
  date ? addDaysStr(date, CONTACT_WARMTHS.find(w => w.value === warmth)!.followUpDays) : '';

/** One week later than the follow-up date, or a week from today if it is overdue or not set. */
export function snoozedDate(c: Contact): string {
  const today = localDateStr();
  return addDaysStr(daysFromToday(c.nextFollowUpDate) > 0 ? c.nextFollowUpDate! : today, 7);
}

export type FollowUpGroup = 'overdue' | 'this-week' | 'later' | 'none';

/** "This week" means today and the next 7 days. */
export function followUpGroup(c: Contact): FollowUpGroup {
  const days = daysFromToday(c.nextFollowUpDate);
  if (Number.isNaN(days)) return 'none';
  if (days < 0) return 'overdue';
  return days <= 7 ? 'this-week' : 'later';
}

/** A usable http(s) link ("https://" is added when missing), or null for anything else. */
export function safeHttpUrl(raw: string | undefined): string | null {
  const v = (raw || '').trim();
  if (!v) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

export function formatContactDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00');
  return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "today", "3 days ago", "in 5 days"; empty for an invalid date. */
export function relativeDays(dateStr: string): string {
  const days = daysFromToday(dateStr);
  if (Number.isNaN(days)) return '';
  if (days === 0) return 'today';
  const n = Math.abs(days);
  const unit = `${n} day${n === 1 ? '' : 's'}`;
  return days < 0 ? `${unit} ago` : `in ${unit}`;
}
