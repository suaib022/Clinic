// Shared query-string parsing for admin lists (server-side pagination, search, filters).
export const PAGE_SIZES = [10, 20, 50, 100] as const;

export type ListParams = {
  q: string;
  page: number;
  pageSize: number;
  from: number;
  to: number;
  status: string;
  sort: string;
  dir: 'asc' | 'desc';
  dateFrom: string;
  dateTo: string;
};

type Raw = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function parseListParams(sp: Raw, opts: { defaultSort?: string; defaultDir?: 'asc' | 'desc' } = {}): ListParams {
  const size = Number(one(sp.pageSize));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(size) ? size : 10;
  const page = Math.max(1, Math.floor(Number(one(sp.page)) || 1));
  const dir = one(sp.dir) === 'asc' ? 'asc' : one(sp.dir) === 'desc' ? 'desc' : (opts.defaultDir ?? 'desc');
  return {
    q: one(sp.q).trim().slice(0, 100),
    page,
    pageSize,
    from: (page - 1) * pageSize,
    to: page * pageSize - 1,
    status: one(sp.status),
    sort: one(sp.sort) || opts.defaultSort || '',
    dir,
    dateFrom: one(sp.dateFrom),
    dateTo: one(sp.dateTo),
  };
}

// Escape user input for PostgREST ilike patterns (commas and parens break .or() filters).
export function ilikeTerm(q: string) {
  return `%${q.replace(/[%_,()]/g, ' ').trim()}%`;
}
