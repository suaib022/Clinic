// Shared labels for the inpatient (IPD) and emergency module.
export const WARD_KINDS = ['general', 'cabin', 'icu', 'hdu', 'nicu', 'emergency', 'maternity', 'surgical', 'isolation'] as const;
export type WardKind = (typeof WARD_KINDS)[number];
export const WARD_KIND_LABEL: Record<WardKind, string> = {
  general: 'General ward', cabin: 'Cabin', icu: 'ICU', hdu: 'HDU', nicu: 'NICU', emergency: 'Emergency observation',
  maternity: 'Maternity', surgical: 'Surgical ward', isolation: 'Isolation',
};

export const BED_STATUSES = ['available', 'occupied', 'cleaning', 'maintenance', 'reserved'] as const;
export type BedStatus = (typeof BED_STATUSES)[number];

export const TRIAGE = ['red', 'orange', 'yellow', 'green', 'blue'] as const;
export type Triage = (typeof TRIAGE)[number];
export const TRIAGE_LABEL: Record<Triage, string> = {
  red: 'Red: immediate', orange: 'Orange: very urgent (10 min)', yellow: 'Yellow: urgent (60 min)', green: 'Green: standard (2 h)', blue: 'Blue: non-urgent',
};
/** Target time to first doctor contact, in minutes (Manchester-style triage). */
export const TRIAGE_TARGET_MIN: Record<Triage, number> = { red: 0, orange: 10, yellow: 60, green: 120, blue: 240 };

export const ER_OPEN = ['waiting', 'in_treatment', 'observation'] as const;
export const ER_STATUS_LABEL: Record<string, string> = {
  waiting: 'Waiting', in_treatment: 'In treatment', observation: 'Observation', admitted: 'Admitted', discharged: 'Discharged', referred: 'Referred', left: 'Left without being seen',
};
export const DISCHARGE_STATUSES = ['discharged', 'referred', 'lama', 'deceased'] as const;
export const DISCHARGE_LABEL: Record<string, string> = { discharged: 'Discharged home', referred: 'Referred to another hospital', lama: 'Left against medical advice', deceased: 'Deceased' };

/** A typical starter layout for a 50-bed district-level hospital; the admin can rename or remove anything. */
export const STARTER_LAYOUT: { name: string; kind: WardKind; floor: string; beds: number; prefix: string; rate: number }[] = [
  { name: 'Medicine Ward (Male)', kind: 'general', floor: '2nd floor', beds: 12, prefix: 'M', rate: 800 },
  { name: 'Medicine Ward (Female)', kind: 'general', floor: '2nd floor', beds: 12, prefix: 'F', rate: 800 },
  { name: 'Surgery Ward', kind: 'surgical', floor: '3rd floor', beds: 8, prefix: 'S', rate: 1200 },
  { name: 'Cabins', kind: 'cabin', floor: '4th floor', beds: 6, prefix: 'C', rate: 3500 },
  { name: 'ICU', kind: 'icu', floor: '1st floor', beds: 6, prefix: 'ICU', rate: 12000 },
  { name: 'Emergency Observation', kind: 'emergency', floor: 'Ground floor', beds: 6, prefix: 'ER', rate: 500 },
];

export function minutesSince(iso: string | null | undefined, now = Date.now()) {
  return iso ? Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000)) : 0;
}
export function humanDuration(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ${min % 60} min`;
  return `${Math.floor(h / 24)} days`;
}

/** Time of this server render (server components render once per request, so this is stable for the page). */
export function renderTime() {
  return Date.now();
}
