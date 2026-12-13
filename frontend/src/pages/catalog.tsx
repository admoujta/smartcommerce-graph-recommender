import { usePresentation } from "@/store/presentation"
import { ProductImage } from "@/store/images"
import { t } from '@/lib/i18n'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { FilterX, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Facts, Field, PageHeader, Pagination, Panel, Rating, StockBadge } from '@/components/shared'
import { GraphLink } from '@/components/entity'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, date, number, propertyValue, titleCase } from '@/lib/format'
import type { Brand, Category, Page, Product, ProductDetails, Review } from '@/lib/types'

export function ProductCatalog() {
  const [filters, setFilters] = useSearchParams()
  const q = filters.get('q') ?? ''
  const debounced = useDebouncedValue(q.trim())
  const category = filters.get('category_id') ?? ''
  const brand = filters.get('brand_id') ?? ''
  const stock = filters.get('stock') ?? ''
  const sort = filters.get('sort') ?? 'name:asc'
  const min = filters.get('min_price') ?? ''
  const max = filters.get('max_price') ?? ''
  const [sortKey, direction] = sort.split(':')
  const page = Number(filters.get('page') ?? 1)
  const invalidPrice = min !== '' && max !== '' && Number(min) > Number(max)
  const minDebounced = useDebouncedValue(min)
  const maxDebounced = useDebouncedValue(max)
  const catalog = useApi<Page<Product>>(queryPath('/products', {
    q: debounced, category_id: category, brand_id: brand, stock, page,
    sort: sortKey, direction, min_price: minDebounced, max_price: maxDebounced,
  }), { enabled: !invalidPrice })
  const presentation = usePresentation()
  const categories = useApi<Category[]>('/categories')
  const brands = useApi<Brand[]>('/brands')

  const change = (key: string, value: string) => {
    const next = new URLSearchParams(filters)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setFilters(next, { replace: key !== 'page' })
  }

  return <>
    <PageHeader title={t("Product Catalog")} description={t("Browse inventory, compare prices, and find products by name or ID.")} />
    <Panel>
      <div className="filter-bar">
        <Field label={t("Search products")}><div className="input-icon"><Search size={16} /><Input type="search" placeholder={t("Name or product ID")} maxLength={100} value={q} onChange={(e) => change('q', e.target.value)} /></div></Field>
        <Field label={t("Category")}><select value={category} onChange={(e) => change('category_id', e.target.value)}>
          <option value="">{categories.isError ? t("Categories unavailable") : t("All categories")}</option>
          {categories.data?.map((item) => <option key={item.category_id} value={item.category_id}>{t(item.name)}</option>)}
        </select></Field>
        <Field label={t("Brand")}><select value={brand} onChange={(e) => change('brand_id', e.target.value)}>
          <option value="">{brands.isError ? t("Brands unavailable") : t("All brands")}</option>
          {brands.data?.map((item) => <option key={item.brand_id} value={item.brand_id}>{item.brand_id}</option>)}
        </select></Field>
        <Field label={t("Stock")}><select value={stock} onChange={(e) => change('stock', e.target.value)}>
          <option value="">{t("All stock levels")}</option><option value="in_stock">{t("In stock")}</option><option value="out_of_stock">{t("Out of stock")}</option>
        </select></Field>
        <Field label={t("Sort by")}><select value={sort} onChange={(e) => change('sort', e.target.value)}>
          <option value="name:asc">{t("Name A–Z")}</option><option value="name:desc">{t("Name Z–A")}</option><option value="price:asc">{t("Price low to high")}</option>
          <option value="price:desc">{t("Price high to low")}</option><option value="stock:asc">{t("Lowest stock")}</option><option value="stock:desc">{t("Highest stock")}</option>
        </select></Field>
      </div>
      <div className="filter-bar price-filters">
        <Field label={t("Min price (MAD)")}><Input type="number" min={0} step="any" placeholder="0" value={min} onChange={(e) => change('min_price', e.target.value)} /></Field>
        <Field label={t("Max price (MAD)")}><Input type="number" min={0} step="any" placeholder={t("Any price")} value={max} onChange={(e) => change('max_price', e.target.value)} /></Field>
        <Button variant="outline" disabled={!filters.size} onClick={() => setFilters({})}><FilterX size={15} />{t("Clear filters")}</Button>
      </div>
      {invalidPrice ? <p className="inline-error" role="alert">{t("Minimum price must be less than or equal to maximum price.")}</p>
        : <DataState query={catalog} label={t("Loading products")}>{(data) => <>
          {data.items.length ? <div className="table-wrap"><table className="data-table">
            <thead><tr><th scope="col">{t("Product")}</th><th scope="col">{t("Category")}</th><th scope="col">{t("Brand")}</th><th scope="col" className="numeric">{t("Price")}</th><th scope="col">{t("Inventory")}</th></tr></thead>
            <tbody>{data.items.map((item) => <tr key={item.product_id}>
              <td><div className="product-cell"><ProductImage className="table-photo" image={presentation.data?.[item.product_id]?.image} alt={presentation.data?.[item.product_id]?.name ?? item.name} /><div><Link className="row-primary" to={`/admin/products/${item.product_id}`}>{presentation.data?.[item.product_id]?.name ?? item.name}</Link><small>{item.product_id}</small></div></div></td>
              <td>{t(categories.data?.find((entry) => entry.category_id === item.category_id)?.name ?? item.category_id)}</td>
              <td>{presentation.data?.[item.product_id]?.brand ?? item.brand_id}</td>
              <td className="numeric">{currency(item.price)}</td><td><StockBadge stock={item.stock} /></td>
            </tr>)}</tbody>
          </table></div> : <Empty title={t("No matching products")} description={t("Change the filters to find more products.")} />}
          <Pagination page={data} onPage={(next) => change('page', String(next))} />
        </>}</DataState>}
    </Panel>
  </>
}

export function ProductPage() {
  const { productId = '' } = useParams()
  const presentation = usePresentation()
  const product = useApi<ProductDetails>(`/products/${encodeURIComponent(productId)}`)
  const [filters, setFilters] = useSearchParams()
  const page = Number(filters.get('page') ?? 1)
  const reviews = useApi<Page<Review>>(queryPath('/reviews', { product_id: productId, page, page_size: 6 }), { enabled: Boolean(product.data) })

  return <>
    <PageHeader title={presentation.data?.[productId]?.name ?? product.data?.name ?? t("Product details")} description={productId}>
      {product.data && <GraphLink type="product" id={productId} />}
    </PageHeader>
    <DataState query={product} label={t("Loading product")}>{(data) => <>
      <div className="detail-grid">
        <Panel title={t("Product information")}>
          <div className="product-detail">
            <ProductImage className="table-photo" image={presentation.data?.[productId]?.image} alt={presentation.data?.[productId]?.name ?? data.name} />
            <div><strong>{currency(data.price)}</strong><StockBadge stock={data.stock} /></div>
          </div>
          <Facts values={[
            [t("Category"), t(data.category?.name ?? data.category_id)], [t("Brand"), presentation.data?.[productId]?.brand ?? data.brand_id],
            [t("Brand country"), data.brand?.country ?? '—'],
            [t("Rating"), data.average_rating === null ? t("No reviews") : <span className="rating-summary"><Rating value={data.average_rating} /> ({number(data.reviews_count)})</span>],
          ]} />
        </Panel>
        <Panel title={t("Specifications")}>
          {Object.keys(data.attributes).length
            ? <Facts values={Object.entries(data.attributes).map(([key, value]) => [titleCase(key), propertyValue(value)])} />
            : <Empty title={t("No specifications recorded")} />}
        </Panel>
      </div>
      <Panel title={t("Customer reviews")} description={t("Feedback from customers with a completed purchase")}>
        <DataState query={reviews} label={t("Loading reviews")}>{(result) => <>
          {result.items.length ? <ul className="review-list">{result.items.map((review) => <li key={review.review_id}>
            <header><Link className="row-primary" to={`/admin/customers/${review.customer_id}`}>{review.customer_id}</Link><Rating value={review.rating} /><time>{date(review.created_at)}</time></header>
            <p>{review.comment ? t(review.comment) : t("No written comment.")}</p>
          </li>)}</ul> : <Empty title={result.total ? t("No reviews on this page") : t("No reviews for this product")} />}
          {result.total > 0 && <Pagination page={result} onPage={(next) => setFilters(next === 1 ? {} : { page: String(next) })} />}
        </>}</DataState>
      </Panel>
    </>}</DataState>
  </>
}
