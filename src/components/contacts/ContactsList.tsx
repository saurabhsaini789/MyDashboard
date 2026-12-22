"use client";
import React, { useState, useMemo } from 'react';
import { Search, Plus } from 'lucide-react';
import type { Contact, ContactCategory, ContactStatus, ContactWarmth } from '@/types/contacts';
import { CONTACT_CATEGORIES, CONTACT_STATUSES, CONTACT_WARMTHS } from '@/types/contacts';
import { categoryOf, followUpGroup, normalizeContact, snoozedDate, statusOf, warmthOf, type FollowUpGroup } from '@/lib/contacts';
import { ContactModal } from './ContactModal';
import { LeadCard } from './LeadCard';
import { LogInteractionModal } from './LogInteractionModal';
import { setSyncedItem } from '@/lib/storage';
import { SYNC_KEYS } from '@/lib/sync-keys';
import { Text } from '../ui/Text';
import { useStorageSubscription } from '@/hooks/useStorageSubscription';

type SortMode = 'name' | 'recent-contact' | 'next-follow-up';

const EMPTY: Contact[] = [];

const FOLLOW_UP_GROUPS: { id: FollowUpGroup; label: string }[] = [
 { id: 'overdue', label: 'Overdue' },
 { id: 'this-week', label: 'Due this week' },
 { id: 'later', label: 'Later' },
 { id: 'none', label: 'No follow-up date' },
];

export function ContactsList() {
 const storedContacts = useStorageSubscription<Contact[]>(SYNC_KEYS.CONTACTS, EMPTY);
 // Old values are corrected on read only; they reach storage the next time contacts are saved.
 const contacts = useMemo(() => storedContacts.map(normalizeContact), [storedContacts]);
 const [searchQuery, setSearchQuery] = useState('');
 const [categoryFilter, setCategoryFilter] = useState<ContactCategory | 'all'>('all');
 const [statusFilter, setStatusFilter] = useState<ContactStatus | 'all'>('all');
 const [warmthFilter, setWarmthFilter] = useState<ContactWarmth | 'all'>('all');
 const [projectFilter, setProjectFilter] = useState<string>('all');
 const [sortMode, setSortMode] = useState<SortMode>('next-follow-up');
 const [selectedId, setSelectedId] = useState<string | null>(null);
 const [loggingId, setLoggingId] = useState<string | null>(null);
 const [isAdding, setIsAdding] = useState(false);

 const selectedContact = contacts.find(c => c.id === selectedId);
 const loggingContact = contacts.find(c => c.id === loggingId);

 const saveContacts = (next: Contact[]) => {
 setSyncedItem(SYNC_KEYS.CONTACTS, JSON.stringify(next));
 };

 const handleAddContact = (newContact: Contact) => {
 saveContacts([...contacts, { ...newContact, id: crypto.randomUUID(), createdAt: new Date().toISOString() }]);
 };

 const handleUpdateContact = (updated: Contact) => {
 saveContacts(contacts.map(c => (c.id === updated.id ? updated : c)));
 };

 const handleDeleteContact = (id: string) => {
 saveContacts(contacts.filter(c => c.id !== id));
 };

 const linkedProjects = useMemo(() => {
 const set = new Set<string>();
 contacts.forEach(c => c.linkedProject && set.add(c.linkedProject));
 return Array.from(set).sort();
 }, [contacts]);

 const filteredContacts = useMemo(() => {
 const q = searchQuery.trim().toLowerCase();
 let list = contacts.filter(c => {
 if (q && ![c.name, c.company, c.linkedProject].some(v => v?.toLowerCase().includes(q))) return false;
 if (categoryFilter !== 'all' && categoryOf(c) !== categoryFilter) return false;
 if (statusFilter !== 'all' && statusOf(c) !== statusFilter) return false;
 if (warmthFilter !== 'all' && warmthOf(c) !== warmthFilter) return false;
 if (projectFilter !== 'all' && c.linkedProject !== projectFilter) return false;
 return true;
 });

 list = [...list].sort((a, b) => {
 if (sortMode === 'name') return a.name.localeCompare(b.name);
 if (sortMode === 'recent-contact') return (b.lastContactDate || '').localeCompare(a.lastContactDate || '');
 // next-follow-up: soonest first (so overdue, this week, later), undated last
 if (a.nextFollowUpDate && b.nextFollowUpDate) return a.nextFollowUpDate.localeCompare(b.nextFollowUpDate) || a.name.localeCompare(b.name);
 if (a.nextFollowUpDate) return -1;
 if (b.nextFollowUpDate) return 1;
 return a.name.localeCompare(b.name);
 });

 return list;
 }, [contacts, searchQuery, categoryFilter, statusFilter, warmthFilter, projectFilter, sortMode]);

 const renderCards = (list: Contact[]) => (
 <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
 {list.map(c => (
 <LeadCard
 key={c.id}
 contact={c}
 onEdit={() => setSelectedId(c.id)}
 onLog={() => setLoggingId(c.id)}
 onSnooze={() => handleUpdateContact({ ...c, nextFollowUpDate: snoozedDate(c) })}
 />
 ))}
 </div>
 );

 return (
 <div className="w-full">
 {/* ── Filters ────────────────────────────── */}
 <div className="flex flex-col gap-3 mb-6">
 <div className="flex flex-col sm:flex-row items-center gap-3">
 <div className="relative w-full sm:max-w-md">
 <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
 <input
 type="text"
 placeholder="Search by name, company or lead for..."
 value={searchQuery}
 onChange={(e) => setSearchQuery(e.target.value)}
 className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl pl-11 pr-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-teal-500/50 shadow-sm transition-all"
 />
 </div>
 <button
 onClick={() => setIsAdding(true)}
 className="w-full sm:w-auto flex items-center justify-center gap-2 bg-zinc-900 dark:bg-teal-600 text-white px-6 py-2.5 rounded-2xl text-sm font-bold hover:scale-[1.02] transition-all shadow-sm shrink-0"
 >
 <Plus size={18} />
 Add Contact
 </button>
 </div>

 <div className="flex flex-wrap items-center gap-2">
 <select
 value={categoryFilter}
 onChange={(e) => setCategoryFilter(e.target.value as ContactCategory | 'all')}
 className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/50"
 >
 <option value="all">All Categories</option>
 {CONTACT_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
 </select>

 <select
 value={statusFilter}
 onChange={(e) => setStatusFilter(e.target.value as ContactStatus | 'all')}
 className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/50"
 >
 <option value="all">All Statuses</option>
 {CONTACT_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
 </select>

 <select
 aria-label="Filter by warmth"
 value={warmthFilter}
 onChange={(e) => setWarmthFilter(e.target.value as ContactWarmth | 'all')}
 className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/50"
 >
 <option value="all">All Warmth</option>
 {CONTACT_WARMTHS.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
 </select>

 {linkedProjects.length > 0 && (
 <select
 value={projectFilter}
 onChange={(e) => setProjectFilter(e.target.value)}
 className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/50"
 >
 <option value="all">Lead for: All</option>
 {linkedProjects.map(p => <option key={p} value={p}>{p}</option>)}
 </select>
 )}

 <select
 value={sortMode}
 onChange={(e) => setSortMode(e.target.value as SortMode)}
 className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/50 ml-auto"
 >
 <option value="next-follow-up">Sort: Next Follow-up Date</option>
 <option value="recent-contact">Sort: Most Recently Contacted</option>
 <option value="name">Sort: Name (A-Z)</option>
 </select>
 </div>
 </div>

 {/* ── List ────────────────────────────── */}
 {contacts.length === 0 ? (
 <div className="text-center py-20 bg-white dark:bg-zinc-900 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-3xl flex flex-col items-center gap-4">
 <Text variant="title" as="h3" className="text-xl">No contacts yet</Text>
 <button onClick={() => setIsAdding(true)} className="text-sm font-bold text-teal-600 uppercase">Add your first contact</button>
 </div>
 ) : filteredContacts.length === 0 ? (
 <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-3xl">
 <Text variant="body" muted>No contacts match your filters.</Text>
 </div>
 ) : sortMode === 'next-follow-up' ? (
 <div className="flex flex-col gap-8">
 {FOLLOW_UP_GROUPS.map(group => {
 const list = filteredContacts.filter(c => followUpGroup(c) === group.id);
 if (list.length === 0) return null;
 return (
 <section key={group.id}>
 <Text variant="title" as="h3" className={`text-base mb-3 ${group.id === 'overdue' ? 'text-rose-600 dark:text-rose-400' : ''}`}>
 {group.label} ({list.length})
 </Text>
 {renderCards(list)}
 </section>
 );
 })}
 </div>
 ) : renderCards(filteredContacts)}

 {loggingContact && (
 <LogInteractionModal
 key={loggingContact.id}
 contact={loggingContact}
 onClose={() => setLoggingId(null)}
 onSave={handleUpdateContact}
 />
 )}

 {(selectedContact || isAdding) && (
 <ContactModal
 mode={isAdding ? 'create' : 'edit'}
 contact={selectedContact || {
 id: '',
 name: '',
 category: 'freelance-lead',
 status: 'lead',
 warmth: 'warm',
 createdAt: new Date().toISOString(),
 }}
 onClose={() => {
 setSelectedId(null);
 setIsAdding(false);
 }}
 onUpdateContact={isAdding ? handleAddContact : handleUpdateContact}
 onDeleteContact={handleDeleteContact}
 />
 )}
 </div>
 );
}
