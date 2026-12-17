export type InventoryStatus = 'OK' | 'LOW' | 'MISSING' | 'EXPIRED';

/* =========================
 SHARED OPTIONAL FIELDS (added 2026-12-17)
 All optional, so older items stay valid. See src/lib/health.ts for how
 they are read, and DASH-DATA-GUIDE.md for the allowed values.
========================= */

/** How full an item is. Wins over quantity/targetQuantity when set. */
export type StockLevel = 'Full' | 'Half' | 'Low' | 'Out';

/** Physical form. Decides the picture (blister or bottle) and whether "opened on" applies. */
export type ItemForm =
 | 'tablet' | 'capsule' | 'syrup' | 'drops' | 'cream' | 'ointment' | 'gel'
 | 'spray' | 'liquid' | 'sachet' | 'device' | 'supply';

/** Symptoms used by the "What's it for" lookup. */
export type Symptom =
 | 'fever' | 'headache' | 'body pain' | 'toothache' | 'cold' | 'cough'
 | 'acidity' | 'diarrhoea' | 'allergy' | 'cuts and burns';

export interface StockFields {
 stockLevel?: StockLevel;
 /** YYYY-MM-DD of the last time someone looked at this item. */
 lastChecked?: string;
 form?: ItemForm;
 /** YYYY-MM-DD the pack was opened (syrups, drops, creams, ointments, gels). */
 openedOn?: string;
 /** "Use within N days of opening", copied from the label. Never guessed. */
 useWithinDaysAfterOpening?: number;
}

/** "What's it for" guide fields. Dose fields are filled from the box only. */
export interface GuideFields {
 symptoms?: Symptom[];
 dose?: string;
 maxPerDay?: string;
 doseGap?: string;
 avoidIf?: string;
 seeDoctorIf?: string;
}

/* =========================
 MEDICINE INVENTORY
========================= */

export interface MedicineItem extends StockFields, GuideFields {
 id: string;

 itemName: string;
 category: string;

 purpose: string;
 saltDetails: string;

 // @deprecated - migrated to saltDetails
 whenToUse?: string;

 quantity: number;
 targetQuantity: number;

 /** YYYY-MM-DD. "" or 2030-12-31 means not set. */
 expiryDate: string;

 instructions: string;

 notes?: string;
}

/* =========================
 SUPPLEMENTS
========================= */

export interface SupplementItem extends StockFields {
  id: string;

  itemName: string;
  category: string;
  person: string; // Who is taking this

  purpose: string;
  frequency: string;
  dose: string;

  quantity: number;
  targetQuantity: number;

  expiryDate: string;

  instructions: string;

  notes?: string;
}

/* =========================
 CATEGORY CONSTANTS
========================= */

export const MEDICINE_CATEGORIES = [
 'Pain Relief & Inflammation',
 'Digestive Care',
 'Cold, Cough & Flu',
 'Chronic Conditions',
 'Dental Care',
 'Women’s Health',
 'External Use (Topicals)',
 'Eye & Minor Care',
 'Emergency Medication',
 'General Health Essentials'
];

export const SUPPLEMENT_CATEGORIES = [
  'Multivitamin',
  'Vitamin',
  'Mineral',
  'Herbal / Traditional',
  'Protein / Nutrition',
  'Specialty Supplement'
];

export const DOSE_UNITS = [
  'mg',
  'mcg',
  'g',
  'IU',
  'mL',
  'drops',
  'capsules',
  'tablets',
  'Other'
];

// Initial seed for family members
export const FAMILY_MEMBERS = [
  'Saurabh',
  'Neha',
];
