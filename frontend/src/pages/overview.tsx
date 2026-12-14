import {
  ArrowRight, ArrowUpRight, CheckCircle2, CircleDollarSign, GitFork, Package,
  PackageX, ShoppingBag, Users, Wallet, Waypoints,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { DataState, Empty, Field, OrderBadge, PageHeader, Panel, Rating, StockBadge } from '@/components/shared'
import { ProductImage } from '@/store/images'
import { usePresentation } from '@/store/presentation'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { t } from '@/lib/i18n'
import { queryPath, useApi } from '@/lib/api'
import { compact, currency, date, monthName, number, percent, titleCase } from '@/lib/format'
import type { Analytics, GraphStats } from '@/lib/types'
import type { DemoStats } from '@/store/types'

function Metric({ label, value, note, icon: Icon, featured = false }: {
  label: string; value: string; note: string; icon: LucideIcon; featured?: boolean
}) {
  return <div className={`metric panel${featured ? ' featured' : ''}`}>
    <div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17} strokeWidth={1.85} /></span></div>
    <div className="metric-value">{value.endsWith(" MAD") ? <>{value.slice(0, -4)}<small>MAD</small></> : value}</div>
    <div className="metric-note">{t(note)}</div>
  </div>
}

const tooltipStyle = {
  backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 10,
  color: 'var(--foreground)', fontSize: 12,
}

function RevenueChart({ months }: { months: Analytics['monthly_revenue'] }) {
  const fill = useId()
  if (!months.length) return <Empty title={t("No completed orders")} />
  return <div className="revenue-chart" role="img" aria-label={t("Monthly simulated revenue in Moroccan dirhams")}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 650, height: 247 }}>
      <AreaChart data={months} margin={{ top: 12, right: 18, bottom: 4, left: 0 }}>
        <defs>
          <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-green)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--chart-green)" stopOpacity={0.025} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="4 4" />
        <XAxis dataKey="month" tickFormatter={monthName} tickLine={false} axisLine={false} tickMargin={12}
          tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} minTickGap={12} />
        <YAxis tickFormatter={compact} tickLine={false} axisLine={false} width={42} tickCount={5}
          tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} domain={[0, 'auto']} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: 'var(--foreground)' }} itemStyle={{ color: 'var(--foreground)' }}
          formatter={(value) => [currency(Number(value)), t('Revenue')]} labelFormatter={(value) => `${monthName(String(value))} ${String(value).slice(0, 4)}`} />
        <Area type="monotone" dataKey="revenue" fill={`url(#${fill})`} dot={months.length === 1} stroke="var(--chart-green)" strokeWidth={2.5}
          activeDot={{ r: 5, stroke: 'var(--card)', strokeWidth: 2 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
}

function OrderChart({ statuses, total }: { statuses: Analytics['order_statuses']; total: number }) {
  const rows = (['completed', 'pending', 'cancelled'] as const).map((status) => ({
    name: titleCase(status), value: statuses[status], color: `var(--chart-${status})`,
  }))
  if (!total) return <Empty title={t("No orders yet")} />
  return <div className="order-chart">
    <div className="donut-wrap" role="img" aria-label={rows.map((row) => `${row.value} ${row.name.toLowerCase()}`).join(', ')}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 270, height: 173 }}>
        <PieChart>
          <Pie data={rows} cx="50%" cy="50%" dataKey="value" innerRadius={54} outerRadius={72} paddingAngle={3}
            cornerRadius={5} startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
            {rows.map((row) => <Cell key={row.name} fill={row.color} />)}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: 'var(--foreground)' }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-center"><strong>{number(total)}</strong><span>{t("Total orders")}</span></div>
    </div>
    <div className="order-legend">{rows.map((row) => <div key={row.name}>
      <i className="legend-dot" style={{ background: row.color }} /><span>{row.name}</span><strong>{number(row.value)}</strong>
    </div>)}</div>
  </div>
}

function DashboardContent({ data }: { data: Analytics }) {
  const graph = useApi<GraphStats>('/graph/stats')
  const products = usePresentation()
  return <>
    <div className="academic-section"><h2>{t('Academic dataset')}</h2><p>{t('Synthetic data for reproducible Big Data experiments.')}</p></div>
    <div className="metric-grid">
      <Metric label={t("Simulated revenue")} value={currency(data.simulated_revenue)} note="From completed orders" icon={CircleDollarSign} featured />
      <Metric label={t("Total orders")} value={number(data.total_orders)} note="Across all order statuses" icon={ShoppingBag} />
      <Metric label={t("Customers")} value={number(data.total_customers)} note="Profiles in the dataset" icon={Users} />
      <Metric label={t("Products")} value={number(data.total_products)} note="Items in the catalog" icon={Package} />
      <Metric label={t("Completed orders")} value={number(data.completed_orders)} note={data.total_orders ? t('{{value}} of total orders', { value: percent(data.completed_orders / data.total_orders, 1) }) : 'No orders yet'} icon={CheckCircle2} />
      <Metric label={t("Average order value")} value={currency(data.average_order_value)} note="Per completed order" icon={Wallet} />
    </div>
    <div className="dashboard-grid">
      <Panel title={t("Revenue over time")} description={t("Monthly revenue from completed orders")} action={<span className="chart-unit"><span className="status-dot" />MAD</span>}>
        <RevenueChart months={data.monthly_revenue} />
        {data.monthly_revenue.length > 0 && <details className="chart-data">
          <summary>{t("Monthly values")}</summary>
          <dl>{data.monthly_revenue.map((row) => <div key={row.month}><dt>{monthName(row.month)} {row.month.slice(0, 4)}</dt><dd>{currency(row.revenue)}</dd></div>)}</dl>
        </details>}
      </Panel>
      <Panel title={t("Order status")} description={t("Distribution of all orders")} action={<Link to="/admin/orders" className="icon-link" aria-label={t("View orders")}><ArrowUpRight size={17} /></Link>}>
        <OrderChart statuses={data.order_statuses} total={data.total_orders} />
      </Panel>
      <Panel title={t("Best-selling products")} description={t("Ranked by units sold in completed orders")} action={<Link to="/admin/products" className="text-link">{t("View catalog")} <ArrowRight size={14} /></Link>}>
        <div className="table-wrap"><table className="data-table dashboard-table"><thead><tr><th scope="col">{t("Product")}</th><th scope="col" className="numeric">{t("Units sold")}</th><th scope="col" className="numeric">{t("Revenue")}</th></tr></thead>
          <tbody>{data.best_sellers.map((product) => <tr key={product.product_id}>
            <td><div className="product-cell"><ProductImage className="table-photo" image={products.data?.[product.product_id]?.image} alt={product.name} />
              <div><Link to={`/admin/products/${product.product_id}`} className="row-primary">{products.data?.[product.product_id]?.name ?? product.name}</Link><small>{product.product_id}</small></div></div></td>
            <td className="numeric">{number(product.quantity_sold)}</td><td className="numeric">{currency(product.revenue)}</td>
          </tr>)}</tbody>
        </table></div>
        {!data.best_sellers.length && <Empty title={t("No sales to rank")} />}
      </Panel>
      <div className="stack">
        <Panel title={t("Recommendation graph")} description={t("Live Neo4j relationships")} action={<Link to="/admin/graph" className="icon-link" aria-label={t("Open graph explorer")}><ArrowUpRight size={17} /></Link>}>
          <DataState query={graph} label={t("Loading graph statistics")}>{(stats) => <div className="graph-summary">
            <div><Waypoints size={19} /><strong>{number(stats.nodes)}</strong><span>{t("Nodes")}</span></div>
            <div><GitFork size={19} /><strong>{number(stats.relationships)}</strong><span>{t("Relationships")}</span></div>
          </div>}</DataState>
        </Panel>
        <Panel title={t("Out of stock")} description={t("{{v1}} products unavailable", { v1: number(data.out_of_stock_count) })} action={<Link to="/admin/products?stock=out_of_stock" className="icon-link" aria-label={t("View out-of-stock products")}><PackageX size={17} /></Link>}>
          <ul className="compact-list">{data.out_of_stock.map((item) => <li key={item.product_id}>
            <ProductImage className="table-photo" image={products.data?.[item.product_id]?.image} alt={item.name} />
            <Link to={`/admin/products/${item.product_id}`} className="row-primary">{products.data?.[item.product_id]?.name ?? item.name}</Link>
          </li>)}</ul>
          {!data.out_of_stock.length && <Empty title={t("All products are in stock")} />}
        </Panel>
      </div>
      <Panel title={t("Highest-rated products")} description={t("Products with at least five reviews")} action={<Link to="/admin/reviews/academic" className="text-link">{t("View reviews")} <ArrowRight size={14} /></Link>}>
        <div className="table-wrap"><table className="data-table dashboard-table"><thead><tr><th scope="col">{t("Product")}</th><th scope="col">{t("Rating")}</th><th scope="col" className="numeric">{t("Reviews")}</th></tr></thead>
          <tbody>{data.product_ratings.map((item) => <tr key={item.product_id}>
            <td><Link to={`/admin/products/${item.product_id}`} className="row-primary">{products.data?.[item.product_id]?.name ?? item.name}</Link></td>
            <td><Rating value={item.average_rating} /></td><td className="numeric">{item.reviews_count}</td>
          </tr>)}</tbody>
        </table></div>
        {!data.product_ratings.length && <Empty title={t("No products meet the review threshold")} />}
      </Panel>
    </div>
  </>
}

function CommerceDashboard({ data }: { data: DemoStats }) {
  const products = usePresentation()
  return <section className="commerce-dashboard" aria-labelledby="storefront-activity">
    <div className="dashboard-section-head">
      <div><h2 id="storefront-activity">{t('Storefront activity')}</h2><p>{t('Demonstration transactions')}</p></div>
      <Link className="text-link" to="/admin/store/orders">{t('Manage live orders')}<ArrowUpRight size={15} /></Link>
    </div>
    <div className="metric-grid executive-metrics">
      <Metric label={t('Simulated revenue')} value={currency(data.revenue_minor / 100)} note="From completed orders" icon={Wallet} featured />
      <Metric label={t('Live orders')} value={number(data.total_orders)} note={t('{{v1}} completed', { v1: number(data.completed_orders) })} icon={ShoppingBag} />
      <Metric label={t('Shopper accounts')} value={number(data.registered_customers)} note={t('{{v1}} purchased in this period', { v1: number(data.active_customers) })} icon={Users} />
      <Metric label={t('Units in inventory')} value={number(data.inventory_units)} note={t('{{v1}} active products', { v1: number(data.active_products) })} icon={Package} />
    </div>
    <div className="dashboard-grid executive-grid">
      <Panel title={t('Monthly storefront revenue')} action={<span className="chart-unit">MAD</span>}>
        <RevenueChart months={data.monthly_revenue} />
        {data.monthly_revenue.length > 0 && <details className="chart-data">
          <summary>{t('Monthly values')}</summary>
          <dl>{data.monthly_revenue.map((row) => <div key={row.month}><dt>{monthName(row.month)} {row.month.slice(0, 4)}</dt><dd>{currency(row.revenue)}</dd></div>)}</dl>
        </details>}
      </Panel>
      <Panel title={t('Order status')}>
        <OrderChart statuses={{ completed: data.completed_orders, pending: 0, cancelled: data.total_orders - data.completed_orders }} total={data.total_orders} />
      </Panel>
      <Panel title={t('Recent orders')} action={<Link className="text-link" to="/admin/store/orders">{t('View orders')}<ArrowUpRight size={14} /></Link>}>
        {data.recent_orders.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t('Order')}</th><th scope="col">{t('Recipient')}</th><th scope="col">{t('Status')}</th><th scope="col">{t('Date')}</th><th scope="col" className="numeric">{t('Total')}</th></tr></thead>
          <tbody>{data.recent_orders.map((order) => <tr key={order.order_id}>
            <td><Link className="row-primary" to={`/admin/store/orders/${order.order_id}`}>{order.order_id}</Link></td>
            <td>{order.recipient}</td><td><OrderBadge status={order.status} /></td><td>{date(order.created_at)}</td><td className="numeric">{currency(order.total_minor / 100)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title={t('No recent storefront orders')} />}
      </Panel>
      <div className="stack">
        <Panel title={t('Inventory alerts')} description={t('{{v1}} products unavailable', { v1: number(data.unavailable_products) })}
          action={<Link to="/admin/store/products?sort=stock:asc" className="icon-link" aria-label={t('View inventory')}><ArrowUpRight size={17} /></Link>}>
          {data.low_stock_products.length ? <ul className="compact-list inventory-list">{data.low_stock_products.map((item) => <li key={item.product_id}>
            <ProductImage image={item.image} alt="" className="table-photo" />
            <Link to={`/admin/store/products/${item.product_id}`} className="row-primary">{item.name}</Link>
            <StockBadge stock={item.stock} />
          </li>)}</ul> : <Empty title={t('No products at or below five units')} />}
        </Panel>
        <Panel title={t('System activity')} action={<Link to="/admin/graph" className="icon-link" aria-label={t('Open graph explorer')}><ArrowUpRight size={17} /></Link>}>
          <div className="executive-activity"><GitFork size={17} /><strong>{number(data.pending_graph_sync)}</strong><span>{t('Graph updates pending')}</span></div>
        </Panel>
      </div>
      <Panel title={t('Best-selling products')} description={t('Ranked by units sold in completed orders')}>
        {data.best_sellers.length ? <div className="table-wrap"><table className="data-table">
          <thead><tr><th scope="col">{t('Product')}</th><th scope="col" className="numeric">{t('Units sold')}</th><th scope="col" className="numeric">{t('Revenue')}</th></tr></thead>
          <tbody>{data.best_sellers.map((item) => <tr key={item.product_id}>
            <td><div className="product-cell"><ProductImage image={products.data?.[item.product_id]?.image} alt="" className="table-photo" />
              <Link to={`/admin/store/products/${item.product_id}`} className="row-primary">{item.name}</Link></div></td>
            <td className="numeric">{number(item.quantity_sold)}</td><td className="numeric">{currency(item.revenue)}</td>
          </tr>)}</tbody>
        </table></div> : <Empty title={t('No sales to rank')} />}
      </Panel>
      <Panel title={t('Customer activity')} action={<Link to="/admin/store/customers" className="icon-link" aria-label={t('Customers')}><ArrowUpRight size={17} /></Link>}>
        <div className="executive-activity"><Users size={17} /><strong>{number(data.active_customers)}</strong><span>{t('Shoppers with a completed order in this period')}</span></div>
      </Panel>
    </div>
  </section>
}

export default function Overview({ analytics = false }: { analytics?: boolean }) {
  const [params, setParams] = useSearchParams()
  const start = params.get('start') ?? ''
  const end = params.get('end') ?? ''
  const invalid = !!start && !!end && start > end
  const query = useApi<Analytics>(queryPath('/analytics/overview', { start, end }), { enabled: analytics && !invalid })
  const demo = useApi<DemoStats>(queryPath('/admin/summary', { start, end }), { enabled: !analytics && !invalid, poll: 15_000 })
  function dateFilter(key: 'start' | 'end', value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  return <>
    <PageHeader title={t(analytics ? 'Business Analytics' : 'Dashboard')} description={t(analytics ? 'Explore results from the reproducible academic dataset.' : 'Monitor your storefront, inventory and order activity.')}>
      <Link className="outline-link" to={analytics ? '/admin' : '/admin/analytics'}>{t(analytics ? 'Storefront activity' : 'Business Analytics')}<ArrowUpRight size={15} /></Link>
    </PageHeader>
    <div className="dashboard-period">
      <Field label={t('Start date')}><Input type="date" value={start} onChange={(event) => dateFilter('start', event.target.value)} /></Field>
      <Field label={t('End date')}><Input type="date" value={end} onChange={(event) => dateFilter('end', event.target.value)} /></Field>
      <Button type="button" variant="outline" disabled={!start && !end} onClick={() => setParams({})}>{t('Clear dates')}</Button>
      {analytics && <Link className="text-link" to="/admin/orders">{t('Academic orders')} <ArrowUpRight size={14} /></Link>}
    </div>
    {invalid ? <p role="alert" className="inline-error">{t('Start date must be on or before end date')}</p>
      : analytics ? <DataState query={query}>{(data) => <DashboardContent data={data} />}</DataState>
        : <DataState query={demo} label={t('Loading storefront activity')}>{(data) => <CommerceDashboard data={data} />}</DataState>}
  </>
}
