import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Check, Maximize, Search, ShoppingBag, SlidersHorizontal,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DataState, Empty, Facts, Field, Pagination, Rating, StockBadge } from '@/components/shared'
import { ProductMark } from '@/components/entity'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, date, number, propertyValue, titleCase } from '@/lib/format'
import type { Category, Page } from '@/lib/types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api'
import { useCart } from './cart-state'
import { useSession } from './use-session'
import type { CollectionSet, DisplayBrand, ShopProduct, ShopProductDetails, ShopRecommendations, ShopReview } from './types'
import { BrandLogo, ProductImage } from './images'
import { getLanguage, localized, t } from '@/lib/i18n'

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
      {item.stock === 0 ? t("Out of stock") : full ? t("Cart full") : atLimit ? t("Quantity in cart") : t("Add to cart")}
    </Button>
    {added && inCart > 0 && <Link className="text-link" to="/cart" aria-live="polite">{t("View cart")} <ArrowUpRight size={13} /></Link>}
  </div>
}

function ProductCards({ items }: { items: ShopProduct[] }) {
  if (!items.length) return <Empty title={t('No products found')} description={t('Try another category or change the filters.')} />
  return <div className="store-product-grid">{items.map((item) => <article className="store-product-card" key={item.product_id}>
    <Link to={`/products/${item.product_id}`} tabIndex={-1} aria-hidden="true" className="card-image">
      <ProductImage image={item.image} alt={localized(item.image_alt, item.name)} />
    </Link>
    <div className="store-product-copy">
      <span className="product-brand">{item.brand_name ?? t('Storefront')}</span>
      <Link to={`/products/${item.product_id}`} className="store-product-name">{item.name}</Link>
      {localized(item.variant, '') && <span className="muted">{localized(item.variant, '')}</span>}
      <div className="card-rating">{item.average_rating !== null
        ? <><Rating value={item.average_rating} /><span className="muted">({number(item.reviews_count)})</span></>
        : <span className="muted">{t('No reviews yet')}</span>}</div>
      <div className="card-price"><strong>{currency(item.price)}</strong><StockBadge stock={item.stock} /></div>
      <AddToCart item={item} />
    </div>
  </article>)}</div>
}

function BrandGrid({ brands }: { brands: DisplayBrand[] }) {
  return <div className="store-brand-grid">{brands.map((brand) => <Link key={brand.slug} to={`/brands/${brand.slug}`}>
    <BrandLogo name={brand.name} logo={brand.logo} />
    <strong>{brand.name}</strong>
    <span>{t('{{count}} products', { count: brand.product_count })}</span>
  </Link>)}</div>
}

function CollectionSection({ title, description, items, action }: {
  title: string; description?: string; items: ShopProduct[]; action?: React.ReactNode
}) {
  return <section className="store-section">
    <div className="store-section-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>
    <ProductCards items={items} />
  </section>
}

export function Home() {
  const categories = useApi<Category[]>('/shop/categories')
  const collections = useApi<CollectionSet>('/shop/collections')
  const brands = useApi<DisplayBrand[]>('/shop/brands')
  const session = useSession()
  const personalized = useApi<ShopRecommendations>('/shop/recommendations', { enabled: session.data?.role === 'customer' })
  const brandOrder = ['apple', 'sony', 'samsung', 'lenovo', 'nike', 'ikea']
  return <>
    <section className="store-hero">
      <div className="store-hero-copy">
        <span className="store-hero-kicker">{t('Technology and lifestyle')}</span>
        <h1>{t('Well chosen.')} <span>{t('Every day.')}</span></h1>
        <p>{t('Explore technology, home and everyday essentials. Find your next favourite through recommendations shaped by your purchases.')}</p>
        <div className="store-hero-actions">
          <Link to="/products" className="primary-link">{t('Shop the catalog')} <ArrowRight size={17} /></Link>
          <Link to="/for-you" className="text-link">{t('Find your picks')} <ArrowUpRight size={16} /></Link>
        </div>
      </div>
      <img src="/store/hero.jpg" alt={t('Green headphones, a smartwatch and a compact speaker displayed on sculptural stands')} width={1440} height={960} fetchPriority="high" />
    </section>
    <section className="store-section category-section">
      <div className="store-section-heading"><div><h2>{t('Shop by category')}</h2></div><Link className="text-link" to="/products">{t('All categories')} <ArrowUpRight size={15} /></Link></div>
      <DataState query={categories} label={t('Loading categories')}>{(data) => <div className="store-category-grid">
        {featuredCategories.flatMap((id) => data.filter((category) => category.category_id === id)).map((category) =>
          <Link key={category.category_id} to={queryPath('/products', { category_id: category.category_id })}>
            <ProductMark category={category.category_id} /><strong>{t(category.name)}</strong><ArrowDownRight size={15} />
          </Link>)}
      </div>}</DataState>
    </section>
    <DataState query={collections} label={t('Loading featured products')}>{(data) => <>
      <CollectionSection title={t('Featured products')} items={data.featured} action={<Link className="text-link" to="/products">{t('Browse all products')} <ArrowUpRight size={15} /></Link>} />
      <CollectionSection title={t('Best sellers')} description={t('Ranked by units sold in completed orders')} items={data.best_sellers} />
      <CollectionSection title={t('New arrivals')} description={t('Latest listings added to the demo catalog')} items={data.new_arrivals} />
    </>}</DataState>
    {session.data?.role === 'customer' ? <DataState query={personalized} label={t('Finding products')}>{(result) =>
      <CollectionSection title={t(result.strategy === 'personalized' ? 'Picked for you' : 'Popular in the store')} items={result.items.slice(0, 4)}
        action={<Link className="text-link" to="/for-you">{t('See all recommendations')} <ArrowUpRight size={15} /></Link>} />
    }</DataState> : <div className="recommend-strip">
      <div><h2>{t('A selection shaped around you')}</h2><p>{t('Sign in to see recommendations based on your purchases.')}</p></div>
      <Link className="outline-link" to="/for-you">{t('Find your picks')} <ArrowRight size={16} /></Link>
    </div>}
    <section className="store-section">
      <div className="store-section-heading"><div><h2>{t('Shop by brand')}</h2></div><Link className="text-link" to="/brands">{t('All brands')} <ArrowUpRight size={15} /></Link></div>
      <DataState query={brands} label={t('Loading brands')}>{(data) => <BrandGrid brands={brandOrder.flatMap((slug) => data.filter((brand) => brand.slug === slug))} />}</DataState>
    </section>
  </>
}

export function StoreBrands() {
  const [filter, setFilter] = useState('')
  const brands = useApi<DisplayBrand[]>('/shop/brands')
  return <>
    <header className="store-page-head"><h1>{t('Shop by brand')}</h1><p>{t('Explore the brands carried in the demonstration catalog.')}</p></header>
    <div className="brand-search"><Field label={t('Search brands')}><Input type="search" value={filter} maxLength={100} onChange={(event) => setFilter(event.target.value)} /></Field></div>
    <DataState query={brands} label={t('Loading brands')}>{(data) => {
      const matches = data.filter((brand) => brand.name.toLowerCase().includes(filter.trim().toLowerCase()))
      return matches.length ? <BrandGrid brands={matches} /> : <Empty title={t('No brands found')} />
    }}</DataState>
  </>
}

export function BrandPage() {
  const { brandSlug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const brand = useApi<DisplayBrand>(`/shop/brands/${encodeURIComponent(brandSlug)}`)
  const products = useApi<Page<ShopProduct>>(queryPath('/shop/products', { brand: brandSlug, page: params.get('page') ?? 1, page_size: 16 }))
  return <>
    <Link className="text-link" to="/brands"><ArrowLeft size={16} />{t('All brands')}</Link>
    <DataState query={brand} label={t('Loading brands')}>{(data) => <>
      <header className="brand-page-heading">
        <BrandLogo name={data.name} logo={data.logo} />
        <div><h1>{data.name}</h1><p>{localized(data.description, '')}</p></div>
      </header>
      <DataState query={products} label={t('Loading products')}>{(page) => <>
        <ProductCards items={page.items} />
        <Pagination page={page} onPage={(next) => setParams({ page: String(next) })} />
      </>}</DataState>
    </>}</DataState>
  </>
}

export function StoreCatalog() {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const debounced = useDebouncedValue(search.trim())
  const category = params.get('category_id') ?? ''
  const brand = params.get('brand') ?? ''
  const selectedSort = params.get('sort') ?? 'name:asc'
  const [sort, direction] = selectedSort.split(':')
  const stock = params.get('stock') ?? ''
  const minPrice = params.get('min_price') ?? ''
  const maxPrice = params.get('max_price') ?? ''
  const badRange = !!minPrice && !!maxPrice && Number(minPrice) > Number(maxPrice)
  const query = useApi<Page<ShopProduct>>(queryPath('/shop/products', {
    q: debounced, category_id: category, brand,
    stock, sort, direction, min_price: minPrice, max_price: maxPrice, page: params.get('page') ?? 1, page_size: 12,
  }), { enabled: !badRange })
  const categories = useApi<Category[]>('/shop/categories')
  const brands = useApi<DisplayBrand[]>('/shop/brands')
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key !== 'page' })
  }
  const categoryName = categories.data?.find((item) => item.category_id === category)?.name
  return <>
    <header className="store-page-head"><Link to="/" className="text-link"><ArrowLeft size={15} /> {t("Store home")}</Link><h1>{categoryName ? t(categoryName) : t('Shop the catalog')}</h1>
      <p>{t("Find products by name, category, brand, price, and availability.")}</p></header>
    <div className="store-catalog-layout">
      <aside className="store-filter">
        <h2><SlidersHorizontal size={17} /> {t("Filters")}</h2>
        <Field label={t("Search products")}><div className="input-icon"><Search size={16} /><Input value={search} type="search" maxLength={100} placeholder={t("Name or product ID")} onChange={(event) => change('q', event.target.value)} /></div></Field>
        <Field label={t("Category")}><select value={category} onChange={(event) => change('category_id', event.target.value)}>
          <option value="">{t("All categories")}</option>{categories.data?.map((value) => <option key={value.category_id} value={value.category_id}>{t(value.name)}</option>)}
        </select></Field>
        <Field label={t("Brand")}><select value={brand} onChange={(event) => change('brand', event.target.value)}>
          <option value="">{t("All brands")}</option>{brands.data?.map((value) => <option key={value.slug} value={value.slug}>{value.name}</option>)}
        </select></Field>
        <div className="store-prices">
          <Field label={t("Min price (MAD)")}><Input type="number" min={0} step="0.01" value={minPrice} onChange={(event) => change('min_price', event.target.value)} /></Field>
          <Field label={t("Max price (MAD)")}><Input type="number" min={0} step="0.01" value={maxPrice} onChange={(event) => change('max_price', event.target.value)} /></Field>
        </div>
        <label className="store-check"><input type="checkbox" checked={stock === 'in_stock'} onChange={(event) => change('stock', event.target.checked ? 'in_stock' : '')} /> {t("In stock only")}</label>
        <Button variant="outline" onClick={() => setParams({})} disabled={!params.size}>{t("Clear filters")}</Button>
      </aside>
      <section className="store-catalog-results">
        <div className="store-catalog-sort"><span>{query.data ? t("{{v1}} products", { v1: number(query.data.total) }) : t("Products")}</span>
          <Field label={t("Sort by")}><select value={selectedSort} onChange={(event) => change('sort', event.target.value)}>
            <option value="name:asc">{t("Name A–Z")}</option><option value="price:asc">{t("Price low to high")}</option><option value="price:desc">{t("Price high to low")}</option>
          </select></Field>
        </div>
        {badRange ? <p role="alert" className="store-error">{t("Minimum price must be less than or equal to maximum price.")}</p>
          : <DataState query={query} label={t("Loading products")}>{(data) => <>
            <ProductCards items={data.items} />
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
  return <details className="store-review-editor"><summary>{t("Write or update your review")}</summary>
    <form onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <Field label={t("Rating")}><select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
        {[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} / 5</option>)}
      </select></Field>
      <Field label={t("Review")}><textarea required minLength={3} maxLength={800} value={review} onChange={(event) => setReview(event.target.value)} /></Field>
      <p className="muted">{t("A completed purchase is required to review this product.")}</p>
      {save.error && <p role="alert" className="store-error">{save.error.message}</p>}
      {save.isSuccess && <p role="status">{t("Your review was saved.")}</p>}
      <Button type="submit" disabled={save.isPending}>{t("Save review")}</Button>
    </form>
  </details>
}

function ProductGallery({ product }: { product: ShopProductDetails }) {
  const alternative = localized(product.image_alt, product.name)
  return <div className="gallery">
    <Dialog>
      <DialogTrigger className="gallery-trigger" aria-label={t('Enlarge product image')}>
        <ProductImage image={product.image} alt={alternative} eager />
        <span className="gallery-zoom"><Maximize size={17} /></span>
      </DialogTrigger>
      <DialogContent className="gallery-dialog">
        <DialogTitle>{product.name}</DialogTitle>
        <DialogDescription>{t('Representative demonstration image')}</DialogDescription>
        <ProductImage image={product.image} alt={alternative} eager />
      </DialogContent>
    </Dialog>
    <p className="gallery-note">{t('Representative demonstration image')}</p>
  </div>
}

function ProductContent({ data }: { data: ShopProductDetails }) {
  const [quantity, setQuantity] = useState(1)
  const session = useSession()
  const similar = useApi<ShopRecommendations>(`/shop/products/${data.product_id}/similar`)
  return <>
    <div className="store-single-product">
      <ProductGallery product={data} />
      <div className="store-product-info">
        <Link className="text-link" to={queryPath('/products', { category_id: data.category_id })}>{t(data.category?.name ?? 'Products')}</Link>
        <h1>{data.name}</h1>
        <p className="brand-reference">{data.brand ? <Link to={`/brands/${data.brand.slug}`}>{data.brand.name}</Link> : data.brand_name} <span>· {data.product_id}</span></p>
        {localized(data.variant, '') && <p className="muted">{localized(data.variant, '')}</p>}
        {data.average_rating !== null && <a href="#customer-reviews"><Rating value={data.average_rating} /> <span className="muted">({data.reviews_count} {t("reviews)")}</span></a>}
        <strong className="store-detail-price">{currency(data.price)}</strong>
        <StockBadge stock={data.stock} />
        {data.description && <p>{(getLanguage() === 'fr' ? data.description_fr : data.description) || data.description}</p>}
        <div className="store-buy">
          <Field label={t("Quantity")}><Input type="number" min={1} max={Math.min(data.stock || 1, 99)} value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(data.stock || 1, 99, Number(event.target.value))))} /></Field>
          <AddToCart item={data} quantity={quantity} />
        </div>
        <div className="product-specifications"><h2>{t('Technical specifications')}</h2>
          <Facts values={Object.entries(localized(data.specifications, data.attributes))
            .map(([key, value]) => [titleCase(key), propertyValue(value)])} />
        </div>
      </div>
    </div>
    <section className="store-section" id="customer-reviews">
      <div className="store-section-heading"><div><h2>{t("Customer reviews")}</h2><p>{data.reviews_count ? t("{{v1}} verified reviews", { v1: data.reviews_count }) : t("No reviews yet")}</p></div></div>
      {session.data?.role === 'customer' && <ReviewEditor productId={data.product_id} />}
      {!session.data && <Link to="/sign-in" state={{ returnTo: `/products/${data.product_id}` }} className="text-link">{t("Sign in to write a review")}</Link>}
      {data.reviews.length > 0 && <ul className="store-review-list">{data.reviews.map((review) => <li key={review.review_id}>
        <header><strong>{review.demo ? review.author : t(review.author)}</strong><Rating value={review.rating} /><span className="muted">{date(review.created_at)}</span></header>
        <p>{review.comment ? review.demo ? review.comment : t(review.comment) : t("No comment.")}</p>
      </li>)}</ul>}
    </section>
    <section className="store-section">
      <DataState query={similar} label={t("Finding similar products")}>{(result) => <>
        <div className="store-section-heading"><div><h2>{t("Similar products")}</h2><p>{result.strategy === 'co_purchase' ? t("Related through shared buyers in Neo4j.") : t("More in this category.")}</p></div></div>
        <ProductCards items={result.items} />
      </>}</DataState>
    </section>
  </>
}

export function StoreProductPage() {
  const { productId = '' } = useParams()
  const query = useApi<ShopProductDetails>(`/shop/products/${encodeURIComponent(productId)}`)
  return <>
    <div className="store-back"><Link to="/products" className="text-link"><ArrowLeft size={15} /> {t("Back to products")}</Link></div>
    <DataState query={query} label={t("Loading the product")}>{(data) => <ProductContent key={data.product_id} data={data} />}</DataState>
  </>
}

export function ForYou() {
  const session = useSession()
  const customer = session.data?.role === 'customer'
  const picks = useApi<ShopRecommendations>(customer ? '/shop/recommendations' : '/shop/featured')
  return <>
    <header className="store-page-head"><h1>{t("For you")}</h1><p>{t("Discover products from the SmartCommerce purchase graph.")}</p></header>
    {!customer && <div className="notice"><span>{t("Sign in with a customer account to use your purchase history.")}</span><Link className="text-link" to="/sign-in" state={{ returnTo: '/for-you' }}>{t("Sign in")} <ArrowRight size={15} /></Link></div>}
    <DataState query={picks} label={t("Finding products")}>{(result) => <>
      <div className="store-section-heading"><div><h2>{result.strategy === 'personalized' ? t("Picked for you") : t("Popular in the store")}</h2>
        <p>{result.strategy === 'personalized' ? t("Selected with {{v1}} using your completed purchases.", { v1: titleCase(result.algorithm ?? '') }) : t("Popular in-stock products based on the purchase graph.")}</p></div></div>
      <ProductCards items={result.items} />
    </>}</DataState>
  </>
}
