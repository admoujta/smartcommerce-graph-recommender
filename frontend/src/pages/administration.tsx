import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, PackagePlus, RefreshCw, Save, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { DataState, Empty, Facts, Field, OrderBadge, PageHeader, Pagination, Panel, Rating, StockBadge } from '@/components/shared'
import { BrandLogo, ProductImage } from '@/store/images'
import { LanguageSelector } from '@/components/language'
import { localized, t } from '@/lib/i18n'
import { useSession } from '@/store/use-session'
import { usePresentation } from '@/store/presentation'
import { algorithms } from '@/lib/algorithms'
import { apiRequest, queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, date, number, percent, titleCase } from '@/lib/format'
import type { Algorithm, Category, Graph, Page } from '@/lib/types'
import type { Account, DemoOrder, DemoStats, DisplayBrand, ManagedReview, RecommendationSettings, ShopProduct } from '@/store/types'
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
  return { search, q, page, change, url: queryPath(path, { q, page }) }
}

function ResultSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <div className="filter-bar compact-filters"><Field label={label}><div className="input-icon"><Search size={16} />
    <Input type="search" value={value} onChange={(event) => onChange(event.target.value)} maxLength={100} />
  </div></Field></div>
}

export function DemoSummary({ start, end, renderCharts }: { start?: string; end?: string; renderCharts?: (data: DemoStats) => ReactNode }) {
  const summary = useApi<DemoStats>(queryPath('/admin/summary', { start, end }), { poll: 15_000 })
  return <Panel title={t("Storefront activity")} description={t("Demonstration transactions")} className="live-summary"
    action={<Link className="text-link" to="/admin/store/orders">{t("Manage live orders")} <ArrowRight size={15} /></Link>}>
    <DataState query={summary} label={t("Loading storefront activity")}>{(data) => <><div className="experiment-summary demo-summary-grid">
      <div><strong>{number(data.total_orders)}</strong><span>{t("Live orders")}</span></div>
      <div><strong>{number(data.completed_orders)}</strong><span>{t("Completed orders")}</span></div>
      <div><strong>{currency(data.revenue_minor / 100)}</strong><span>{t("Simulated revenue")}</span></div>
      <div><strong>{number(data.registered_customers)}</strong><span>{t("Shopper accounts")}</span></div>
      <div><strong>{number(data.pending_graph_sync)}</strong><span>{t("Graph updates pending")}</span></div>
    </div>
      {renderCharts?.(data)}
      <div className="recent-orders">
        <h3>{t('Recent orders')}</h3>
        {data.recent_orders.length ? <div className="table-wrap"><table className="data-table"><thead><tr>
          <th scope="col">{t('Order')}</th><th scope="col">{t('Recipient')}</th><th scope="col">{t('Status')}</th><th scope="col">{t('Date')}</th><th scope="col" className="numeric">{t('Total')}</th>
        </tr></thead><tbody>{data.recent_orders.map((order) => <tr key={order.order_id}>
          <td><Link className="row-primary" to={`/admin/store/orders/${order.order_id}`}>{order.order_id}</Link></td>
          <td>{order.recipient}</td><td><OrderBadge status={order.status} /></td><td>{date(order.created_at)}</td><td className="numeric">{currency(order.total_minor / 100)}</td>
        </tr>)}</tbody></table></div> : <Empty title={t('No recent storefront orders')} />}
      </div>
    </>}</DataState>
  </Panel>
}

export function StoreCatalogAdmin() {
  const { search, q, page, change } = useSearchList('/admin/products')
  const [params, setParams] = useSearchParams()
  const brands = useApi<DisplayBrand[]>('/admin/brands')
  const [sort, direction] = (params.get('sort') ?? 'name:asc').split(':')
  const query = useApi<Page<ShopProduct>>(queryPath('/admin/products', {
    q, page,
    brand: params.get('brand'), stock: params.get('stock'), sort, direction,
  }))
  const filter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }
  return <>
    <PageHeader title={t("Manage products")} description={t("Create products, update storefront listings, and set available inventory.")}>
      <Link className="primary-link" to="/admin/store/products/new"><PackagePlus size={17} />{t("Add product")}</Link>
    </PageHeader>
    <Panel>
      <ResultSearch value={search} onChange={(next) => change('q', next)} label={t("Search storefront products")} />
      <div className="filter-bar compact-filters admin-catalog-filters">
        <Field label={t('Brand')}><select value={params.get('brand') ?? ''} onChange={(e) => filter('brand', e.target.value)}>
          <option value="">{t('All brands')}</option>{brands.data?.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}
        </select></Field>
        <Field label={t('Stock')}><select value={params.get('stock') ?? ''} onChange={(e) => filter('stock', e.target.value)}>
          <option value="">{t('All stock levels')}</option><option value="in_stock">{t('In stock')}</option><option value="out_of_stock">{t('Out of stock')}</option>
        </select></Field>
        <Field label={t('Sort by')}><select value={params.get('sort') ?? 'name:asc'} onChange={(e) => filter('sort', e.target.value)}>
          <option value="name:asc">{t('Name A–Z')}</option><option value="price:desc">{t('Price high to low')}</option><option value="price:asc">{t('Price low to high')}</option><option value="stock:asc">{t('Lowest stock')}</option>
        </select></Field>
      </div>
      <DataState query={query} label={t("Loading storefront products")}>{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t("Product")}</th><th scope="col">{t('Brand')}</th><th scope="col">{t("Visibility")}</th><th scope="col">{t("Inventory")}</th><th scope="col" className="numeric">{t("Price")}</th><th scope="col">{t("Actions")}</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.product_id}>
            <td><div className="product-cell"><ProductImage className="table-photo" image={item.image} alt={localized(item.image_alt, item.name)} /><div><Link className="row-primary" to={`/admin/store/products/${item.product_id}`}>{item.name}</Link><small>{item.product_id} · {localized(item.variant, '')}</small></div></div></td>
            <td><div className="table-brand">{item.brand_name && <><BrandLogo name={item.brand_name} logo={brands.data?.find((brand) => brand.slug === item.brand_slug)?.logo} />{item.brand_name}</>}</div></td>
            <td><Badge variant={item.active ? 'secondary' : 'outline'}>{item.active ? t("Active") : t("Archived")}</Badge></td>
            <td><StockBadge stock={item.stock} /></td><td className="numeric">{currency(item.price)}</td>
            <td><Link className="text-link" to={`/admin/store/products/${item.product_id}`}>{t("Edit")}</Link></td>
          </tr>)}</tbody>
        </table></div> : <Empty title={t("No storefront products found")} />}
        <Pagination page={data} onPage={(next) => change('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

function ProductForm({ initial }: { initial?: ShopProduct }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState(initial?.category_id ?? '')
  const [brand, setBrand] = useState(initial?.brand_slug ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [descriptionFr, setDescriptionFr] = useState(initial?.description_fr ?? '')
  const [price, setPrice] = useState(initial ? String(initial.price_minor / 100) : '')
  const [stock, setStock] = useState(initial ? String(initial.stock) : '')
  const [active, setActive] = useState(initial?.active ?? true)
  const cache = useQueryClient()
  const navigate = useNavigate()
  const categories = useApi<Category[]>('/shop/categories')
  const brands = useApi<DisplayBrand[]>('/admin/brands')
  const save = useMutation({
    mutationFn: () => apiRequest<ShopProduct>(initial ? `/admin/products/${initial.product_id}` : '/admin/products', {
      method: initial ? 'PUT' : 'POST',
      body: JSON.stringify({
        name, category_id: category, brand_id: initial?.brand_id ?? 'BR001', brand_slug: brand, description, description_fr: descriptionFr,
        price_minor: Math.round(Number(price) * 100), stock: Number(stock), active,
      }),
    }),
    onSuccess: async () => {
      await cache.invalidateQueries({ predicate: (query) => ['/admin/products', '/shop/'].some((prefix) => String(query.queryKey[0]).startsWith(prefix)) })
      navigate('/admin/store/products')
    },
  })
  return <Panel title={t("Storefront listing")} description={t("Storefront changes are scoped to demonstration inventory.")}>
    <form className="admin-form" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      {initial && <ProductImage className="editor-photo" image={initial.image} alt={localized(initial.image_alt, initial.name)} />}
      <Field label={t("Product name")}><Input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <div className="admin-form-grid">
        <Field label={t("Category")}><select required value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">{t("Select category")}</option>{categories.data?.map((item) => <option key={item.category_id} value={item.category_id}>{t(item.name)}</option>)}
        </select></Field>
        <Field label={t("Brand")}><select required value={brand} onChange={(event) => setBrand(event.target.value)}>
          <option value="">{t("Select brand")}</option>{brands.data?.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select></Field>
        <Field label={t("Price (MAD)")}><Input type="number" min={0} max={1_000_000} step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} /></Field>
        <Field label={t("Available stock")}><Input type="number" min={0} max={1_000_000} step="1" required value={stock} onChange={(event) => setStock(event.target.value)} /></Field>
      </div>
      <Field label={t('English description')}><textarea maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      <Field label={t('French description')}><textarea maxLength={1000} value={descriptionFr} onChange={(event) => setDescriptionFr(event.target.value)} /></Field>
      <label className="store-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> {t("Visible on the storefront")}</label>
      {save.error && <p className="inline-error" role="alert">{save.error.message}</p>}
      <Button type="submit" disabled={save.isPending}><Save size={15} />{t("Save product")}</Button>
    </form>
  </Panel>
}

export function ManageProductPage() {
  const { productId } = useParams()
  const query = useApi<ShopProduct>(`/admin/products/${encodeURIComponent(productId ?? '')}`, { enabled: Boolean(productId) })
  return <>
    <PageHeader title={productId ? query.data?.name ?? t("Edit product") : t("Add product")} description={productId}>
      <Link className="outline-link" to="/admin/store/products">{t("Back to products")}</Link>
    </PageHeader>
    {productId ? <DataState query={query} label={t("Loading product")}>{(data) => <ProductForm key={data.product_id} initial={data} />}</DataState> : <ProductForm />}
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
      <Input aria-label={t("Name for {{v1}}", { v1: account.email })} required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
      <label className="store-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> {t("Active")}</label>
      <Button variant="outline" size="sm" disabled={save.isPending || (name === account.name && active === account.active)} type="submit">{t("Save")}</Button>
      {save.error && <span className="inline-error" role="alert">{save.error.message}</span>}
    </form></td>
  </tr>
}

export function ManageCustomers() {
  const { search, change, url } = useSearchList('/admin/customers')
  const query = useApi<Page<Account>>(url)
  return <>
    <PageHeader title={t("Manage shoppers")} description={t("Edit registered shopper profiles and control storefront access.")} />
    <Panel>
      <ResultSearch label={t("Search shopper accounts")} value={search} onChange={(next) => change('q', next)} />
      <DataState query={query} label={t("Loading shopper accounts")}>{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t("Shopper")}</th><th scope="col">{t("Email")}</th><th scope="col">{t("Academic profile")}</th><th scope="col">{t("Account settings")}</th></tr></thead>
          <tbody>{data.items.map((account) => <CustomerRow key={account.account_id} account={account} />)}</tbody>
        </table></div> : <Empty title={t("No matching shopper accounts")} />}
        <Pagination page={data} onPage={(next) => change('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}

export function ManageOrders() {
  const { search, q, page, change } = useSearchList('/admin/orders')
  const [filters, setFilters] = useSearchParams()
  const query = useApi<Page<DemoOrder>>(queryPath('/admin/orders', {
    q, page, sort: filters.get('sort'), state: filters.get('state'),
  }), { poll: 10000 })
  function filter(key: string, value: string) {
    const next = new URLSearchParams(filters)
    next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setFilters(next)
  }
  return <>
    <PageHeader title={t("Manage live orders")} description={t("Track demo orders, control fulfillment, and inspect graph synchronization.")} />
    <Panel>
      <ResultSearch label={t("Search live orders")} value={search} onChange={(next) => change('q', next)} />
      <div className="filter-bar compact-filters admin-catalog-filters">
        <Field label={t('Status')}><select value={filters.get('state') ?? ''} onChange={(event) => filter('state', event.target.value)}>
          <option value="">{t('All statuses')}</option><option value="completed">{t('Completed')}</option><option value="cancelled">{t('Cancelled')}</option>
        </select></Field>
        <Field label={t('Sort by')}><select value={filters.get('sort') ?? 'recent'} onChange={(event) => filter('sort', event.target.value)}>
          <option value="recent">{t('Most recent')}</option><option value="oldest">{t('Oldest first')}</option><option value="total">{t('Highest total')}</option>
        </select></Field>
      </div>
      <DataState query={query} label={t("Loading live orders")}>{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t("Order")}</th><th scope="col">{t("Recipient")}</th><th scope="col">{t("Status")}</th><th scope="col">{t("Graph")}</th><th scope="col" className="numeric">{t("Total")}</th></tr></thead>
          <tbody>{data.items.map((order) => <tr key={order.order_id}>
            <td><Link className="row-primary" to={`/admin/store/orders/${order.order_id}`}>{order.order_id}</Link><small>{date(order.created_at)}</small></td>
            <td>{order.recipient}</td><td><OrderBadge status={order.status} /><small>{titleCase(order.fulfillment)}</small></td>
            <td>{order.graph_synced ? t("Synchronized") : t("Pending")}</td><td className="numeric">{currency(order.total_minor / 100)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title={t("No live orders found")} description={t("Orders placed at the storefront appear here.")} />}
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
    {node && <div className="admin-form"><Field label={t("Selected node")}><select value={node.id} onChange={(event) => select(event.target.value)}>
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
    <PageHeader title={orderId || t("Live order")}><Link to="/admin/store/orders" className="outline-link">{t("Back to live orders")}</Link></PageHeader>
    <DataState query={order} label={t("Loading live order")}>{(data) => <>
      <div className="detail-grid">
        <Panel title={t("Order summary")} action={<OrderBadge status={data.status} />}>
          <Facts values={[
            [t("Recipient"), data.recipient], [t("Delivery address"), `${data.address}, ${data.city}`], [t("Fulfillment"), titleCase(data.fulfillment)],
            [t("Placed"), date(data.created_at)], [t("Payment"), t("Simulated")], [t("Total"), currency(data.total_minor / 100)],
          ]} />
        </Panel>
        <Panel title={t("Order management")} description={data.graph_synced ? t("Purchase graph synchronized") : t("Purchase graph update pending")}>
          <div className="admin-form order-actions">
            {data.status === 'completed' && data.fulfillment === 'unfulfilled' && <>
              <Button disabled={update.isPending} onClick={() => update.mutate('ship')}>{t("Mark as shipped")}</Button>
              <Button variant="outline" disabled={update.isPending} onClick={() => update.mutate('cancel')}>{t("Cancel order")}</Button>
            </>}
            {data.status === 'completed' && data.fulfillment === 'shipped' && <Button disabled={update.isPending} onClick={() => update.mutate('deliver')}>{t("Mark as delivered")}</Button>}
            <Button variant="outline" disabled={update.isPending || data.graph_synced} onClick={() => update.mutate('sync')}><RefreshCw size={14} />{t("Retry graph sync")}</Button>
            {update.error && <p className="inline-error" role="alert">{update.error.message}</p>}
          </div>
        </Panel>
      </div>
      <Panel title={t("Order items")}>
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t("Item")}</th><th scope="col">{t("Quantity")}</th><th scope="col" className="numeric">{t("Subtotal")}</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.product_id}>
            <td><Link className="row-primary" to={`/admin/store/products/${item.product_id}`}>{item.name}</Link></td>
            <td>{item.quantity}</td><td className="numeric">{currency(item.quantity * item.unit_price_minor / 100)}</td>
          </tr>)}</tbody>
        </table></div>
      </Panel>
      <Panel title={t("Demo purchase graph")} description={t("Neo4j projection for this order")}>
        {data.graph_synced ? <DataState query={graph} label={t("Loading order graph")}>{(result) => result.nodes.length
          ? <DemoGraph data={result} /> : <Empty title={t("This order is not in the graph yet")} />}</DataState>
          : <Empty title={t("Graph update pending")} description={t("The system retries synchronization automatically.")} />}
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
    <Field label={t("Storefront algorithm")}><select value={algorithm} onChange={(event) => { setAlgorithm(event.target.value as Algorithm); save.reset() }}>
      {Object.entries(algorithms).map(([key, details]) => <option key={key} value={key}>{t(details.name)}</option>)}
    </select></Field>
    {algorithm === 'hybrid' && <div className="alpha-control"><div><strong>{t("Jaccard weight")}</strong><output>{percent(alpha, 0)}</output></div>
      <Slider value={[alpha]} onValueChange={([value]) => { setAlpha(value); save.reset() }} aria-label={t("Storefront Jaccard weight")} min={0} max={1} step={0.05} />
    </div>}
    <Button type="submit" disabled={save.isPending}><Save size={15} />{t("Save storefront strategy")}</Button>
    {save.isSuccess && <p role="status">{t("Storefront strategy saved.")}</p>}
    {save.error && <p className="inline-error" role="alert">{save.error.message}</p>}
  </form>
}

export function StorefrontStrategy() {
  const config = useApi<RecommendationSettings>('/admin/recommendation-settings')
  return <Panel title={t("Published storefront strategy")} description={t("Set the default algorithm used for customer recommendations.")}>
    <DataState query={config} label={t("Loading settings")}>{(data) => <StrategyForm settings={data} />}</DataState>
  </Panel>
}


export function TaxonomyPage() {
  const categories = useApi<Category[]>('/shop/categories')
  const brands = useApi<DisplayBrand[]>('/admin/brands')
  const [search, setSearch] = useState('')
  return <>
    <PageHeader title={t('Categories & Brands')} description={t('Browse storefront departments and commercial brand profiles.')} />
    <Panel title={t('Categories')}><DataState query={categories}>{(items) =>
      <ul className="taxonomy-categories">{items.map((item) => <li key={item.category_id}>
        <Link className="text-link" to={`/products?category_id=${item.category_id}`}>{t(item.name)} <ArrowUpRight size={14} /></Link>
      </li>)}</ul>
    }</DataState></Panel>
    <Panel title={t('Brands')}>
      <ResultSearch value={search} onChange={setSearch} label={t('Search brands')} />
      <DataState query={brands}>{(items) => <div className="table-wrap"><table className="data-table">
        <thead><tr><th scope="col">{t('Brand')}</th><th scope="col">{t('Description')}</th><th scope="col" className="numeric">{t('Products')}</th><th scope="col">{t('Actions')}</th></tr></thead>
        <tbody>{items.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase())).map((item) => <tr key={item.slug}>
          <td><div className="table-brand"><BrandLogo name={item.name} logo={item.logo} /><strong>{item.name}</strong></div></td>
          <td>{localized(item.description, '')}</td><td className="numeric">{number(item.product_count)}</td>
          <td><div className="table-brand"><Link className="text-link" to={`/admin/taxonomy/${item.slug}`}>{t('Edit brand')}</Link><Link to={queryPath('/admin/store/products', { brand: item.slug })} className="text-link">{t('View products')}</Link></div></td>
        </tr>)}</tbody>
      </table></div>}</DataState>
    </Panel>
  </>
}

export function GeneralSettings() {
  const account = useSession().data
  return <>
    <PageHeader title={t('General Settings')} description={t('View your administrator profile and choose your interface language.')} />
    <div className="detail-grid">
      <Panel title={t('Administrator profile')}><Facts values={[[t('Name'), account?.name], [t('Email'), account?.email], [t('Role'), t('Administrator')]]} /></Panel>
      <Panel title={t('Language')}><div className="admin-form"><LanguageSelector /></div></Panel>
    </div>
    <StorefrontStrategy />
  </>
}


function BrandForm({ brand }: { brand: DisplayBrand }) {
  const [en, setEnglish] = useState(brand.description.en ?? '')
  const [fr, setFrench] = useState(brand.description.fr ?? '')
  const cache = useQueryClient()
  const update = useMutation({
    mutationFn: () => apiRequest<DisplayBrand>(`/admin/brands/${brand.slug}`, {
      method: 'PATCH', body: JSON.stringify({ en, fr }),
    }),
    onSuccess: (value) => {
      cache.setQueryData([`/admin/brands/${brand.slug}`], value)
      void cache.invalidateQueries({ predicate: (query) => ['/shop/brands', '/admin/brands'].some((prefix) => String(query.queryKey[0]).startsWith(prefix)) })
    },
  })
  return <Panel title={brand.name}>
    <form className="admin-form" onSubmit={(event) => { event.preventDefault(); update.mutate() }}>
      <BrandLogo name={brand.name} logo={brand.logo} />
      <Field label={t('English description')}><textarea required minLength={2} maxLength={1000} value={en} onChange={(event) => setEnglish(event.target.value)} /></Field>
      <Field label={t('French description')}><textarea required minLength={2} maxLength={1000} value={fr} onChange={(event) => setFrench(event.target.value)} /></Field>
      <Button type="submit" disabled={update.isPending}><Save size={16} /> {t('Save')}</Button>
      {update.isSuccess && <p role="status">{t('Brand profile saved.')}</p>}
      {update.error && <p role="alert">{update.error.message}</p>}
    </form>
  </Panel>
}

export function AdminBrandPage() {
  const { brandSlug = '' } = useParams()
  const brand = useApi<DisplayBrand>(`/admin/brands/${encodeURIComponent(brandSlug)}`)
  return <>
    <PageHeader title={t('Edit brand')}><Link className="outline-link" to="/admin/taxonomy">{t('Categories & Brands')}</Link></PageHeader>
    <DataState query={brand} label={t('Loading brands')}>{(data) => <BrandForm key={data.slug} brand={data} />}</DataState>
  </>
}


export function StoreReviewsAdmin() {
  const { search, change, url } = useSearchList('/admin/reviews')
  const presentation = usePresentation()
  const query = useApi<Page<ManagedReview>>(url)
  return <>
    <PageHeader title={t('Reviews')} description={t('Verified reviews submitted through the storefront.')}>
      <Link className="outline-link" to="/admin/reviews/academic">{t('Academic reviews')} <ArrowUpRight size={15} /></Link>
    </PageHeader>
    <Panel>
      <ResultSearch value={search} onChange={(value) => change('q', value)} label={t('Search reviews')} />
      <DataState query={query} label={t('Loading reviews')}>{(data) => <>
        {data.items.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t('Product')}</th><th scope="col">{t('Customer')}</th><th scope="col">{t('Rating')}</th><th scope="col">{t('Comment')}</th><th scope="col">{t('Date')}</th></tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.review_id}>
            <td><Link className="row-primary" to={`/admin/store/products/${item.product_id}`}>{presentation.data?.[item.product_id]?.name ?? item.product_id}</Link></td>
            <td>{item.author}</td><td><Rating value={item.rating} /></td><td>{item.comment}</td><td>{date(item.created_at)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title={t('No matching reviews')} />}
        <Pagination page={data} onPage={(next) => change('page', String(next))} />
      </>}</DataState>
    </Panel>
  </>
}
