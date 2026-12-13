import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Check, Search, ShoppingBag, SlidersHorizontal,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Facts, Field, Pagination, Rating, StockBadge } from '@/components/shared'
import { ProductMark } from '@/components/entity'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, date, number, propertyValue, titleCase } from '@/lib/format'
import type { Brand, Category, Page } from '@/lib/types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api'
import { useCart } from './cart-state'
import { useSession } from './use-session'
import type { ShopProduct, ShopProductDetails, ShopRecommendations, ShopReview } from './types'

const featuredCategories = ['CAT001', 'CAT002', 'CAT004', 'CAT008', 'CAT010', 'CAT015']

function AddToCart({ item, quantity = 1 }: { item: ShopProduct; quantity?: number }) {
  const cart = useCart()
  const [added, setAdded] = useState(false)
  const inCart = cart.lines.find((line) => line.product_id === item.product_id)?.quantity ?? 0
  const full = !inCart && cart.lines.length >= 20
  const atLimit = inCart + quantity > Math.min(99, item.stock)
  return <div className="store-add">
    <Button type="button" disabled={full || atLimit || item.stock === 0} onClick={() => {
      cart.add(item.product_id, quantity)
      setAdded(true)
    }}>
      {added ? <Check size={16} /> : <ShoppingBag size={16} />}
      {item.stock === 0 ? 'Out of stock' : full ? 'Cart full' : atLimit ? 'Quantity in cart' : 'Add to cart'}
    </Button>
    {added && inCart > 0 && <Link className="text-link" to="/cart" aria-live="polite">View cart <ArrowUpRight size={13} /></Link>}
  </div>
}

function ProductCards({ items, categories }: { items: ShopProduct[]; categories?: Category[] }) {
  if (!items.length) return <Empty title="No products found" description="Try another category or change the filters." />
  return <div className="store-product-grid">{items.map((item) => {
    const category = categories?.find((value) => value.category_id === item.category_id)?.name
    return <article className="store-product-card" key={item.product_id}>
      <Link to={`/products/${item.product_id}`} tabIndex={-1} aria-hidden="true" className={`store-product-art tone-${item.category_id}`}>
        <ProductMark category={item.category_id} large />
      </Link>
      <div className="store-product-copy">
        <span className="muted">{category ?? item.product_id}</span>
        <Link to={`/products/${item.product_id}`} className="store-product-name">{item.name}</Link>
        <strong>{currency(item.price)}</strong>
        <AddToCart item={item} />
      </div>
    </article>
  })}</div>
}

export function Home() {
  const categories = useApi<Category[]>('/shop/categories')
  const featured = useApi<ShopRecommendations>('/shop/featured')
  return <>
    <section className="store-hero">
      <div className="store-hero-copy">
        <span className="store-hero-kicker">Technology and home</span>
        <h1>Good finds <span>for every day.</span></h1>
        <p>Discover tech, home essentials, and products picked around what you like.</p>
        <div className="store-hero-actions">
          <Link to="/products" className="primary-link">Shop the catalog <ArrowRight size={18} /></Link>
          <Link to="/for-you" className="text-link">Find your picks <ArrowUpRight size={16} /></Link>
        </div>
      </div>
      <img src="/store/hero.jpg" alt="Green headphones, a smartwatch and a compact speaker displayed on sculptural stands" width={1440} height={960} fetchPriority="high" />
    </section>
    <section className="store-section">
      <div className="store-section-heading"><div><h2>Shop by category</h2><p>Explore the catalog by department.</p></div><Link className="text-link" to="/products">All categories <ArrowUpRight size={15} /></Link></div>
      <DataState query={categories} label="Loading categories">{(data) => <div className="store-category-grid">
        {featuredCategories.flatMap((id) => data.filter((category) => category.category_id === id)).map((category) =>
          <Link key={category.category_id} to={queryPath('/products', { category_id: category.category_id })}>
            <ProductMark category={category.category_id} /><strong>{category.name}</strong><ArrowDownRight size={15} />
          </Link>)}
      </div>}</DataState>
    </section>
    <section className="store-section">
      <div className="store-section-heading"><div><h2>Popular in the store</h2><p>Products frequently bought across the purchase graph.</p></div><Link className="text-link" to="/products">Browse all products <ArrowUpRight size={15} /></Link></div>
      <DataState query={featured} label="Loading featured products">{(data) => <ProductCards items={data.items} categories={categories.data} />}</DataState>
    </section>
  </>
}

export function StoreCatalog() {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const debounced = useDebouncedValue(search.trim())
  const category = params.get('category_id') ?? ''
  const brand = params.get('brand_id') ?? ''
  const selectedSort = params.get('sort') ?? 'name:asc'
  const [sort, direction] = selectedSort.split(':')
  const stock = params.get('stock') ?? ''
  const minPrice = params.get('min_price') ?? ''
  const maxPrice = params.get('max_price') ?? ''
  const badRange = !!minPrice && !!maxPrice && Number(minPrice) > Number(maxPrice)
  const query = useApi<Page<ShopProduct>>(queryPath('/shop/products', {
    q: debounced, category_id: category, brand_id: brand,
    stock, sort, direction, min_price: minPrice, max_price: maxPrice, page: params.get('page') ?? 1, page_size: 12,
  }), { enabled: !badRange })
  const categories = useApi<Category[]>('/shop/categories')
  const brands = useApi<Brand[]>('/shop/brands')
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key !== 'page' })
  }
  const categoryName = categories.data?.find((item) => item.category_id === category)?.name
  return <>
    <header className="store-page-head"><Link to="/" className="text-link"><ArrowLeft size={15} /> Store home</Link><h1>{categoryName ?? 'Shop the catalog'}</h1>
      <p>Find products by name, category, brand, price, and availability.</p></header>
    <div className="store-catalog-layout">
      <aside className="store-filter">
        <h2><SlidersHorizontal size={17} /> Filters</h2>
        <Field label="Search products"><div className="input-icon"><Search size={16} /><Input value={search} type="search" maxLength={100} placeholder="Name or product ID" onChange={(event) => change('q', event.target.value)} /></div></Field>
        <Field label="Category"><select value={category} onChange={(event) => change('category_id', event.target.value)}>
          <option value="">All categories</option>{categories.data?.map((value) => <option key={value.category_id} value={value.category_id}>{value.name}</option>)}
        </select></Field>
        <Field label="Brand"><select value={brand} onChange={(event) => change('brand_id', event.target.value)}>
          <option value="">All brands</option>{brands.data?.map((value) => <option key={value.brand_id} value={value.brand_id}>{value.name}</option>)}
        </select></Field>
        <div className="store-prices">
          <Field label="Min price (MAD)"><Input type="number" min={0} step="0.01" value={minPrice} onChange={(event) => change('min_price', event.target.value)} /></Field>
          <Field label="Max price (MAD)"><Input type="number" min={0} step="0.01" value={maxPrice} onChange={(event) => change('max_price', event.target.value)} /></Field>
        </div>
        <label className="store-check"><input type="checkbox" checked={stock === 'in_stock'} onChange={(event) => change('stock', event.target.checked ? 'in_stock' : '')} /> In stock only</label>
        <Button variant="outline" onClick={() => setParams({})} disabled={!params.size}>Clear filters</Button>
      </aside>
      <section className="store-catalog-results">
        <div className="store-catalog-sort"><span>{query.data ? `${number(query.data.total)} products` : 'Products'}</span>
          <Field label="Sort by"><select value={selectedSort} onChange={(event) => change('sort', event.target.value)}>
            <option value="name:asc">Name A–Z</option><option value="price:asc">Price low to high</option><option value="price:desc">Price high to low</option>
          </select></Field>
        </div>
        {badRange ? <p role="alert" className="store-error">Minimum price must be less than or equal to maximum price.</p>
          : <DataState query={query} label="Loading products">{(data) => <>
            <ProductCards items={data.items} categories={categories.data} />
            <Pagination page={data} onPage={(next) => change('page', String(next))} />
          </>}</DataState>}
      </section>
    </div>
  </>
}

function ReviewEditor({ productId }: { productId: string }) {
  const cache = useQueryClient()
  const [review, setReview] = useState('')
  const [rating, setRating] = useState(5)
  const save = useMutation({
    mutationFn: () => apiRequest<ShopReview>(`/shop/products/${productId}/review`, {
      method: 'PUT', body: JSON.stringify({ rating, comment: review }),
    }),
    onSuccess: () => { setReview(''); void cache.invalidateQueries({ queryKey: [`/shop/products/${productId}`] }) },
  })
  return <details className="store-review-editor"><summary>Write or update your review</summary>
    <form onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <Field label="Rating"><select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
        {[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} / 5</option>)}
      </select></Field>
      <Field label="Review"><textarea required minLength={3} maxLength={800} value={review} onChange={(event) => setReview(event.target.value)} /></Field>
      <p className="muted">A completed purchase is required to review this product.</p>
      {save.error && <p role="alert" className="store-error">{save.error.message}</p>}
      {save.isSuccess && <p role="status">Your review was saved.</p>}
      <Button type="submit" disabled={save.isPending}>Save review</Button>
    </form>
  </details>
}

function ProductContent({ data }: { data: ShopProductDetails }) {
  const [quantity, setQuantity] = useState(1)
  const session = useSession()
  const similar = useApi<ShopRecommendations>(`/shop/products/${data.product_id}/similar`)
  return <>
    <div className="store-single-product">
      <div className={`store-product-art store-detail-art tone-${data.category_id}`}><ProductMark category={data.category_id} large /></div>
      <div className="store-product-info">
        <Link className="text-link" to={queryPath('/products', { category_id: data.category_id })}>{data.category?.name ?? 'Products'}</Link>
        <h1>{data.name}</h1>
        <p className="muted">{data.brand?.name ?? data.brand_id} · {data.product_id}</p>
        {data.average_rating !== null && <a href="#customer-reviews"><Rating value={data.average_rating} /> <span className="muted">({data.reviews_count} reviews)</span></a>}
        <strong className="store-detail-price">{currency(data.price)}</strong>
        <StockBadge stock={data.stock} />
        {data.description && <p>{data.description}</p>}
        <div className="store-buy">
          <Field label="Quantity"><Input type="number" min={1} max={Math.min(data.stock || 1, 99)} value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(data.stock || 1, 99, Number(event.target.value))))} /></Field>
          <AddToCart item={data} quantity={quantity} />
        </div>
        {Object.keys(data.attributes).length > 0 && <Facts values={Object.entries(data.attributes).map(([key, value]) => [titleCase(key), propertyValue(value)])} />}
      </div>
    </div>
    <section className="store-section" id="customer-reviews">
      <div className="store-section-heading"><div><h2>Customer reviews</h2><p>{data.reviews_count ? `${data.reviews_count} verified reviews` : 'No reviews yet'}</p></div></div>
      {session.data?.role === 'customer' && <ReviewEditor productId={data.product_id} />}
      {!session.data && <Link to="/sign-in" state={{ returnTo: `/products/${data.product_id}` }} className="text-link">Sign in to write a review</Link>}
      {data.reviews.length > 0 && <ul className="store-review-list">{data.reviews.map((review) => <li key={review.review_id}>
        <header><strong>{review.author}</strong><Rating value={review.rating} /><span className="muted">{date(review.created_at)}</span></header>
        <p>{review.comment ?? 'No comment.'}</p>
      </li>)}</ul>}
    </section>
    <section className="store-section">
      <DataState query={similar} label="Finding similar products">{(result) => <>
        <div className="store-section-heading"><div><h2>Similar products</h2><p>{result.strategy === 'co_purchase' ? 'Related through shared buyers in Neo4j.' : 'More in this category.'}</p></div></div>
        <ProductCards items={result.items} />
      </>}</DataState>
    </section>
  </>
}

export function StoreProductPage() {
  const { productId = '' } = useParams()
  const query = useApi<ShopProductDetails>(`/shop/products/${encodeURIComponent(productId)}`)
  return <>
    <div className="store-back"><Link to="/products" className="text-link"><ArrowLeft size={15} /> Back to products</Link></div>
    <DataState query={query} label="Loading the product">{(data) => <ProductContent key={data.product_id} data={data} />}</DataState>
  </>
}

export function ForYou() {
  const session = useSession()
  const customer = session.data?.role === 'customer'
  const picks = useApi<ShopRecommendations>(customer ? '/shop/recommendations' : '/shop/featured')
  const categories = useApi<Category[]>('/shop/categories')
  return <>
    <header className="store-page-head"><h1>For you</h1><p>Discover products from the SmartCommerce purchase graph.</p></header>
    {!customer && <div className="notice"><span>Sign in with a customer account to use your purchase history.</span><Link className="text-link" to="/sign-in" state={{ returnTo: '/for-you' }}>Sign in <ArrowRight size={15} /></Link></div>}
    <DataState query={picks} label="Finding products">{(result) => <>
      <div className="store-section-heading"><div><h2>{result.strategy === 'personalized' ? 'Picked for you' : 'Popular in the store'}</h2>
        <p>{result.strategy === 'personalized' ? `Selected with ${titleCase(result.algorithm ?? '')} using your completed purchases.` : 'Popular in-stock products based on the purchase graph.'}</p></div></div>
      <ProductCards items={result.items} categories={categories.data} />
    </>}</DataState>
  </>
}
