import {
  ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, CircleDollarSign, GitFork, Package,
  PackageX, ShoppingBag, Users, Wallet, Waypoints,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { DataState, Empty, PageHeader, Panel, Rating } from '@/components/shared'
import { ProductMark } from '@/components/entity'
import { useApi } from '@/lib/api'
import { compact, currency, monthName, number, titleCase } from '@/lib/format'
import type { Analytics, GraphStats } from '@/lib/types'
import { DemoSummary } from './administration'

function Metric({ label, value, note, icon: Icon, featured = false }: {
  label: string; value: string; note: string; icon: LucideIcon; featured?: boolean
}) {
  return <div className={`metric panel${featured ? ' featured' : ''}`}>
    <div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17} strokeWidth={1.85} /></span></div>
    <div className="metric-value">{value.endsWith(" MAD") ? <>{value.slice(0, -4)}<small>MAD</small></> : value}</div>
    <div className="metric-note">{note}</div>
  </div>
}

const tooltipStyle = {
  backgroundColor: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 10,
  color: 'var(--foreground)', fontSize: 12,
}

function RevenueChart({ months }: { months: Analytics['monthly_revenue'] }) {
  if (!months.length) return <Empty title="No completed orders" />
  return <div className="revenue-chart" role="img" aria-label="Monthly simulated revenue in Moroccan dirhams">
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 650, height: 247 }}>
      <AreaChart data={months} margin={{ top: 12, right: 18, bottom: 4, left: 0 }}>
        <defs>
          <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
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
          formatter={(value) => [currency(Number(value)), 'Revenue']} labelFormatter={(value) => `${monthName(String(value))} ${String(value).slice(0, 4)}`} />
        <Area type="monotone" dataKey="revenue" fill="url(#revenue-fill)" stroke="var(--chart-green)" strokeWidth={2.5}
          activeDot={{ r: 5, stroke: 'var(--card)', strokeWidth: 2 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
}

function OrderChart({ statuses, total }: { statuses: Analytics['order_statuses']; total: number }) {
  const rows = (['completed', 'pending', 'cancelled'] as const).map((status) => ({
    name: titleCase(status), value: statuses[status], color: `var(--chart-${status})`,
  }))
  if (!total) return <Empty title="No orders yet" />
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
      <div className="donut-center"><strong>{number(total)}</strong><span>Total orders</span></div>
    </div>
    <div className="order-legend">{rows.map((row) => <div key={row.name}>
      <i className="legend-dot" style={{ background: row.color }} /><span>{row.name}</span><strong>{number(row.value)}</strong>
    </div>)}</div>
  </div>
}

function DashboardContent({ data }: { data: Analytics }) {
  const first = data.monthly_revenue[0]?.month
  const last = data.monthly_revenue.at(-1)?.month
  const duration = first && last ? `${monthName(first)} ${first.slice(0, 4)} – ${monthName(last)} ${last.slice(0, 4)}` : null
  const graph = useApi<GraphStats>('/graph/stats')
  return <>
    <header className="page-heading dashboard-heading">
      <div><h1>Overview</h1><p>Monitor storefront activity and analytics from the academic dataset.</p></div>
      {duration && <div className="period-label"><CalendarDays size={15} />{duration}</div>}
    </header>
    <DemoSummary />
    <div className="academic-section"><h2>Academic dataset</h2></div>
    <div className="metric-grid">
      <Metric label="Simulated revenue" value={currency(data.simulated_revenue)} note="From completed orders" icon={CircleDollarSign} featured />
      <Metric label="Total orders" value={number(data.total_orders)} note="Across all order statuses" icon={ShoppingBag} />
      <Metric label="Customers" value={number(data.total_customers)} note="Profiles in the dataset" icon={Users} />
      <Metric label="Products" value={number(data.total_products)} note="Items in the catalog" icon={Package} />
      <Metric label="Completed orders" value={number(data.completed_orders)} note={data.total_orders ? `${(100 * data.completed_orders / data.total_orders).toFixed(1)}% of total orders` : 'No orders yet'} icon={CheckCircle2} />
      <Metric label="Average order value" value={currency(data.average_order_value)} note="Per completed order" icon={Wallet} />
    </div>
    <div className="dashboard-grid">
      <Panel title="Revenue over time" description="Monthly revenue from completed orders" action={<span className="chart-unit"><span className="status-dot" />MAD</span>}>
        <RevenueChart months={data.monthly_revenue} />
        {data.monthly_revenue.length > 0 && <details className="chart-data">
          <summary>Monthly values</summary>
          <dl>{data.monthly_revenue.map((row) => <div key={row.month}><dt>{monthName(row.month)} {row.month.slice(0, 4)}</dt><dd>{currency(row.revenue)}</dd></div>)}</dl>
        </details>}
      </Panel>
      <Panel title="Order status" description="Distribution of all orders" action={<Link to="/admin/orders" className="icon-link" aria-label="View orders"><ArrowUpRight size={17} /></Link>}>
        <OrderChart statuses={data.order_statuses} total={data.total_orders} />
      </Panel>
      <Panel title="Best-selling products" description="Ranked by units sold in completed orders" action={<Link to="/admin/products" className="text-link">View catalog <ArrowRight size={14} /></Link>}>
        <div className="table-wrap"><table className="data-table dashboard-table"><thead><tr><th scope="col">Product</th><th scope="col" className="numeric">Units sold</th><th scope="col" className="numeric">Revenue</th></tr></thead>
          <tbody>{data.best_sellers.map((product) => <tr key={product.product_id}>
            <td><Link to={`/admin/products/${product.product_id}`} className="row-primary">{product.name}</Link><small>{product.product_id}</small></td>
            <td className="numeric">{number(product.quantity_sold)}</td><td className="numeric">{currency(product.revenue)}</td>
          </tr>)}</tbody>
        </table></div>
        {!data.best_sellers.length && <Empty title="No sales to rank" />}
      </Panel>
      <div className="stack">
        <Panel title="Recommendation graph" description="Live Neo4j relationships" action={<Link to="/admin/graph" className="icon-link" aria-label="Open graph explorer"><ArrowUpRight size={17} /></Link>}>
          <DataState query={graph} label="Loading graph statistics">{(stats) => <div className="graph-summary">
            <div><Waypoints size={19} /><strong>{number(stats.nodes)}</strong><span>Nodes</span></div>
            <div><GitFork size={19} /><strong>{number(stats.relationships)}</strong><span>Relationships</span></div>
          </div>}</DataState>
        </Panel>
        <Panel title="Out of stock" description={`${number(data.out_of_stock_count)} products unavailable`} action={<Link to="/admin/products?stock=out_of_stock" className="icon-link" aria-label="View out-of-stock products"><PackageX size={17} /></Link>}>
          <ul className="compact-list">{data.out_of_stock.map((item) => <li key={item.product_id}>
            <ProductMark category={item.category_id} /><Link to={`/admin/products/${item.product_id}`} className="row-primary">{item.name}</Link>
          </li>)}</ul>
          {!data.out_of_stock.length && <Empty title="All products are in stock" />}
        </Panel>
      </div>
      <Panel title="Highest-rated products" description="Products with at least five reviews" action={<Link to="/admin/reviews" className="text-link">View reviews <ArrowRight size={14} /></Link>}>
        <div className="table-wrap"><table className="data-table dashboard-table"><thead><tr><th scope="col">Product</th><th scope="col">Rating</th><th scope="col" className="numeric">Reviews</th></tr></thead>
          <tbody>{data.product_ratings.map((item) => <tr key={item.product_id}>
            <td><Link to={`/admin/products/${item.product_id}`} className="row-primary">{item.name}</Link></td>
            <td><Rating value={item.average_rating} /></td><td className="numeric">{item.reviews_count}</td>
          </tr>)}</tbody>
        </table></div>
        {!data.product_ratings.length && <Empty title="No products meet the review threshold" />}
      </Panel>
    </div>
  </>
}

export default function Overview() {
  const query = useApi<Analytics>('/analytics/overview')
  if (!query.data) return <>
    <PageHeader title="Overview" description="Monitor storefront activity and analytics from the academic dataset." />
    <Panel><DataState query={query}>{() => null}</DataState></Panel>
  </>
  return <DashboardContent data={query.data} />
}
