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
    <PageHeader title="Customers" description="Explore customer profiles, preferences, and purchase histories." />
    <Panel>
      <div className="filter-bar compact-filters"><ListingSearch label="Search customers" placeholder="Name, ID, city or profile" value={q} change={(value) => update('q', value)} /></div>
      <DataState query={query} label="Loading customers">{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Customer</th><th scope="col">Email</th><th scope="col">City</th><th scope="col">Profile</th><th scope="col">Joined</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.customer_id}>
            <td><div className="product-cell"><span className="initials">{initials(item.name)}</span><div>
              <Link className="row-primary" to={`/admin/customers/${item.customer_id}`}>{item.name}</Link><small>{item.customer_id}</small>
            </div></div></td>
            <td>{item.email}</td><td>{item.city ?? '—'}</td><td>{item.profile ? <Badge variant="secondary">{item.profile}</Badge> : '—'}</td><td>{date(item.created_at)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title="No matching customers" description="Try another name, customer ID, or city." />}
        <Pagination page={data} onPage={(next) => update('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

function OrdersTable({ orders, showCustomer = true }: { orders: Order[]; showCustomer?: boolean }) {
  return <div className="table-wrap"><table className="data-table">
    <thead><tr><th scope="col">Order</th>{showCustomer && <th scope="col">Customer</th>}<th scope="col">Date</th><th scope="col">Status</th><th scope="col" className="numeric">Units</th><th scope="col" className="numeric">Total</th></tr></thead>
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
    <PageHeader title={customer.data?.name ?? 'Customer details'} description={customerId}>
      {customer.data && <>
        <GraphLink type="customer" id={customerId} />
        <Link to={`/admin/recommendations?customer=${encodeURIComponent(customerId)}`} className="primary-link"><Sparkles size={16} />Recommendations</Link>
      </>}
    </PageHeader>
    <DataState query={customer} label="Loading customer">{(data) => <>
      <div className="detail-grid">
        <Panel title="Customer profile">
          <Facts values={[['Email', data.email], ['City', data.city ?? '—'], ['Profile', data.profile ?? '—'], ['Joined', date(data.created_at)]]} />
        </Panel>
        <Panel title="Shopping activity">
          <Facts values={[
            ['Orders placed', number(data.order_count)], ['Completed orders', number(data.completed_order_count)],
            ['Total spent', currency(data.total_spent)], ['Category preferences', data.categories.map((item) => item.name).join(', ') || '—'],
          ]} />
        </Panel>
      </div>
      <Panel title="Purchase history" description="Completed orders" action={<Link to={`/admin/orders?customer_id=${customerId}`} className="text-link">All orders <ArrowRight size={14} /></Link>}>
        <DataState query={history} label="Loading purchase history">{(result) => <>
          {result.items.length ? <OrdersTable orders={result.items} showCustomer={false} /> : <Empty title="No completed purchases" />}
          <Pagination page={result} onPage={(next) => update('page', String(next))} />
        </>}</DataState>
      </Panel>
      <Link className="outline-link detail-footer" to={`/admin/reviews?customer_id=${customerId}`}><MessageSquare size={16} />Customer reviews</Link>
    </>}</DataState>
  </>
}

export function Orders() {
  const { filters, q, debounced, page, update } = useListingFilters()
  const status = filters.get('status') ?? ''
  const customer = filters.get('customer_id') ?? ''
  const query = useApi<Page<Order>>(queryPath('/orders', { q: debounced, status, customer_id: customer, page }))
  return <>
    <PageHeader title="Orders" description="Track completed, pending, and cancelled orders." />
    <Panel>
      <div className="filter-bar compact-filters">
        <ListingSearch label="Search orders" placeholder="Order or customer ID" value={q} change={(value) => update('q', value)} />
        <Field label="Status"><select value={status} onChange={(event) => update('status', event.target.value)}>
          <option value="">All statuses</option><option value="completed">Completed</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option>
        </select></Field>
        {customer && <button type="button" className="outline-link" onClick={() => update('customer_id', '')}>Clear customer {customer}</button>}
      </div>
      <DataState query={query} label="Loading orders">{(data) => <>
        {data.items.length ? <OrdersTable orders={data.items} /> : <Empty title="No matching orders" description="Try another search or order status." />}
        <Pagination page={data} onPage={(next) => update('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

export function OrderPage() {
  const { orderId = '' } = useParams()
  const query = useApi<Order>(`/orders/${encodeURIComponent(orderId)}`)
  return <>
    <PageHeader title={orderId || 'Order details'} description={query.data ? `Placed on ${date(query.data.created_at)}` : undefined}>
      {query.data && <GraphLink type="order" id={orderId} />}
    </PageHeader>
    <DataState query={query} label="Loading order">{(data) => <>
      <Panel title="Order summary">
        <Facts values={[
          ['Status', <OrderBadge key="order-status" status={data.status} />],
          ['Customer', <Link key="order-customer" className="row-primary" to={`/admin/customers/${data.customer_id}`}>{data.customer_id}</Link>],
          ['Total', currency(data.total)],
        ]} />
      </Panel>
      <Panel title="Order items">
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Product</th><th scope="col" className="numeric">Quantity</th><th scope="col" className="numeric">Unit price</th><th scope="col" className="numeric">Subtotal</th></tr></thead>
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
    <PageHeader title="Reviews" description="Read customer feedback and filter reviews by rating." />
    <Panel>
      <div className="filter-bar compact-filters">
        <ListingSearch label="Search reviews" placeholder="Comment, review, product or customer ID" value={q} change={(value) => update('q', value)} />
        <Field label="Rating"><select value={rating} onChange={(event) => update('rating', event.target.value)}>
          <option value="">All ratings</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}
        </select></Field>
        {customer && <button type="button" className="outline-link" onClick={() => update('customer_id', '')}>Clear customer {customer}</button>}
        {product && <button type="button" className="outline-link" onClick={() => update('product_id', '')}>Clear product {product}</button>}
      </div>
      <DataState query={query} label="Loading reviews">{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Review</th><th scope="col">Product</th><th scope="col">Customer</th><th scope="col">Rating</th><th scope="col">Date</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.review_id}>
            <td><Link className="row-primary" to={`/admin/reviews/${item.review_id}`}>{item.comment ?? item.review_id}</Link><small>{item.review_id}</small></td>
            <td><Link className="row-primary" to={`/admin/products/${item.product_id}`}>{item.product_id}</Link></td>
            <td><Link className="row-primary" to={`/admin/customers/${item.customer_id}`}>{item.customer_id}</Link></td>
            <td><Rating value={item.rating} /></td><td>{date(item.created_at)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title="No matching reviews" description="Try a different search or rating." />}
        <Pagination page={data} onPage={(next) => update('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

export function ReviewPage() {
  const { reviewId = '' } = useParams()
  const query = useApi<Review>(`/reviews/${encodeURIComponent(reviewId)}`)
  return <>
    <PageHeader title={reviewId || 'Review details'} description="Customer review">
      {query.data && <GraphLink type="review" id={reviewId} />}
    </PageHeader>
    <DataState query={query} label="Loading review">{(data) => <Panel title="Review information">
      <Facts values={[
        ['Product', <Link key="review-product" className="row-primary" to={`/admin/products/${data.product_id}`}>{data.product_id}</Link>],
        ['Customer', <Link key="order-customer" className="row-primary" to={`/admin/customers/${data.customer_id}`}>{data.customer_id}</Link>],
        ['Rating', <Rating key="review-rating" value={data.rating} />], ['Date', date(data.created_at)], ['Comment', data.comment ?? '—'],
      ]} />
    </Panel>}</DataState>
  </>
}
