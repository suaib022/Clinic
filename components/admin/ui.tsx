import React from 'react';
import Link from 'next/link';
import DashboardSidebar from '@/components/DashboardSidebar';
import type { ListParams } from '@/lib/admin/listParams';
import { PAGE_SIZES } from '@/lib/admin/listParams';
import Toast from '@/components/admin/Toast';

/* ---------- Layout ---------- */
export function AdminPage({ title, subtitle, actions, children }: {
  title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <main className="main pt-5 admin-main">
      <div className="d-flex align-items-stretch" style={{ minHeight: 'calc(100vh - 100px)' }}>
        <DashboardSidebar role="admin" />
        <div className="flex-grow-1 admin-content">
          <div className="admin-page-header">
            <div>
              <h1 className="admin-title">{title}</h1>
              {subtitle && <p className="admin-subtitle">{subtitle}</p>}
            </div>
            {actions && <div className="admin-actions">{actions}</div>}
          </div>
          {children}
        </div>
      </div>
      <Toast />
    </main>
  );
}

/* ---------- Stats ---------- */
export function StatCard({ label, value, hint, icon, tone = 'blue' }: {
  label: string; value: React.ReactNode; hint?: string; icon?: string; tone?: 'blue' | 'green' | 'amber' | 'red' | 'violet';
}) {
  return (
    <div className="admin-stat">
      <div className="admin-stat-head">
        <span className="admin-stat-label">{label}</span>
        {icon && <span className={`admin-stat-icon tone-${tone}`}><i className={`bi ${icon}`} /></span>}
      </div>
      <div className="admin-stat-value">{value}</div>
      {hint && <div className="admin-stat-hint">{hint}</div>}
    </div>
  );
}

/* ---------- Status ---------- */
const STATUS_TONES: Record<string, string> = {
  confirmed: 'green', completed: 'green', active: 'green', paid: 'green', approved: 'green', resolved: 'green', available: 'green',
  pending: 'amber', scheduled: 'blue', waiting: 'amber', 'in_consultation': 'blue', 'in consultation': 'blue', partial: 'amber', syncing: 'blue', processing: 'blue',
  cancelled: 'red', canceled: 'red', rejected: 'red', 'no_show': 'red', 'no-show': 'red', unpaid: 'red', overdue: 'red', inactive: 'gray', refunded: 'violet', draft: 'gray',
};
export function StatusBadge({ status }: { status?: string | null }) {
  const label = (status || '—').toString();
  const tone = STATUS_TONES[label.toLowerCase()] ?? 'gray';
  return <span className={`admin-badge tone-${tone}`}>{label.replace(/_/g, ' ')}</span>;
}

/* ---------- Toolbar (GET form: search + filters, resets page) ---------- */
export function TableToolbar({ params, placeholder, filters = [], dateRange = false, basePath, extra = {} }: {
  params: ListParams;
  placeholder: string;
  basePath: string;
  extra?: Record<string, string>;
  filters?: { name: string; label: string; value: string; options: { value: string; label: string }[] }[];
  dateRange?: boolean;
}) {
  return (
    <form method="get" action={basePath} className="admin-toolbar" role="search">
      {Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="admin-search">
        <i className="bi bi-search" aria-hidden="true" />
        <input name="q" type="search" defaultValue={params.q} placeholder={placeholder} aria-label={placeholder} />
      </div>
      {filters.map((f) => (
        <select key={f.name} name={f.name} defaultValue={f.value} aria-label={f.label} className="admin-select">
          <option value="">{f.label}</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ))}
      {dateRange && (
        <>
          <input type="date" name="dateFrom" defaultValue={params.dateFrom} className="admin-select" aria-label="From date" />
          <input type="date" name="dateTo" defaultValue={params.dateTo} className="admin-select" aria-label="To date" />
        </>
      )}
      <select name="pageSize" defaultValue={String(params.pageSize)} className="admin-select" aria-label="Rows per page">
        {PAGE_SIZES.map((s) => <option key={s} value={s}>{s} / page</option>)}
      </select>
      <button className="btn admin-btn-primary" type="submit">Apply</button>
      <Link className="btn admin-btn-ghost" href={basePath}>Clear</Link>
    </form>
  );
}

/* ---------- Pagination (server-side; links keep filters) ---------- */
export function Pagination({ params, total, basePath, extra = {} }: { params: ListParams; total: number; basePath: string; extra?: Record<string, string> }) {
  const pages = Math.max(1, Math.ceil(total / params.pageSize));
  const current = Math.min(params.page, pages);
  const href = (page: number) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set("q", params.q);
    if (params.status) sp.set("status", params.status);
    Object.entries(extra).forEach(([k, v]) => v && sp.set(k, v));
    if (params.sort) sp.set("sort", params.sort);
    if (params.sort) sp.set('dir', params.dir);
    if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
    if (params.dateTo) sp.set('dateTo', params.dateTo);
    sp.set('pageSize', String(params.pageSize));
    sp.set('page', String(page));
    return `${basePath}?${sp.toString()}`;
  };
  const from = total === 0 ? 0 : (current - 1) * params.pageSize + 1;
  const to = Math.min(total, current * params.pageSize);
  return (
    <div className="admin-pager">
      <span className="admin-pager-info">Showing {from}–{to} of {total}</span>
      <div className="admin-pager-nav">
        <Link className={`admin-pager-btn ${current <= 1 ? 'disabled' : ''}`} href={href(current - 1)} aria-disabled={current <= 1} tabIndex={current <= 1 ? -1 : 0}>
          <i className="bi bi-chevron-left" /> Prev
        </Link>
        <span className="admin-pager-page">Page {current} of {pages}</span>
        <Link className={`admin-pager-btn ${current >= pages ? 'disabled' : ''}`} href={href(current + 1)} aria-disabled={current >= pages} tabIndex={current >= pages ? -1 : 0}>
          Next <i className="bi bi-chevron-right" />
        </Link>
      </div>
    </div>
  );
}

/* ---------- Table shell + empty state ---------- */
export function DataTableCard({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="admin-card">
      <div className="table-responsive admin-table-wrap">{children}</div>
      {footer}
    </div>
  );
}

export function EmptyState({ icon = 'bi-inbox', title, text }: { icon?: string; title: string; text?: string }) {
  return (
    <div className="admin-empty">
      <i className={`bi ${icon}`} aria-hidden="true" />
      <div className="fw-semibold">{title}</div>
      {text && <div className="small text-muted">{text}</div>}
    </div>
  );
}

export function SortLink({ label, column, params, basePath, extra = {} }: { label: string; column: string; params: ListParams; basePath: string; extra?: Record<string, string> }) {
  const active = params.sort === column;
  const nextDir = active && params.dir === 'asc' ? 'desc' : 'asc';
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.status) sp.set("status", params.status);
  if (params.dateFrom) sp.set("dateFrom", params.dateFrom);
  if (params.dateTo) sp.set("dateTo", params.dateTo);
  Object.entries(extra).forEach(([k, v]) => v && sp.set(k, v));
  sp.set("pageSize", String(params.pageSize));
  sp.set("sort", column);
  sp.set('dir', nextDir);
  return (
    <Link href={`${basePath}?${sp.toString()}`} className="admin-sort">
      {label} <i className={`bi ${active ? (params.dir === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down') : 'bi-arrow-down-up'}`} />
    </Link>
  );
}

/* Frame for pages that bring their own heading: same sidebar and background, no header. */
export function AdminFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="main pt-5 admin-main">
      <div className="d-flex align-items-stretch" style={{ minHeight: 'calc(100vh - 100px)' }}>
        <DashboardSidebar role="admin" />
        <div className="flex-grow-1 admin-content">{children}</div>
      </div>
    </main>
  );
}

/* ---------- Person cards (doctors, patients, staff, users) ---------- */
export function initialsOf(name?: string | null) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase() || '?';
}

export function PersonGrid({ children }: { children: React.ReactNode }) {
  return <div className="admin-person-grid">{children}</div>;
}

export function PersonCard({ name, avatarUrl, subtitle, tag, tagTone = 'blue', lines = [], href, actionLabel = 'Manage', footnote }: {
  name: string;
  avatarUrl?: string | null;
  subtitle?: string | null;
  tag?: string | null;
  tagTone?: string;
  lines?: { icon: string; text?: string | null }[];
  href: string;
  actionLabel?: string;
  footnote?: React.ReactNode;
}) {
  return (
    <article className="admin-person">
      <div className="admin-person-top">
        <span className="admin-person-avatar" aria-hidden="true">
          {avatarUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={avatarUrl} alt="" />
            : initialsOf(name)}
        </span>
        <div className="admin-person-id">
          <h3 className="admin-person-name">{name}</h3>
          {subtitle && <div className="admin-person-sub">{subtitle}</div>}
        </div>
        {tag && <span className={`admin-badge tone-${tagTone}`}>{tag}</span>}
      </div>
      <ul className="admin-person-lines">
        {lines.filter((l) => l.text).map((l, i) => (
          <li key={i}><i className={`bi ${l.icon}`} aria-hidden="true" /><span>{l.text}</span></li>
        ))}
      </ul>
      <div className="admin-person-foot">
        <div className="admin-person-note">{footnote}</div>
        <a className="btn admin-btn-ghost" href={href}>{actionLabel}</a>
      </div>
    </article>
  );
}
