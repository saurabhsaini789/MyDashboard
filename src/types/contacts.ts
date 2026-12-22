export type ContactCategory =
 | 'family'
 | 'freelance-lead'
 | 'freelance-client'
 | 'bookshop-contact'
 | 'saini-creations-client'
 | 'village'
 | 'vendor'
 | 'friend'
 | 'other';

export type ContactStatus =
 | 'lead'
 | 'contacted'
 | 'quoted'
 | 'active'
 | 'paid'
 | 'dormant'
 | 'n/a';

export type ContactWarmth = 'hot' | 'warm' | 'cold';

export type InteractionType =
 | 'linkedin-message'
 | 'linkedin-comment'
 | 'email'
 | 'call'
 | 'meeting'
 | 'other';

export interface ContactInteraction {
 id: string;
 date: string; // YYYY-MM-DD
 type: InteractionType;
 note: string;
}

export interface Contact {
 id: string;
 name: string;
 category: ContactCategory;
 phone?: string;
 email?: string;
 linkedinUrl?: string;
 company?: string;
 jobTitle?: string;
 /** Shown as "Lead for" in the UI. */
 linkedProject?: string;
 warmth?: ContactWarmth; // missing = 'warm'
 status: ContactStatus;
 lastContactDate?: string; // YYYY-MM-DD
 nextFollowUpDate?: string; // YYYY-MM-DD
 interactions?: ContactInteraction[];
 notes?: string;
 createdAt: string; // ISO date string
}

export const CONTACT_CATEGORIES: { value: ContactCategory; label: string }[] = [
 { value: 'family', label: 'Family' },
 { value: 'freelance-lead', label: 'Freelance Lead' },
 { value: 'freelance-client', label: 'Freelance Client' },
 { value: 'bookshop-contact', label: 'Bookshop Contact' },
 { value: 'saini-creations-client', label: 'Saini Creations Client' },
 { value: 'village', label: 'Village' },
 { value: 'vendor', label: 'Vendor' },
 { value: 'friend', label: 'Friend' },
 { value: 'other', label: 'Other' },
];

export const CONTACT_STATUSES: { value: ContactStatus; label: string }[] = [
 { value: 'lead', label: 'Lead' },
 { value: 'contacted', label: 'Contacted' },
 { value: 'quoted', label: 'Quoted' },
 { value: 'active', label: 'Active' },
 { value: 'paid', label: 'Paid' },
 { value: 'dormant', label: 'Dormant' },
 { value: 'n/a', label: 'N/A' },
];

/** followUpDays: default gap between an interaction and the next follow-up. */
export const CONTACT_WARMTHS: { value: ContactWarmth; label: string; followUpDays: number }[] = [
 { value: 'hot', label: 'Hot', followUpDays: 14 },
 { value: 'warm', label: 'Warm', followUpDays: 42 },
 { value: 'cold', label: 'Cold', followUpDays: 90 },
];

export const INTERACTION_TYPES: { value: InteractionType; label: string }[] = [
 { value: 'linkedin-message', label: 'LinkedIn message' },
 { value: 'linkedin-comment', label: 'LinkedIn comment' },
 { value: 'email', label: 'Email' },
 { value: 'call', label: 'Call' },
 { value: 'meeting', label: 'Meeting' },
 { value: 'other', label: 'Other' },
];

export const CATEGORY_LABEL: Record<ContactCategory, string> =
 Object.fromEntries(CONTACT_CATEGORIES.map(c => [c.value, c.label])) as Record<ContactCategory, string>;

export const STATUS_LABEL: Record<ContactStatus, string> =
 Object.fromEntries(CONTACT_STATUSES.map(s => [s.value, s.label])) as Record<ContactStatus, string>;
