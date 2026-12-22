"use client";

import React, { useState } from 'react';
import type { Contact } from '@/types/contacts';
import { CONTACT_CATEGORIES, CONTACT_STATUSES, CONTACT_WARMTHS } from '@/types/contacts';
import { categoryOf, formatContactDate, interactionLabel, interactionsOf, relativeDays, safeHttpUrl, statusOf, warmthOf } from '@/lib/contacts';
import { Modal } from '../ui/Modal';
import { DynamicForm } from '../ui/DynamicForm';
import { Text } from '../ui/Text';

interface ContactModalProps {
 contact: Contact;
 onClose: () => void;
 onUpdateContact: (updatedContact: Contact) => void;
 onDeleteContact: (contactId: string) => void;
 mode?: 'edit' | 'create';
}

export function ContactModal({ contact, onClose, onUpdateContact, onDeleteContact, mode = 'edit' }: ContactModalProps) {
 const [formData, setFormData] = useState({
 name: contact.name || '',
 jobTitle: contact.jobTitle || '',
 company: contact.company || '',
 linkedinUrl: contact.linkedinUrl || '',
 category: categoryOf(contact),
 phone: contact.phone || '',
 email: contact.email || '',
 linkedProject: contact.linkedProject || '',
 status: statusOf(contact),
 warmth: warmthOf(contact),
 lastContactDate: contact.lastContactDate || '',
 nextFollowUpDate: contact.nextFollowUpDate || '',
 notes: contact.notes || '',
 });
 const [linkedinError, setLinkedinError] = useState('');
 const history = interactionsOf(contact);

 const handleSave = (e: React.FormEvent) => {
 e.preventDefault();
 if (!formData.name.trim()) return;

 // An unchanged link is kept as it is; a new one must be a real http(s) address.
 let linkedinUrl = contact.linkedinUrl;
 if (formData.linkedinUrl !== (contact.linkedinUrl || '')) {
 linkedinUrl = safeHttpUrl(formData.linkedinUrl) || undefined;
 if (formData.linkedinUrl.trim() && !linkedinUrl) {
 setLinkedinError('Enter a web link, for example https://www.linkedin.com/in/name');
 return;
 }
 }

 onUpdateContact({
 ...contact,
 name: formData.name.trim(),
 jobTitle: formData.jobTitle.trim() || undefined,
 company: formData.company.trim() || undefined,
 linkedinUrl,
 // Keep an unrecognised saved value unless a different one was picked.
 category: formData.category === categoryOf(contact) ? contact.category : formData.category,
 phone: formData.phone.trim() || undefined,
 email: formData.email.trim() || undefined,
 linkedProject: formData.linkedProject.trim() || undefined,
 status: formData.status === statusOf(contact) ? contact.status : formData.status,
 warmth: formData.warmth,
 lastContactDate: history.length > 0 ? contact.lastContactDate : formData.lastContactDate || undefined,
 nextFollowUpDate: formData.nextFollowUpDate || undefined,
 notes: formData.notes.trim() || undefined,
 });
 onClose();
 };

 return (
 <Modal
 isOpen={true}
 onClose={onClose}
 title={mode === 'create' ? 'Add Contact' : 'Edit Contact'}
 onSubmit={handleSave}
 submitText={mode === 'create' ? 'Add Contact' : 'Save Changes'}
 accentColor="teal"
 >
 <DynamicForm
 sections={[
 {
 id: 'contact_details',
 title: '',
 fields: [
 { name: 'name', label: 'Name', type: 'text', required: true, fullWidth: true, placeholder: 'Full name' },
 { name: 'jobTitle', label: 'Job Title', type: 'text', placeholder: 'e.g. Learning Manager' },
 { name: 'company', label: 'Company', type: 'text', placeholder: 'Company name' },
 { name: 'linkedinUrl', label: 'LinkedIn Link', type: 'text', fullWidth: true, placeholder: 'https://www.linkedin.com/in/...' },
 { name: 'category', label: 'Category', type: 'select', options: CONTACT_CATEGORIES },
 { name: 'status', label: 'Status', type: 'select', options: CONTACT_STATUSES },
 { name: 'warmth', label: 'Warmth', type: 'select', options: CONTACT_WARMTHS },
 { name: 'linkedProject', label: 'Lead for', type: 'text', placeholder: 'e.g. Freelancing OS, Bookshop Expansion' },
 { name: 'phone', label: 'Phone', type: 'text', placeholder: '+91...' },
 { name: 'email', label: 'Email', type: 'text', placeholder: 'name@example.com' },
 { name: 'lastContactDate', label: history.length > 0 ? 'Last Contact Date (from history)' : 'Last Contact Date', type: 'date', disabled: history.length > 0 },
 { name: 'nextFollowUpDate', label: 'Next Follow-up Date', type: 'date' },
 { name: 'notes', label: 'Notes', type: 'textarea', fullWidth: true, placeholder: 'How we met, what they need, last conversation...' },
 ],
 },
 ]}
 formData={formData}
 errors={{ linkedinUrl: linkedinError }}
 accentColor="teal"
 onChange={(name, value) => {
 if (name === 'linkedinUrl') setLinkedinError('');
 setFormData(prev => ({ ...prev, [name]: value }));
 }}
 />
 {mode === 'edit' && (
 <div>
 <Text variant="heading" className="mb-3 text-teal-600 dark:text-teal-500">Interaction History</Text>
 {history.length === 0 ? (
 <Text variant="bodySmall" muted>No interactions logged yet.</Text>
 ) : (
 <ul className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl">
 {history.map((item, i) => (
 <li key={item.id || i} className="px-4 py-3">
 <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
 {formatContactDate(item.date)}
 {relativeDays(item.date) && ` (${relativeDays(item.date)})`} · {interactionLabel(item.type)}
 </p>
 {item.note && <p className="mt-1 text-sm whitespace-pre-wrap break-words text-zinc-700 dark:text-zinc-200">{item.note}</p>}
 </li>
 ))}
 </ul>
 )}
 </div>
 )}
 {mode === 'edit' && (
 <div className="mt-4 flex justify-start w-full">
 <button
 type="button"
 onClick={() => {
 if (confirm('Are you sure you want to delete this contact?')) {
 onDeleteContact(contact.id);
 onClose();
 }
 }}
 className="text-red-500 text-sm font-medium hover:text-red-600 transition-colors"
 >
 Delete Contact
 </button>
 </div>
 )}
 </Modal>
 );
}
