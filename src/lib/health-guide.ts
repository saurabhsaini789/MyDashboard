/**
 * "What's it for" symptom guide. General safety text only: no doses.
 * Doses come from each item's own `dose` / `maxPerDay` / `doseGap` fields,
 * which are filled from the box, never from here.
 */
import type { Symptom } from '@/types/health-system';
import type { HealthItemLike } from '@/lib/health';

export const GUIDE_DISCLAIMER =
  'General guide only. Check the label, and ask a doctor or pharmacist for children, pregnancy or any health condition.';

type GuideItem = HealthItemLike & { itemName?: string; symptoms?: string[] };

export interface GuideNeed {
  /** What you should have for this symptom, in plain words. */
  label: string;
  matches: (item: GuideItem) => boolean;
}

export interface SymptomGuide {
  id: Symptom;
  title: string;
  /** One-line plain description shown under the title. */
  summary: string;
  needs: GuideNeed[];
  cautions: string[];
  seeDoctor: string[];
  /** Extra line shown in bold, e.g. for toothache. */
  important?: string;
}

const tagged = (symptom: Symptom) => (item: GuideItem) =>
  Array.isArray(item.symptoms) && item.symptoms.includes(symptom);
const formIs = (...forms: string[]) => (item: GuideItem) => !!item.form && forms.includes(item.form);
const nameHas = (pattern: RegExp) => (item: GuideItem) => pattern.test(item.itemName ?? '');
const all = (...tests: ((item: GuideItem) => boolean)[]) => (item: GuideItem) => tests.every(t => t(item));

const MEDICINE_FORMS = ['tablet', 'capsule', 'syrup', 'sachet', 'drops'];

export const SYMPTOM_GUIDES: SymptomGuide[] = [
  {
    id: 'fever',
    title: 'Fever',
    summary: 'High body temperature, often with chills or body ache.',
    needs: [
      { label: 'Fever medicine (for example paracetamol)', matches: all(tagged('fever'), formIs(...MEDICINE_FORMS)) },
      { label: 'Thermometer', matches: all(tagged('fever'), formIs('device')) },
    ],
    cautions: [
      'Many cold and flu mixes already contain paracetamol. Never take two products with the same medicine in them.',
      'In the monsoon, a fever with body ache can be dengue or malaria. Get tested, and avoid ibuprofen or aspirin unless a doctor says it is fine.',
    ],
    seeDoctor: [
      'The fever lasts more than 3 days, or keeps coming back.',
      'Very high fever, stiff neck, rash, confusion, fits or trouble breathing.',
      'Any fever in a baby under 3 months.',
    ],
  },
  {
    id: 'headache',
    title: 'Headache',
    summary: 'Pain anywhere in the head.',
    needs: [{ label: 'Painkiller (for example paracetamol)', matches: all(tagged('headache'), formIs(...MEDICINE_FORMS)) }],
    cautions: [
      'Taking painkillers for headaches on many days a month can itself cause more headaches.',
      'Water, food and rest help with many everyday headaches.',
    ],
    seeDoctor: [
      'A sudden, very severe headache ("worst ever").',
      'A headache after a head injury.',
      'Headache with fever and stiff neck, weakness, slurred speech or changes in vision.',
      'Headaches that keep coming back or get worse over weeks.',
    ],
  },
  {
    id: 'body pain',
    title: 'Body pain',
    summary: 'Muscle aches, joint pain, sprains.',
    needs: [
      { label: 'Painkiller tablet', matches: all(tagged('body pain'), formIs(...MEDICINE_FORMS)) },
      { label: 'Pain relief gel or spray', matches: all(tagged('body pain'), formIs('gel', 'spray', 'cream', 'ointment')) },
      { label: 'Cold pack for sprains', matches: all(tagged('body pain'), nameHas(/cold pack|ice pack/i)) },
    ],
    cautions: [
      'Anti-inflammatory painkillers such as ibuprofen can upset the stomach. Avoid them with stomach ulcers, kidney problems or a suspected dengue fever.',
      'Do not put pain gel on broken skin or near the eyes.',
    ],
    seeDoctor: [
      'Pain after a fall or injury with swelling, or you cannot put weight on it.',
      'Body pain with high fever or a rash.',
      'Chest pain: treat it as an emergency.',
    ],
  },
  {
    id: 'toothache',
    title: 'Toothache',
    summary: 'Pain in a tooth or the gum around it.',
    important: 'A painkiller only buys time. It does not fix the cause. You need a dentist.',
    needs: [{ label: 'Painkiller (for example paracetamol)', matches: all(tagged('toothache'), formIs(...MEDICINE_FORMS)) }],
    cautions: [
      'Do not put a tablet directly on the gum. It can burn the gum.',
      'Rinsing with warm salt water can ease the pain until you see the dentist.',
    ],
    seeDoctor: [
      'Book a dentist as soon as you can.',
      'Go urgently if your face or jaw swells, you get a fever, or it is hard to swallow or open your mouth.',
    ],
  },
  {
    id: 'cold',
    title: 'Cold',
    summary: 'Runny or blocked nose, sneezing, sore throat.',
    needs: [{ label: 'Cold relief (for example an antihistamine)', matches: all(tagged('cold'), formIs(...MEDICINE_FORMS)) }],
    cautions: [
      'Antibiotics do not help a common cold.',
      'Some antihistamines and cold medicines cause drowsiness. Do not drive if you feel drowsy.',
      'Combined cold medicines often contain paracetamol. Do not take extra paracetamol with them.',
    ],
    seeDoctor: [
      'It lasts more than 10 days or keeps getting worse.',
      'High fever, trouble breathing, ear pain or bad pain around the eyes and cheeks.',
    ],
  },
  {
    id: 'cough',
    title: 'Cough',
    summary: 'Dry or chesty cough, sore throat.',
    needs: [{ label: 'Cough syrup or lozenges', matches: all(tagged('cough'), formIs(...MEDICINE_FORMS)) }],
    cautions: [
      'Never give adult cough syrup to children. Children need medicines and doses made for them.',
      'Some cough syrups cause drowsiness.',
      'Honey in warm water can soothe a cough in adults and in children over 1 year.',
    ],
    seeDoctor: [
      'The cough lasts more than 3 weeks.',
      'Coughing up blood, breathlessness, chest pain or a high fever.',
    ],
  },
  {
    id: 'acidity',
    title: 'Acidity',
    summary: 'Burning in the chest or upper stomach, sour burps.',
    needs: [{ label: 'Antacid', matches: all(tagged('acidity'), formIs(...MEDICINE_FORMS)) }],
    cautions: [
      'Antacids can stop some other medicines working well. Keep a gap between them; the label says how long.',
      'Smaller meals, and not lying down right after eating, often help.',
    ],
    seeDoctor: [
      'Chest pain, especially with sweating or breathlessness: it may be the heart, so treat it as an emergency.',
      'Trouble swallowing, vomiting blood, black stools or weight loss.',
      'Acidity on most days for more than 2 weeks.',
    ],
  },
  {
    id: 'diarrhoea',
    title: 'Diarrhoea',
    summary: 'Loose or watery stools.',
    needs: [
      { label: 'ORS sachets', matches: all(tagged('diarrhoea'), formIs('sachet')) },
      { label: 'Anti-diarrhoeal', matches: all(tagged('diarrhoea'), formIs('tablet', 'capsule', 'syrup')) },
    ],
    cautions: [
      'ORS is the main treatment. Keep sipping fluids, even if you do not feel thirsty.',
      'Do not take anti-diarrhoeal medicine if there is blood in the stool or a high fever.',
      'Anti-diarrhoeal medicine is not for young children unless a doctor prescribes it.',
    ],
    seeDoctor: [
      'Blood in the stool, high fever or severe stomach pain.',
      'Signs of dehydration: very little urine, dizziness, very dry mouth.',
      'It lasts more than 2 days, or the person is a young child or elderly.',
    ],
  },
  {
    id: 'allergy',
    title: 'Allergy',
    summary: 'Sneezing, itchy eyes, itchy rash or hives.',
    needs: [{ label: 'Antihistamine', matches: all(tagged('allergy'), formIs(...MEDICINE_FORMS)) }],
    cautions: [
      'Some antihistamines cause drowsiness. Do not drive if you feel drowsy.',
      'Try to find and avoid what set it off (food, dust, pollen, a new product).',
    ],
    seeDoctor: [
      'EMERGENCY: swollen lips, tongue or throat, trouble breathing, or feeling faint. Call 112 (India) or your local emergency number.',
      'A rash that spreads fast, blisters, or comes with fever.',
    ],
  },
  {
    id: 'cuts and burns',
    title: 'Cuts and burns',
    summary: 'Small cuts, scrapes and minor burns.',
    needs: [
      { label: 'Antiseptic', matches: all(tagged('cuts and burns'), nameHas(/antiseptic|betadine|povidone|dettol|savlon/i)) },
      { label: 'Band-aids or gauze', matches: all(tagged('cuts and burns'), nameHas(/band-?aid|gauze|bandage/i)) },
      { label: 'Burn cream', matches: all(tagged('cuts and burns'), nameHas(/burn/i)) },
    ],
    cautions: [
      'Burns: cool under cool running water for 20 minutes. No ice, butter or toothpaste.',
      'Cuts: press with a clean cloth to stop bleeding, rinse with clean water, then use antiseptic and cover.',
    ],
    seeDoctor: [
      'A deep or gaping cut, or bleeding that does not stop after 10 minutes of firm pressure.',
      'Animal bites, or a dirty wound if your last tetanus shot was more than 10 years ago.',
      'Burns bigger than your palm, or on the face, hands, feet or private parts.',
      'Redness, swelling, pus or fever in the days after.',
    ],
  },
];
