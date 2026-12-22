"use client";

import React, { useState } from 'react';
import type { Contact, InteractionType } from '@/types/contacts';
import { CONTACT_WARMTHS, INTERACTION_TYPES } from '@/types/contacts';
import { defaultFollowUp, logInteraction, warmthOf } from '@/lib/contacts';
import { localDateStr } from '@/lib/content-system';
import { Modal } from '../ui/Modal';
import { DynamicForm } from '../ui/DynamicForm';
import { Text } from '../ui/Text';

interface LogInteractionModalProps {
 contact: Contact;
 onClose: () => void;
 onSave: (updatedContact: Contact) => void;
}

export function LogInteractionModal({ contact, onClose, onSave }: LogInteractionModalProps) {
 const warmth = CONTACT_WARMTHS.find(w => w.value === warmthOf(contact))!;
 const [formData, setFormData] = useState(() => {
 const date = localDateStr();
 return {
 date,
 type: 'linkedin-message' as InteractionType,
 note: '',
 nextFollowUpDate: defaultFollowUp(date, warmth.value),
 // Once the follow-up is set by hand, changing the interaction date no longer moves it.
 followUpEdited: false,
 };
 });

 // FormField is memoised and may call an older copy of this, so read everything from prev.
 const handleChange = (name: string, value: string) => {
 setFormData(prev => ({
 ...prev,
 [name]: value,
 ...(name === 'nextFollowUpDate' ? { followUpEdited: true } : {}),
 ...(name === 'date' && !prev.followUpEdited ? { nextFollowUpDate: defaultFollowUp(value, warmth.value) } : {}),
 }));
 };

 const handleSave = (e: React.FormEvent) => {
 e.preventDefault();
 if (!formData.date) return;
 onSave(logInteraction(
 contact,
 { id: crypto.randomUUID(), date: formData.date, type: formData.type, note: formData.note.trim() },
 formData.nextFollowUpDate || undefined,
 ));
 onClose();
 };

 return (
 <Modal
 isOpen={true}
 onClose={onClose}
 title={`Log interaction: ${contact.name}`}
 onSubmit={handleSave}
 submitText="Save"
 maxWidth="max-w-lg"
 accentColor="teal"
 >
 <DynamicForm
 sections={[
 {
 id: 'interaction',
 fields: [
 { name: 'date', label: 'Date', type: 'date', required: true, max: localDateStr() },
 { name: 'type', label: 'Type', type: 'select', options: INTERACTION_TYPES },
 { name: 'note', label: 'Note', type: 'textarea', fullWidth: true, placeholder: 'What you talked about, what to do next...' },
 { name: 'nextFollowUpDate', label: 'Next Follow-up Date', type: 'date', fullWidth: true },
 ],
 },
 ]}
 formData={formData}
 accentColor="teal"
 onChange={handleChange}
 />
 <Text variant="bodySmall" muted>
 {warmth.label} leads default to {warmth.followUpDays} days after the interaction.
 </Text>
 </Modal>
 );
}
