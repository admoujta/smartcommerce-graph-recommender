import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, PackagePlus, RefreshCw, Save, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { DataState, Empty, Facts, Field, OrderBadge, PageHeader, Pagination, Panel, StockBadge } from '@/components/shared'
import { ProductMark } from '@/components/entity'
import { algorithms } from '@/lib/algorithms'
import { apiRequest, queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, date, number, titleCase } from '@/lib/format'
import type { Algorithm, Brand, Category, Graph, Page } from '@/lib/types'
import type { Account, DemoOrder, DemoStats, RecommendationSettings, ShopProduct } from '@/store/types'
import { GraphCanvas } from './graph'

function useSearchList(path: string) {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const q = useDebouncedValue(search.trim())
  const page = params.get('page') ?? '1'
  const change = (key: 'q' | 'page', value: string) => {
    const next = new URLSearchParams(params)
    if (key === 'q') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'q' })
  }
  return { search, change, url: queryPath(path, { q, page }) }
}

function ResultSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <div className="filter-bar compact-filters"><Field label={label}><div className="input-icon"><Search size={16} />
    <Input type="search" value={value} onChange={(event) => onChange(event.target.value)} maxLength={100} />
  </div></Field></div>
}

export function DemoSummary() {
  const summary = useApi<DemoStats>('/admin/summary', { poll: 15_000 })
  return <Panel title="Storefront activity" description="Demonstration transactions" className="live-summary"
    action={<Link className="text-link" to="/admin/store/orders">Manage live orders <ArrowRight size={15} /></Link>}>
    <DataState query={summary} label="Loading storefront activity">{(data) => <div className="experiment-summary demo-summary-grid">
      <div><strong>{number(data.total_orders)}</strong><span>Live orders</span></div>
      <div><strong>{number(data.completed_orders)}</strong><span>Completed orders</span></div>
      <div><strong>{currency(data.revenue_minor / 100)}</strong><span>Simulated revenue</span></div>
      <div><strong>{number(data.registered_customers)}</strong><span>Shopper accounts</span></div>
      <div><strong>{number(data.pending_graph_sync)}</strong><span>Graph updates pending</span></div>
    </div>}</DataState>
  </Panel>
}

export function StoreCatalogAdmin() {
  const { search, change, url } = useSearchList('/admin/products')
  const query = useApi<Page<ShopProduct>>(url)
  return <>
    <PageHeader title="Manage products" description="Create products, update storefront listings, and set available inventory.">
      <Link className="primary-link" to="/admin/store/products/new"><PackagePlus size={17} />Add product</Link>
    </PageHeader>
    <Panel>
      <ResultSearch value={search} onChange={(next) => change('q', next)} label="Search storefront products" />
      <DataState query={query} label="Loading storefront products">{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Product</th><th scope="col">Visibility</th><th scope="col">Inventory</th><th scope="col" className="numeric">Price</th><th scope="col">Actions</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.product_id}>
            <td><div className="product-cell"><ProductMark category={item.category_id} /><div><Link className="row-primary" to={`/admin/store/products/${item.product_id}`}>{item.name}</Link><small>{item.product_id}</small></div></div></td>
            <td><Badge variant={item.active ? 'secondary' : 'outline'}>{item.active ? 'Active' : 'Archived'}</Badge></td>
            <td><StockBadge stock={item.stock} /></td><td className="numeric">{currency(item.price)}</td>
            <td><Link className="text-link" to={`/admin/store/products/${item.product_id}`}>Edit</Link></td>
          </tr>)}</tbody>
        </table></div> : <Empty title="No storefront products found" />}
        <Pagination page={data} onPage={(next) => change('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

function ProductForm({ initial }: { initial?: ShopProduct }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState(initial?.category_id ?? '')
  const [brand, setBrand] = useState(initial?.brand_id ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [price, setPrice] = useState(initial ? String(initial.price_minor / 100) : '')
  const [stock, setStock] = useState(initial ? String(initial.stock) : '')
  const [active, setActive] = useState(initial?.active ?? true)
  const cache = useQueryClient()
  const navigate = useNavigate()
  const categories = useApi<Category[]>('/shop/categories')
  const brands = useApi<Brand[]>('/shop/brands')
  const save = useMutation({
    mutationFn: () => apiRequest<ShopProduct>(initial ? `/admin/products/${initial.product_id}` : '/admin/products', {
      method: initial ? 'PUT' : 'POST',
      body: JSON.stringify({
        name, category_id: category, brand_id: brand, description,
        price_minor: Math.round(Number(price) * 100), stock: Number(stock), active,
      }),
    }),
    onSuccess: async () => {
      await cache.invalidateQueries({ predicate: (query) => ['/admin/products', '/shop/'].some((prefix) => String(query.queryKey[0]).startsWith(prefix)) })
      navigate('/admin/store/products')
    },
  })
  return <Panel title="Storefront listing" description="Storefront changes are scoped to demonstration inventory.">
    <form className="admin-form" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <Field label="Product name"><Input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <div className="admin-form-grid">
        <Field label="Category"><select required value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Select category</option>{categories.data?.map((item) => <option key={item.category_id} value={item.category_id}>{item.name}</option>)}
        </select></Field>
        <Field label="Brand"><select required value={brand} onChange={(event) => setBrand(event.target.value)}>
          <option value="">Select brand</option>{brands.data?.map((item) => <option key={item.brand_id} value={item.brand_id}>{item.name}</option>)}
        </select></Field>
        <Field label="Price (MAD)"><Input type="number" min={0} max={1_000_000} step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} /></Field>
        <Field label="Available stock"><Input type="number" min={0} max={1_000_000} step="1" required value={stock} onChange={(event) => setStock(event.target.value)} /></Field>
      </div>
      <Field label="Description"><textarea maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      <label className="store-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Visible on the storefront</label>
      {save.error && <p className="inline-error" role="alert">{save.error.message}</p>}
      <Button type="submit" disabled={save.isPending}><Save size={15} />Save product</Button>
    </form>
  </Panel>
}

export function ManageProductPage() {
  const { productId } = useParams()
  const query = useApi<ShopProduct>(`/admin/products/${encodeURIComponent(productId ?? '')}`, { enabled: Boolean(productId) })
  return <>
    <PageHeader title={productId ? query.data?.name ?? 'Edit product' : 'Add product'} description={productId}>
      <Link className="outline-link" to="/admin/store/products">Back to products</Link>
    </PageHeader>
    {productId ? <DataState query={query} label="Loading product">{(data) => <ProductForm key={data.product_id} initial={data} />}</DataState> : <ProductForm />}
  </>
}

function CustomerRow({ account }: { account: Account }) {
  const [name, setName] = useState(account.name)
  const [active, setActive] = useState(account.active)
  const cache = useQueryClient()
  const save = useMutation({
    mutationFn: () => apiRequest<Account>(`/admin/customers/${account.account_id}`, { method: 'PATCH', body: JSON.stringify({ name, active }) }),
    onSuccess: () => void cache.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('/admin/customers') }),
  })
  return <tr>
    <td><strong>{account.name}</strong><small>{account.account_id}</small></td><td>{account.email}</td>
    <td>{account.academic_customer_id ? <Link className="text-link" to={`/admin/customers/${account.academic_customer_id}`}>{account.academic_customer_id} <ArrowUpRight size={14}/></Link> : '—'}</td>
    <td><form className="admin-inline" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <Input aria-label={`Name for ${account.email}`} required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
      <label className="store-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Active</label>
      <Button variant="outline" size="sm" disabled={save.isPending || (name === account.name && active === account.active)} type="submit">Save</Button>
      {save.error && <span className="inline-error" role="alert">{save.error.message}</span>}
    </form></td>
  </tr>
}

export function ManageCustomers() {
  const { search, change, url } = useSearchList('/admin/customers')
  const query = useApi<Page<Account>>(url)
  return <>
    <PageHeader title="Manage shoppers" description="Edit registered shopper profiles and control storefront access." />
    <Panel>
      <ResultSearch label="Search shopper accounts" value={search} onChange={(next) => change('q', next)} />
      <DataState query={query} label="Loading shopper accounts">{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Shopper</th><th scope="col">Email</th><th scope="col">Academic profile</th><th scope="col">Account settings</th></tr></thead>
          <tbody>{data.items.map((account) => <CustomerRow key={account.account_id} account={account} />)}</tbody>
        </table></div> : <Empty title="No matching shopper accounts" />}
        <Pagination page={data} onPage={(next) => change('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

export function ManageOrders() {
  const { search, change, url } = useSearchList('/admin/orders')
  const query = useApi<Page<DemoOrder>>(url, { poll: 10000 })
  return <>
    <PageHeader title="Manage live orders" description="Track demo orders, control fulfillment, and inspect graph synchronization." />
    <Panel>
      <ResultSearch label="Search live orders" value={search} onChange={(next) => change('q', next)} />
      <DataState query={query} label="Loading live orders">{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Order</th><th scope="col">Recipient</th><th scope="col">Status</th><th scope="col">Graph</th><th scope="col" className="numeric">Total</th></tr></thead>
          <tbody>{data.items.map((order) => <tr key={order.order_id}>
            <td><Link className="row-primary" to={`/admin/store/orders/${order.order_id}`}>{order.order_id}</Link><small>{date(order.created_at)}</small></td>
            <td>{order.recipient}</td><td><OrderBadge status={order.status} /><small>{titleCase(order.fulfillment)}</small></td>
            <td>{order.graph_synced ? 'Synchronized' : 'Pending'}</td><td className="numeric">{currency(order.total_minor / 100)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title="No live orders found" description="Orders placed at the storefront appear here." />}
        <Pagination page={data} onPage={(next) => change('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

function DemoGraph({ data }: { data: Graph }) {
  const [selected, select] = useState(data.root_id)
  const node = data.nodes.find((item) => item.id === selected)
  return <>
    <GraphCanvas data={data} selected={selected} onSelect={select} />
    {node && <div className="admin-form"><Field label="Selected node"><select value={node.id} onChange={(event) => select(event.target.value)}>
      {data.nodes.map((item) => <option key={item.id} value={item.id}>{item.type} · {item.label}</option>)}
    </select></Field><p className="muted">{node.id} · {node.type}</p></div>}
  </>
}

export function ManageOrderPage() {
  const { orderId = '' } = useParams()
  const path = `/admin/orders/${encodeURIComponent(orderId)}`
  const order = useApi<DemoOrder>(path, { poll: 5000 })
  const graph = useApi<Graph>(`${path}/graph`, { enabled: Boolean(order.data?.graph_synced) })
  const cache = useQueryClient()
  const update = useMutation({
    mutationFn: (action: 'ship' | 'deliver' | 'cancel' | 'sync') => apiRequest<DemoOrder>(`${path}/actions/${action}`, { method: 'POST' }),
    onSuccess: async (value) => {
      cache.setQueryData([path], value)
      await cache.invalidateQueries({ predicate: (query) => ['/admin/', '/shop/'].some((prefix) => String(query.queryKey[0]).startsWith(prefix)) })
    },
  })
  return <>
    <PageHeader title={orderId || 'Live order'}><Link to="/admin/store/orders" className="outline-link">Back to live orders</Link></PageHeader>
    <DataState query={order} label="Loading live order">{(data) => <>
      <div className="detail-grid">
        <Panel title="Order summary" action={<OrderBadge status={data.status} />}>
          <Facts values={[
            ['Recipient', data.recipient], ['Delivery address', `${data.address}, ${data.city}`], ['Fulfillment', titleCase(data.fulfillment)],
            ['Placed', date(data.created_at)], ['Payment', 'Simulated'], ['Total', currency(data.total_minor / 100)],
          ]} />
        </Panel>
        <Panel title="Order management" description={data.graph_synced ? 'Purchase graph synchronized' : 'Purchase graph update pending'}>
          <div className="admin-form order-actions">
            {data.status === 'completed' && data.fulfillment === 'unfulfilled' && <>
              <Button disabled={update.isPending} onClick={() => update.mutate('ship')}>Mark as shipped</Button>
              <Button variant="outline" disabled={update.isPending} onClick={() => update.mutate('cancel')}>Cancel order</Button>
            </>}
            {data.status === 'completed' && data.fulfillment === 'shipped' && <Button disabled={update.isPending} onClick={() => update.mutate('deliver')}>Mark as delivered</Button>}
            <Button variant="outline" disabled={update.isPending || data.graph_synced} onClick={() => update.mutate('sync')}><RefreshCw size={14} />Retry graph sync</Button>
            {update.error && <p className="inline-error" role="alert">{update.error.message}</p>}
          </div>
        </Panel>
      </div>
      <Panel title="Order items">
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col" className="numeric">Subtotal</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.product_id}>
            <td><Link className="row-primary" to={`/admin/store/products/${item.product_id}`}>{item.name}</Link></td>
            <td>{item.quantity}</td><td className="numeric">{currency(item.quantity * item.unit_price_minor / 100)}</td>
          </tr>)}</tbody>
        </table></div>
      </Panel>
      <Panel title="Demo purchase graph" description="Neo4j projection for this order">
        {data.graph_synced ? <DataState query={graph} label="Loading order graph">{(result) => result.nodes.length
          ? <DemoGraph data={result} /> : <Empty title="This order is not in the graph yet" />}</DataState>
          : <Empty title="Graph update pending" description="The system retries synchronization automatically." />}
      </Panel>
    </>}</DataState>
  </>
}

function StrategyForm({ settings }: { settings: RecommendationSettings }) {
  const [algorithm, setAlgorithm] = useState(settings.algorithm)
  const [alpha, setAlpha] = useState(settings.alpha)
  const cache = useQueryClient()
  const save = useMutation({
    mutationFn: () => apiRequest<RecommendationSettings>('/admin/recommendation-settings', {
      method: 'PUT', body: JSON.stringify({ algorithm, alpha }),
    }),
    onSuccess: (value) => {
      cache.setQueryData(['/admin/recommendation-settings'], value)
      void cache.invalidateQueries({ queryKey: ['/shop/recommendations'] })
    },
  })
  return <form className="admin-form" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
    <Field label="Storefront algorithm"><select value={algorithm} onChange={(event) => { setAlgorithm(event.target.value as Algorithm); save.reset() }}>
      {Object.entries(algorithms).map(([key, details]) => <option key={key} value={key}>{details.name}</option>)}
    </select></Field>
    {algorithm === 'hybrid' && <div className="alpha-control"><div><strong>Jaccard weight</strong><output>{Math.round(alpha * 100)}%</output></div>
      <Slider value={[alpha]} onValueChange={([value]) => { setAlpha(value); save.reset() }} aria-label="Storefront Jaccard weight" min={0} max={1} step={0.05} />
    </div>}
    <Button type="submit" disabled={save.isPending}><Save size={15} />Save storefront strategy</Button>
    {save.isSuccess && <p role="status">Storefront strategy saved.</p>}
    {save.error && <p className="inline-error" role="alert">{save.error.message}</p>}
  </form>
}

export function StorefrontStrategy() {
  const config = useApi<RecommendationSettings>('/admin/recommendation-settings')
  return <Panel title="Published storefront strategy" description="Set the default algorithm used for customer recommendations.">
    <DataState query={config} label="Loading settings">{(data) => <StrategyForm settings={data} />}</DataState>
  </Panel>
}
