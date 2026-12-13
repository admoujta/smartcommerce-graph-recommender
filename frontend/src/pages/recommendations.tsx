import { t } from '@/lib/i18n'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, GitFork, Info, Network, Search, Sparkles, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { DataState, Empty, ErrorState, Field, PageHeader, Panel } from '@/components/shared'
import { ProductImage } from '@/store/images'
import { usePresentation } from '@/store/presentation'
import { algorithms, parseAlgorithm } from '@/lib/algorithms'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, decimal, percent } from '@/lib/format'
import type { Algorithm, Customer, Page, RankedProduct, Recommendations } from '@/lib/types'
import { StorefrontStrategy } from './administration'

const algorithmIcons = { jaccard: Users, cosine: GitFork, hybrid: Sparkles }

function Evidence({ product, alpha }: { product: RankedProduct; alpha: number | null }) {
  const presentation = usePresentation()
  const { user_based: neighbors, item_based: sources } = product.explanation
  const userActive = alpha !== 0
  const itemActive = alpha !== 1
  return <div className="evidence">
    {neighbors.length > 0 && userActive && <section>
      <h3>{t("Similar customers")}</h3>
      <ul>{neighbors.map((neighbor) => <li key={neighbor.customer_id}>
        <Link to={`/admin/customers/${neighbor.customer_id}`} className="row-primary">{neighbor.customer_id}</Link> {t("shares")} {neighbor.common_products.length} {t("purchased")} {neighbor.common_products.length === 1 ? t("product") : t("products")} {t("(similarity")} {neighbor.similarity.toFixed(4)}).
        <small>{neighbor.common_products.join(', ')}</small>
      </li>)}</ul>
    </section>}
    {sources.length > 0 && itemActive && <section>
      <h3>{t("Products bought together")}</h3>
      <ul>{sources.map((source) => <li key={source.source_product_id}>
        <Link to={`/admin/products/${source.source_product_id}`} className="row-primary">{presentation.data?.[source.source_product_id]?.name ?? source.source_product_name}</Link> · {t('{{count}} common buyers. Similarity: {{score}}.', { count: source.common_customers, score: decimal(source.similarity, 4) })}
      </li>)}</ul>
    </section>}
  </div>
}

export default function RecommendationEngine() {
  const presentation = usePresentation()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const customerId = params.get('customer') ?? 'C0001'
  const algorithm = parseAlgorithm(params.get('algorithm'))
  const parsedAlpha = Number(params.get('alpha') ?? 0.5)
  const alpha = Number.isFinite(parsedAlpha) ? Math.max(0, Math.min(1, parsedAlpha)) : 0.5
  const debouncedAlpha = useDebouncedValue(alpha, 180)
  const debouncedSearch = useDebouncedValue(search.trim())
  const customers = useApi<Page<Customer>>(queryPath('/customers', { q: debouncedSearch, page_size: 35 }))
  const selected = useApi<Customer>(`/customers/${encodeURIComponent(customerId)}`)
  const query = useApi<Recommendations>(queryPath(`/recommendations/${encodeURIComponent(customerId)}`, {
    algorithm, alpha: algorithm === 'hybrid' ? debouncedAlpha : null,
  }))
  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
  }

  const options = customers.data?.items ?? []
  return <>
    <PageHeader title={t("Recommendation Engine")} description={t("Compare recommendation strategies and trace the purchase evidence behind each result.")}>
      <Link to="/admin/algorithms" className="outline-link">{t("Algorithm comparison")}<ArrowUpRight size={15} /></Link>
    </PageHeader>
    <StorefrontStrategy />
    <Panel title={t("Academic recommendation preview")}>
      <div className="recommendation-settings">
        <div className="recommendation-inputs">
          <Field label={t("Find a customer")}><div className="input-icon"><Search size={16} /><Input type="search" placeholder={t("Name, ID, or city")} maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} /></div></Field>
          <Field label={t("Customer")}><select value={customerId} onChange={(event) => update('customer', event.target.value)}>
            {!options.some((customer) => customer.customer_id === customerId) && <option value={customerId}>{selected.data ? `${selected.data.name} · ${customerId}` : customerId}</option>}
            {options.map((customer) => <option key={customer.customer_id} value={customer.customer_id}>{customer.name} · {customer.customer_id}</option>)}
          </select></Field>
        </div>
        {customers.isError && <ErrorState error={customers.error} retry={() => void customers.refetch()} />}
        {customers.data && options.length === 0 && <p className="muted">{t("No customers match this search.")}</p>}
        <fieldset className="algorithm-picker">
          <legend>{t("Strategy")}</legend>
          <div>{(Object.keys(algorithms) as Algorithm[]).map((id) => {
            const Icon = algorithmIcons[id]
            return <label key={id} className={id === algorithm ? 'selected' : ''}>
              <input type="radio" name="algorithm" value={id} checked={id === algorithm} onChange={() => update('algorithm', id)} />
              <Icon size={17} />{t(algorithms[id].name)}
              {id === 'jaccard' && <span className="picker-note">{t("Default")}</span>}
            </label>
          })}</div>
        </fieldset>
        {algorithm === 'hybrid' && <div className="alpha-control">
          <div><strong id="alpha-label">{t("Jaccard weight (α)")}</strong><output>{percent(alpha, 0)}</output></div>
          <Slider aria-label={t("Jaccard weight")} min={0} max={1} step={0.05} value={[alpha]} onValueChange={([value]) => update('alpha', String(value))} />
          <div className="slider-labels"><span>{t("Cosine only")}</span><span>{t("Jaccard only")}</span></div>
        </div>}
      </div>
    </Panel>
    <div className="notice"><Info size={17} /><span>{t("Scores rank products within the selected strategy and have no purchase-probability interpretation.")}</span></div>
    <Panel title={t("Recommended products")} description={selected.data ? t("In-stock products for {{v1}}", { v1: selected.data.name }) : undefined}>
      <DataState query={query} label={t("Ranking products")}>{(result) => result.items.length ? <ol className="recommendation-list">
        {result.items.map((product, index) => <li key={product.product_id}>
          <div className="recommendation-row">
            <span className="rank" aria-label={t("Rank {{v1}}", { v1: index + 1 })}>{index + 1}</span>
            <ProductImage className="table-photo" image={presentation.data?.[product.product_id]?.image} alt={presentation.data?.[product.product_id]?.name ?? product.name} />
            <div className="recommendation-name"><Link className="row-primary" to={`/admin/products/${product.product_id}`}>{presentation.data?.[product.product_id]?.name ?? product.name}</Link>
              <small>{product.product_id} · {currency(product.price)}</small></div>
            <Badge variant="secondary">{t(algorithms[product.algorithm].name)}</Badge>
            <div className="score"><strong>{decimal(product.score, 4)}</strong><small>{t("Ranking score")}</small></div>
            <Link className="outline-link path-link" to={queryPath('/admin/graph', { customer: customerId, product: product.product_id, algorithm: result.algorithm, alpha: result.alpha })}>
              <Network size={15} />{t("View paths")}</Link>
          </div>
          <details className="explanation">
            <summary>{t("Why this product?")}</summary>
            {result.algorithm === 'hybrid' && <p>{t("Normalized component scores · Jaccard")} {decimal(product.user_score ?? 0, 4)} {t("· Cosine")} {decimal(product.item_score ?? 0, 4)}</p>}
            <Evidence product={product} alpha={result.alpha} />
          </details>
        </li>)}
      </ol> : <Empty title={t("No recommendations for this customer")} description={t("This strategy found no in-stock, unseen products supported by the customer’s purchase history.")} />}</DataState>
    </Panel>
  </>
}
