import { Link, useParams, useSearchParams } from 'react-router-dom'
import { FilterX, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Facts, Field, PageHeader, Pagination, Panel, Rating, StockBadge } from '@/components/shared'
import { GraphLink, ProductMark } from '@/components/entity'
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
    <PageHeader title="Product Catalog" description="Browse inventory, compare prices, and find products by name or ID." />
    <Panel>
      <div className="filter-bar">
        <Field label="Search products"><div className="input-icon"><Search size={16} /><Input type="search" placeholder="Name or product ID" maxLength={100} value={q} onChange={(e) => change('q', e.target.value)} /></div></Field>
        <Field label="Category"><select value={category} onChange={(e) => change('category_id', e.target.value)}>
          <option value="">{categories.isError ? 'Categories unavailable' : 'All categories'}</option>
          {categories.data?.map((item) => <option key={item.category_id} value={item.category_id}>{item.name}</option>)}
        </select></Field>
        <Field label="Brand"><select value={brand} onChange={(e) => change('brand_id', e.target.value)}>
          <option value="">{brands.isError ? 'Brands unavailable' : 'All brands'}</option>
          {brands.data?.map((item) => <option key={item.brand_id} value={item.brand_id}>{item.name}</option>)}
        </select></Field>
        <Field label="Stock"><select value={stock} onChange={(e) => change('stock', e.target.value)}>
          <option value="">All stock levels</option><option value="in_stock">In stock</option><option value="out_of_stock">Out of stock</option>
        </select></Field>
        <Field label="Sort by"><select value={sort} onChange={(e) => change('sort', e.target.value)}>
          <option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option><option value="price:asc">Price low to high</option>
          <option value="price:desc">Price high to low</option><option value="stock:asc">Lowest stock</option><option value="stock:desc">Highest stock</option>
        </select></Field>
      </div>
      <div className="filter-bar price-filters">
        <Field label="Min price (MAD)"><Input type="number" min={0} step="any" placeholder="0" value={min} onChange={(e) => change('min_price', e.target.value)} /></Field>
        <Field label="Max price (MAD)"><Input type="number" min={0} step="any" placeholder="Any price" value={max} onChange={(e) => change('max_price', e.target.value)} /></Field>
        <Button variant="outline" disabled={!filters.size} onClick={() => setFilters({})}><FilterX size={15} />Clear filters</Button>
      </div>
      {invalidPrice ? <p className="inline-error" role="alert">Minimum price must be less than or equal to maximum price.</p>
        : <DataState query={catalog} label="Loading products">{(data) => <>
          {data.items.length ? <div className="table-wrap"><table className="data-table">
            <thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Brand</th><th scope="col" className="numeric">Price</th><th scope="col">Inventory</th></tr></thead>
            <tbody>{data.items.map((item) => <tr key={item.product_id}>
              <td><div className="product-cell"><ProductMark category={item.category_id} /><div><Link className="row-primary" to={`/admin/products/${item.product_id}`}>{item.name}</Link><small>{item.product_id}</small></div></div></td>
              <td>{categories.data?.find((entry) => entry.category_id === item.category_id)?.name ?? item.category_id}</td>
              <td>{brands.data?.find((entry) => entry.brand_id === item.brand_id)?.name ?? item.brand_id}</td>
              <td className="numeric">{currency(item.price)}</td><td><StockBadge stock={item.stock} /></td>
            </tr>)}</tbody>
          </table></div> : <Empty title="No matching products" description="Change the filters to find more products." />}
          <Pagination page={data} onPage={(next) => change('page', String(next))} />
        </>}</DataState>}
    </Panel>
  </>
}

export function ProductPage() {
  const { productId = '' } = useParams()
  const product = useApi<ProductDetails>(`/products/${encodeURIComponent(productId)}`)
  const [filters, setFilters] = useSearchParams()
  const page = Number(filters.get('page') ?? 1)
  const reviews = useApi<Page<Review>>(queryPath('/reviews', { product_id: productId, page, page_size: 6 }), { enabled: Boolean(product.data) })

  return <>
    <PageHeader title={product.data?.name ?? 'Product details'} description={productId}>
      {product.data && <GraphLink type="product" id={productId} />}
    </PageHeader>
    <DataState query={product} label="Loading product">{(data) => <>
      <div className="detail-grid">
        <Panel title="Product information">
          <div className="product-detail">
            <ProductMark category={data.category_id} large />
            <div><strong>{currency(data.price)}</strong><StockBadge stock={data.stock} /></div>
          </div>
          <Facts values={[
            ['Category', data.category?.name ?? data.category_id], ['Brand', data.brand?.name ?? data.brand_id],
            ['Brand country', data.brand?.country ?? '—'],
            ['Rating', data.average_rating === null ? 'No reviews' : <span className="rating-summary"><Rating value={data.average_rating} /> ({number(data.reviews_count)})</span>],
          ]} />
        </Panel>
        <Panel title="Specifications">
          {Object.keys(data.attributes).length
            ? <Facts values={Object.entries(data.attributes).map(([key, value]) => [titleCase(key), propertyValue(value)])} />
            : <Empty title="No specifications recorded" />}
        </Panel>
      </div>
      <Panel title="Customer reviews" description="Feedback from customers with a completed purchase">
        <DataState query={reviews} label="Loading reviews">{(result) => <>
          {result.items.length ? <ul className="review-list">{result.items.map((review) => <li key={review.review_id}>
            <header><Link className="row-primary" to={`/admin/customers/${review.customer_id}`}>{review.customer_id}</Link><Rating value={review.rating} /><time>{date(review.created_at)}</time></header>
            <p>{review.comment ?? 'No written comment.'}</p>
          </li>)}</ul> : <Empty title={result.total ? 'No reviews on this page' : 'No reviews for this product'} />}
          {result.total > 0 && <Pagination page={result} onPage={(next) => setFilters(next === 1 ? {} : { page: String(next) })} />}
        </>}</DataState>
      </Panel>
    </>}</DataState>
  </>
}
