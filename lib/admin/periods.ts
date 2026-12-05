// Groups YYYY-MM-DD dates into day, ISO-week (Monday start) or month buckets.
export type Grain = 'day' | 'week' | 'month';
export const GRAINS: { value: Grain; label: string }[] = [
  { value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' },
];

export function bucketOf(date: string, grain: Grain): string {
  if (grain === 'month') return date.slice(0, 7);
  if (grain === 'day') return date;
  const d = new Date(`${date}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

// Every bucket between start and end, so empty periods still appear as zero.
export function bucketsBetween(start: string, end: string, grain: Grain): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`).getTime();
  while (d.getTime() <= last) {
    const key = bucketOf(d.toISOString().slice(0, 10), grain);
    if (!seen.has(key)) { seen.add(key); out.push(key); }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}
