"use client";

import React from 'react';
import { AlarmClock, AlertTriangle, Briefcase, Clock, ExternalLink, Link as LinkIcon, MessageSquarePlus } from 'lucide-react';
import type { Contact, ContactStatus, ContactWarmth } from '@/types/contacts';
import { CATEGORY_LABEL, CONTACT_WARMTHS, STATUS_LABEL } from '@/types/contacts';
import {
 categoryOf, formatContactDate, interactionLabel, interactionsOf, relativeDays, safeHttpUrl, statusOf, warmthOf,
} from '@/lib/contacts';
import { daysFromToday } from '@/lib/content-system';
import { Text } from '../ui/Text';

const STATUS_STYLE: Record<ContactStatus, string> = {
 lead: 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 border-amber-100 dark:border-amber-900/40',
 contacted: 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 border-blue-100 dark:border-blue-900/40',
 quoted: 'bg-purple-50 dark:bg-purple-500/10 text-purple-600 border-purple-100 dark:border-purple-900/40',
 active: 'bg-teal-50 dark:bg-teal-500/10 text-teal-600 border-teal-100 dark:border-teal-900/40',
 paid: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 border-emerald-100 dark:border-emerald-900/40',
 dormant: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700',
 'n/a': 'bg-zinc-50 dark:bg-zinc-800/50 text-zinc-400 border-zinc-100 dark:border-zinc-800',
};

const WARMTH_STYLE: Record<ContactWarmth, string> = {
 hot: 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 border-rose-100 dark:border-rose-900/40',
 warm: 'bg-orange-50 dark:bg-orange-500/10 text-orange-600 border-orange-100 dark:border-orange-900/40',
 cold: 'bg-sky-50 dark:bg-sky-500/10 text-sky-600 border-sky-100 dark:border-sky-900/40',
};

const PILL = 'px-2.5 py-1 rounded-full font-bold border text-[11px] shrink-0';
const ACTION = 'flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors';

interface LeadCardProps {
 contact: Contact;
 onEdit: () => void;
 onLog: () => void;
 onSnooze: () => void;
}

export function LeadCard({ contact, onEdit, onLog, onSnooze }: LeadCardProps) {
 const warmth = warmthOf(contact);
 const status = statusOf(contact);
 const role = [contact.jobTitle, contact.company].filter(Boolean).join(' at ');
 const linkedin = safeHttpUrl(contact.linkedinUrl);
 const last = interactionsOf(contact)[0];
 const lastDate = last?.date || contact.lastContactDate;
 const followUpDays = daysFromToday(contact.nextFollowUpDate);
 const isDue = followUpDays <= 0;

 return (
 <div
 onClick={onEdit}
 className="group flex flex-col gap-4 p-5 min-w-0 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl transition-all hover:shadow-md cursor-pointer"
 >
 <div className="flex items-start justify-between gap-3">
 <div className="min-w-0">
 {/* A real button so the edit form is reachable by keyboard; its click bubbles to the card. */}
 <button type="button" className="text-left max-w-full rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50">
 <Text variant="heading" as="span" className="block break-words group-hover:text-teal-600 transition-colors">
 {contact.name}
 </Text>
 </button>
 {role && <Text variant="bodySmall" muted className="break-words">{role}</Text>}
 <span className="block w-fit mt-2 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
 {CATEGORY_LABEL[categoryOf(contact)]}
 </span>
 </div>
 <div className="flex flex-wrap justify-end gap-1.5 shrink-0">
 <span className={`${PILL} ${WARMTH_STYLE[warmth]}`}>{CONTACT_WARMTHS.find(w => w.value === warmth)!.label}</span>
 <span className={`${PILL} ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
 </div>
 </div>

 <div className="flex flex-col gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
 {contact.linkedProject && (
 <div className="flex items-start gap-1.5">
 <Briefcase size={12} className="opacity-60 mt-0.5 shrink-0" />
 <span className="min-w-0 break-words">Lead for: <span className="text-zinc-700 dark:text-zinc-200">{contact.linkedProject}</span></span>
 </div>
 )}
 <div className="flex items-start gap-1.5">
 <Clock size={12} className="opacity-60 mt-0.5 shrink-0" />
 <div className="min-w-0">
 {lastDate ? (
 <span>
 Last interaction: <span className="text-zinc-700 dark:text-zinc-200">{formatContactDate(lastDate)}</span>
 {relativeDays(lastDate) && ` (${relativeDays(lastDate)})`}
 {last && ` · ${interactionLabel(last.type)}`}
 </span>
 ) : 'No interactions logged yet'}
 {last?.note && <p className="mt-1 line-clamp-2 break-words text-zinc-600 dark:text-zinc-300">{last.note}</p>}
 </div>
 </div>
 </div>

 <div className="mt-auto flex flex-col gap-3">
 {contact.nextFollowUpDate ? (
 <span className={`self-start flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${isDue ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 border-rose-100 dark:border-rose-900/40' : 'bg-zinc-50 dark:bg-zinc-800/50 text-zinc-500 border-zinc-100 dark:border-zinc-800'}`}>
 {isDue ? <AlertTriangle size={11} /> : <Clock size={11} />}
 Follow up {formatContactDate(contact.nextFollowUpDate)}
 {followUpDays < 0 ? ' · Overdue' : followUpDays === 0 ? ' · Due today' : ''}
 </span>
 ) : (
 <span className="text-[11px] font-medium text-zinc-400">No follow-up date</span>
 )}

 <div className="flex flex-wrap gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
 {linkedin ? (
 <a href={linkedin} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className={ACTION}>
 <ExternalLink size={13} /> Open LinkedIn
 </a>
 ) : (
 <button type="button" onClick={e => { e.stopPropagation(); onEdit(); }} className={ACTION}>
 <LinkIcon size={13} /> Add LinkedIn
 </button>
 )}
 <button type="button" onClick={e => { e.stopPropagation(); onLog(); }} className={ACTION}>
 <MessageSquarePlus size={13} /> Log interaction
 </button>
 <button type="button" onClick={e => { e.stopPropagation(); onSnooze(); }} className={ACTION}>
 <AlarmClock size={13} /> Snooze 1 week
 </button>
 </div>
 </div>
 </div>
 );
}
