// Dashboard date ranges in Asia/Dhaka. Returns inclusive YYYY-MM-DD bounds.
import { todayDhaka } from '@/lib/format';

export const RANGES = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'lastmonth', label: 'Last month' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
] as const;

const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export function resolveRange(range: string, dateFrom: string, dateTo: string) {
  const today = todayDhaka();
  const y = today.slice(0, 4);
  const m = today.slice(0, 7);
  let start = addDays(today, -6);
  let end = today;
  let key = range || '7d';
  if (key === '30d') start = addDays(today, -29);
  else if (key === 'month') start = `${m}-01`;
  else if (key === 'lastmonth') {
    const first = `${m}-01`;
    end = addDays(first, -1);
    start = `${end.slice(0, 7)}-01`;
  } else if (key === 'year') start = `${y}-01-01`;
  else if (key === 'custom' && isDate(dateFrom) && isDate(dateTo) && dateFrom <= dateTo) {
    start = dateFrom;
    end = dateTo;
  } else key = '7d';
  return { key, start, end, days: Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1 };
}

export const dhakaDayStart = (d: string) => `${d}T00:00:00+06:00`;
export const dhakaDayEnd = (d: string) => `${d}T23:59:59.999+06:00`;
