// Date and time rules shared by the forms (browser) and the server actions that save them.
// Dates are 'YYYY-MM-DD' and times 'HH:MM[:SS]', so string comparison orders them.

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MAX_DELAY_MIN = 600; // same limit as the dss_broadcast_delay database function
export const EARLIEST_DOB = '1900-01-01';

const TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function scheduleError(start: string, end: string, slot: number): string | null {
  if (!TIME.test(start) || !TIME.test(end)) return 'Enter a start and end time';
  if (end <= start) return 'End time must be after start time';
  if (!Number.isInteger(slot) || slot < 5 || slot > 60) return 'Slot length must be 5–60 minutes';
  if (minutes(end) - minutes(start) < slot) return 'The hours are shorter than one appointment slot';
  return null;
}

export type Leave = { type: string; start_date: string; end_date: string; start_time?: string | null; end_time?: string | null };

/** `existing` holds the doctor's pending and approved requests; `now` is the Dhaka time as HH:MM. */
export function leaveError(req: Leave, existing: Leave[], today: string, now: string): string | null {
  if (!['full_day', 'partial_day'].includes(req.type) || !req.start_date || !req.end_date) return 'Choose a type, start date and end date';
  if (req.start_date < today) return 'Leave cannot start in the past';
  if (req.end_date < req.start_date) return 'End date cannot be before the start date';
  const partial = req.type === 'partial_day';
  if (partial) {
    if (req.end_date !== req.start_date) return 'A partial day break is for a single date';
    if (!TIME.test(req.start_time ?? '') || !TIME.test(req.end_time ?? '') || req.end_time! <= req.start_time!) return 'End time must be after start time';
    if (req.end_date === today && req.end_time!.slice(0, 5) <= now) return 'That break time has already passed today';
  }
  const clash = existing.find((l) =>
    l.start_date <= req.end_date && l.end_date >= req.start_date &&
    // two breaks on the same day are fine when their hours do not overlap
    !(partial && l.type === 'partial_day' && l.start_time && l.end_time &&
      (l.end_time.slice(0, 5) <= req.start_time!.slice(0, 5) || l.start_time.slice(0, 5) >= req.end_time!.slice(0, 5))));
  if (clash) return `You already have a request covering ${clash.start_date}${clash.end_date === clash.start_date ? '' : ` to ${clash.end_date}`}`;
  return null;
}

export function delayError(delay: number): string | null {
  return Number.isInteger(delay) && delay >= 0 && delay <= MAX_DELAY_MIN ? null : `Delay must be 0–${MAX_DELAY_MIN} minutes`;
}

export function dobError(dob: string, today: string): string | null {
  const real = /^\d{4}-\d{2}-\d{2}$/.test(dob) && !Number.isNaN(Date.parse(dob)) && new Date(dob).toISOString().startsWith(dob);
  if (!real || dob >= today) return 'Date of birth must be a past date';
  return dob < EARLIEST_DOB ? 'Date of birth cannot be before 1900' : null;
}
