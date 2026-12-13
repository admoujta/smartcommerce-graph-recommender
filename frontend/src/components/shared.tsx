import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Star } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { number, titleCase } from '@/lib/format'
import type { OrderStatus, Page } from '@/lib/types'

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header className="page-heading">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {children && <div className="heading-actions">{children}</div>}
  </header>
}

export function Panel({ title, description, action, children, className }: {
  title?: string; description?: string; action?: ReactNode; children: ReactNode; className?: string
}) {
  return <section className={cn('panel', className)}>
    {(title || action) && <header className="panel-heading">
      <div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>
      {action}
    </header>}
    {children}
  </section>
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="state-box" role="status">
    <span className="loading-ring" aria-hidden="true" /><span>{label}…</span>
  </div>
}

export function ErrorState({ error, retry }: { error: Error; retry?: () => void }) {
  return <div className="state-box" role="alert">
    <AlertCircle size={21} className="text-destructive" /><strong>Unable to load this view</strong>
    <span>{error.message === 'Failed to fetch' ? 'The API could not be reached.' : error.message}</span>
    {retry && <Button variant="outline" size="sm" onClick={retry}>Try again</Button>}
  </div>
}

export function Empty({ title = 'No results', description }: { title?: string; description?: string }) {
  return <div className="state-box">
    <Inbox size={22} aria-hidden="true" /><strong>{title}</strong>{description && <span>{description}</span>}
  </div>
}

export function DataState<T>({ query, children, label }: {
  query: UseQueryResult<T, Error>; children: (data: T) => ReactNode; label?: string
}) {
  if (query.isPending) return <Loading label={label} />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  return children(query.data)
}

export function Pagination({ page, onPage }: { page: Page<unknown>; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(page.total / page.page_size))
  const first = page.items.length ? ((page.page - 1) * page.page_size) + 1 : 0
  const last = first ? first + page.items.length - 1 : 0
  return <div className="pagination">
    <span>{page.total ? `${number(first)}–${number(last)} of ${number(page.total)}` : '0 results'}</span>
    <div aria-label="Pagination" className="pagination-buttons">
      <Button variant="outline" size="icon-sm" disabled={page.page <= 1} aria-label="Previous page" onClick={() => onPage(page.page - 1)}><ChevronLeft /></Button>
      <span>Page {page.page} of {pages}</span>
      <Button variant="outline" size="icon-sm" disabled={page.page >= pages} aria-label="Next page" onClick={() => onPage(page.page + 1)}><ChevronRight /></Button>
    </div>
  </div>
}

export function OrderBadge({ status }: { status: OrderStatus }) {
  return <Badge variant="outline" className={`status-badge ${status}`}><span className="status-dot" />{titleCase(status)}</Badge>
}

export function StockBadge({ stock }: { stock: number }) {
  return <Badge variant="outline" className={`status-badge ${stock > 0 ? 'completed' : 'cancelled'}`}>
    <span className="status-dot" />{stock > 0 ? `${number(stock)} in stock` : 'Out of stock'}
  </Badge>
}

export function Rating({ value }: { value: number }) {
  return <span className="rating"><Star size={14} fill="currentColor" aria-hidden="true" /><span>{value.toFixed(1)} / 5</span></span>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="form-field"><span>{label}</span>{children}</label>
}

export function Facts({ values }: { values: [string, ReactNode][] }) {
  return <dl className="facts">{values.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
}
