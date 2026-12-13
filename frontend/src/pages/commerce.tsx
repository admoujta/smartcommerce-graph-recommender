import { t } from '@/lib/i18n'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, MessageSquare, Search, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Facts, Field, OrderBadge, PageHeader, Pagination, Panel, Rating } from '@/components/shared'
import { GraphLink } from '@/components/entity'
import { initials } from '@/lib/entities'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, date, number } from '@/lib/format'
import type { Customer, CustomerDetails, Order, Page, Review } from '@/lib/types'

function useListingFilters() {
  const [filters, setFilters] = useSearchParams()
  const page = Number(filters.get('page') ?? 1)
  const q = filters.get('q') ?? ''
  const debounced = useDebouncedValue(q.trim())
  function update(key: string, value: string) {
    const next = new URLSearchParams(filters)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setFilters(next, { replace: key !== 'page' })
  }
  return { filters, q, debounced, page, update }
}

function ListingSearch({ label, placeholder, value, change }: {
  label: string; placeholder: string; value: string; change: (value: string) => void
}) {
  return <Field label={label}><div className="input-icon"><Search size={16} />
    <Input type="search" maxLength={100} placeholder={placeholder} value={value} onChange={(event) => change(event.target.value)} />
  </div></Field>
}

export function Customers() {
  const { q, debounced, page, update } = useListingFilters()
  const query = useApi<Page<Customer>>(queryPath('/customers', { q: debounced, page }))
  return <>
    <PageHeader title={t("Customers")} description={t("Explore customer profiles, preferences, and purchase histories.")} />
    <Panel>
      <div className="filter-bar compact-filters"><ListingSearch label={t("Search customers")} placeholder={t("Name, ID, city or profile")} value={q} change={(value) => update('q', value)} /></div>
      <DataState query={query} label={t("Loading customers")}>{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t("Customer")}</th><th scope="col">{t("Email")}</th><th scope="col">{t("City")}</th><th scope="col">{t("Profile")}</th><th scope="col">{t("Joined")}</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.customer_id}>
            <td><div className="product-cell"><span className="initials">{initials(item.name)}</span><div>
              <Link className="row-primary" to={`/admin/customers/${item.customer_id}`}>{item.name}</Link><small>{item.customer_id}</small>
            </div></div></td>
            <td>{item.email}</td><td>{item.city ?? '—'}</td><td>{item.profile ? <Badge variant="secondary">{t(item.profile)}</Badge> : '—'}</td><td>{date(item.created_at)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title={t("No matching customers")} description={t("Try another name, customer ID, or city.")} />}
        <Pagination page={data} onPage={(next) => update('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

function OrdersTable({ orders, showCustomer = true }: { orders: Order[]; showCustomer?: boolean }) {
  return <div className="table-wrap"><table className="data-table">
    <thead><tr><th scope="col">{t("Order")}</th>{showCustomer && <th scope="col">{t("Customer")}</th>}<th scope="col">{t("Date")}</th><th scope="col">{t("Status")}</th><th scope="col" className="numeric">{t("Units")}</th><th scope="col" className="numeric">{t("Total")}</th></tr></thead>
    <tbody>{orders.map((order) => <tr key={order.order_id}>
      <td><Link className="row-primary" to={`/admin/orders/${order.order_id}`}>{order.order_id}</Link></td>
      {showCustomer && <td><Link className="row-primary" to={`/admin/customers/${order.customer_id}`}>{order.customer_id}</Link></td>}
      <td>{date(order.created_at)}</td><td><OrderBadge status={order.status} /></td>
      <td className="numeric">{number(order.items.reduce((count, item) => count + item.quantity, 0))}</td>
      <td className="numeric">{currency(order.total)}</td>
    </tr>)}</tbody>
  </table></div>
}

export function CustomerPage() {
  const { customerId = '' } = useParams()
  const { page, update } = useListingFilters()
  const customer = useApi<CustomerDetails>(`/customers/${encodeURIComponent(customerId)}`)
  const history = useApi<Page<Order>>(queryPath(`/customers/${encodeURIComponent(customerId)}/purchases`, {
    page, page_size: 10,
  }), { enabled: Boolean(customer.data) })

  return <>
    <PageHeader title={customer.data?.name ?? t("Customer details")} description={customerId}>
      {customer.data && <>
        <GraphLink type="customer" id={customerId} />
        <Link to={`/admin/recommendations?customer=${encodeURIComponent(customerId)}`} className="primary-link"><Sparkles size={16} />{t("Recommendations")}</Link>
      </>}
    </PageHeader>
    <DataState query={customer} label={t("Loading customer")}>{(data) => <>
      <div className="detail-grid">
        <Panel title={t("Customer profile")}>
          <Facts values={[[t("Email"), data.email], [t("City"), data.city ?? '—'], [t("Profile"), data.profile ? t(data.profile) : '—'], [t("Joined"), date(data.created_at)]]} />
        </Panel>
        <Panel title={t("Shopping activity")}>
          <Facts values={[
            [t("Orders placed"), number(data.order_count)], [t("Completed orders"), number(data.completed_order_count)],
            [t("Total spent"), currency(data.total_spent)], [t("Category preferences"), data.categories.map((item) => t(item.name)).join(', ') || '—'],
          ]} />
        </Panel>
      </div>
      <Panel title={t("Purchase history")} description={t("Completed orders")} action={<Link to={`/admin/orders?customer_id=${customerId}`} className="text-link">{t("All orders")} <ArrowRight size={14} /></Link>}>
        <DataState query={history} label={t("Loading purchase history")}>{(result) => <>
          {result.items.length ? <OrdersTable orders={result.items} showCustomer={false} /> : <Empty title={t("No completed purchases")} />}
          <Pagination page={result} onPage={(next) => update('page', String(next))} />
        </>}</DataState>
      </Panel>
      <Link className="outline-link detail-footer" to={`/admin/reviews/academic?customer_id=${customerId}`}><MessageSquare size={16} />{t("Customer reviews")}</Link>
    </>}</DataState>
  </>
}

export function Orders() {
  const { filters, q, debounced, page, update } = useListingFilters()
  const status = filters.get('status') ?? ''
  const customer = filters.get('customer_id') ?? ''
  const query = useApi<Page<Order>>(queryPath('/orders', { q: debounced, status, customer_id: customer, page }))
  return <>
    <PageHeader title={t("Orders")} description={t("Track completed, pending, and cancelled orders.")} />
    <Panel>
      <div className="filter-bar compact-filters">
        <ListingSearch label={t("Search orders")} placeholder={t("Order or customer ID")} value={q} change={(value) => update('q', value)} />
        <Field label={t("Status")}><select value={status} onChange={(event) => update('status', event.target.value)}>
          <option value="">{t("All statuses")}</option><option value="completed">{t("Completed")}</option><option value="pending">{t("Pending")}</option><option value="cancelled">{t("Cancelled")}</option>
        </select></Field>
        {customer && <button type="button" className="outline-link" onClick={() => update('customer_id', '')}>{t("Clear customer")} {customer}</button>}
      </div>
      <DataState query={query} label={t("Loading orders")}>{(data) => <>
        {data.items.length ? <OrdersTable orders={data.items} /> : <Empty title={t("No matching orders")} description={t("Try another search or order status.")} />}
        <Pagination page={data} onPage={(next) => update('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

export function OrderPage() {
  const { orderId = '' } = useParams()
  const query = useApi<Order>(`/orders/${encodeURIComponent(orderId)}`)
  return <>
    <PageHeader title={orderId || t("Order details")} description={query.data ? t("Placed on {{v1}}", { v1: date(query.data.created_at) }) : undefined}>
      {query.data && <GraphLink type="order" id={orderId} />}
    </PageHeader>
    <DataState query={query} label={t("Loading order")}>{(data) => <>
      <Panel title={t("Order summary")}>
        <Facts values={[
          [t("Status"), <OrderBadge key="order-status" status={data.status} />],
          [t("Customer"), <Link key="order-customer" className="row-primary" to={`/admin/customers/${data.customer_id}`}>{data.customer_id}</Link>],
          [t("Total"), currency(data.total)],
        ]} />
      </Panel>
      <Panel title={t("Order items")}>
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t("Product")}</th><th scope="col" className="numeric">{t("Quantity")}</th><th scope="col" className="numeric">{t("Unit price")}</th><th scope="col" className="numeric">{t("Subtotal")}</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.product_id}>
            <td><Link className="row-primary" to={`/admin/products/${item.product_id}`}>{item.product_id}</Link></td>
            <td className="numeric">{number(item.quantity)}</td><td className="numeric">{currency(item.price)}</td>
            <td className="numeric">{currency(item.quantity * item.price)}</td>
          </tr>)}</tbody>
        </table></div>
      </Panel>
    </>}</DataState>
  </>
}

export function Reviews() {
  const { filters, q, debounced, page, update } = useListingFilters()
  const rating = filters.get('rating') ?? ''
  const customer = filters.get('customer_id') ?? ''
  const product = filters.get('product_id') ?? ''
  const query = useApi<Page<Review>>(queryPath('/reviews', { q: debounced, rating, customer_id: customer, product_id: product, page }))
  return <>
    <PageHeader title={t("Academic reviews")} description={t("Read customer feedback and filter reviews by rating.")} />
    <Panel>
      <div className="filter-bar compact-filters">
        <ListingSearch label={t("Search reviews")} placeholder={t("Comment, review, product or customer ID")} value={q} change={(value) => update('q', value)} />
        <Field label={t("Rating")}><select value={rating} onChange={(event) => update('rating', event.target.value)}>
          <option value="">{t("All ratings")}</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}
        </select></Field>
        {customer && <button type="button" className="outline-link" onClick={() => update('customer_id', '')}>{t("Clear customer")} {customer}</button>}
        {product && <button type="button" className="outline-link" onClick={() => update('product_id', '')}>{t("Clear product")} {product}</button>}
      </div>
      <DataState query={query} label={t("Loading reviews")}>{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t("Review")}</th><th scope="col">{t("Product")}</th><th scope="col">{t("Customer")}</th><th scope="col">{t("Rating")}</th><th scope="col">{t("Date")}</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.review_id}>
            <td><Link className="row-primary" to={`/admin/reviews/${item.review_id}`}>{item.comment ? t(item.comment) : item.review_id}</Link><small>{item.review_id}</small></td>
            <td><Link className="row-primary" to={`/admin/products/${item.product_id}`}>{item.product_id}</Link></td>
            <td><Link className="row-primary" to={`/admin/customers/${item.customer_id}`}>{item.customer_id}</Link></td>
            <td><Rating value={item.rating} /></td><td>{date(item.created_at)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title={t("No matching reviews")} description={t("Try a different search or rating.")} />}
        <Pagination page={data} onPage={(next) => update('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

export function ReviewPage() {
  const { reviewId = '' } = useParams()
  const query = useApi<Review>(`/reviews/${encodeURIComponent(reviewId)}`)
  return <>
    <PageHeader title={reviewId || t("Review details")} description={t("Customer review")}>
      {query.data && <GraphLink type="review" id={reviewId} />}
    </PageHeader>
    <DataState query={query} label={t("Loading review")}>{(data) => <Panel title={t("Review information")}>
      <Facts values={[
        [t("Product"), <Link key="review-product" className="row-primary" to={`/admin/products/${data.product_id}`}>{data.product_id}</Link>],
        [t("Customer"), <Link key="order-customer" className="row-primary" to={`/admin/customers/${data.customer_id}`}>{data.customer_id}</Link>],
        [t("Rating"), <Rating key="review-rating" value={data.rating} />], [t("Date"), date(data.created_at)], [t("Comment"), data.comment ? t(data.comment) : '—'],
      ]} />
    </Panel>}</DataState>
  </>
}
