import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Check, Maximize, Search, ShoppingBag, SlidersHorizontal, Sparkles, X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DataState, Empty, Facts, Field, Pagination, Rating, StockBadge } from '@/components/shared'
import { ProductMark } from '@/components/entity'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency, date, number, propertyValue, titleCase } from '@/lib/format'
import type { Category, Page } from '@/lib/types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api'
import { useCart } from './cart-state'
import { useSession } from './use-session'
import type { CollectionSet, DisplayBrand, RecommendationReason, ShopProduct, ShopProductDetails, ShopRecommendations, ShopReview } from './types'
import { BrandLogo, ProductImage } from './images'
import { getLanguage, localized, t } from '@/lib/i18n'
import { StoreBreadcrumbs } from './layout'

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

function WhyRecommended({ reason }: { reason: RecommendationReason }) {
  const text = reason.kind === 'co_purchase'
    ? t('Shoppers who bought this product also bought the one you are viewing.')
    : reason.kind === 'purchase_history'
      ? t('Shoppers who bought this also bought {{v1}}, a product in your history.', { v1: reason.source_product_name ?? '' })
      : t('Shoppers whose purchases overlap with yours also bought this product.')
  return <details className="recommend-why">
    <summary><Sparkles size={13} />{t('Why this recommendation?')}</summary>
    <p>{text}</p>
    {reason.kind === 'co_purchase' && (reason.count ?? 0) > 1 &&
      <p>{t('{{v1}} shoppers bought both products.', { v1: number(reason.count ?? 0) })}</p>}
  </details>
}

function ProductCards({ items, reasons }: { items: ShopProduct[]; reasons?: Record<string, RecommendationReason> }) {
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
      {reasons?.[item.product_id] && <WhyRecommended reason={reasons[item.product_id]} />}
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

function CollectionSection({ title, description, items, action, reasons }: {
  title: string; description?: string; items: ShopProduct[]; action?: React.ReactNode; reasons?: Record<string, RecommendationReason>
}) {
  return <section className="store-section">
    <div className="store-section-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>
    <ProductCards items={items} reasons={reasons} />
  </section>
}

export function Home() {
  const categories = useApi<Category[]>('/shop/categories')
  const collections = useApi<CollectionSet>('/shop/collections')
  const brands = useApi<DisplayBrand[]>('/shop/brands')
  const session = useSession()
  const personalized = useApi<ShopRecommendations>('/shop/recommendations', { enabled: session.data?.role === 'customer' })
  const brandOrder = ['apple', 'sony', 'samsung', 'lenovo', 'nike', 'ikea']
  const edits = [
    { category: 'CAT004', title: 'The listening room', image: '/store/catalog/p0004.webp' },
    { category: 'CAT001', title: 'A better desk', image: '/store/catalog/p0001.webp' },
    { category: 'CAT010', title: 'At home', image: '/store/catalog/p0010.webp' },
  ]
  return <>
    <section className="flagship-hero">
      <img src="/store/flagship-hero.webp" srcSet="/store/flagship-hero-small.webp 768w, /store/flagship-hero.webp 1680w"
        sizes="(max-width: 525px) 100vw, (max-width: 1360px) 90vw, 1150px" alt={t('Forest-green headphones and a speaker on a limestone stand')} width={1680} height={1120} fetchPriority="high" />
      <div className="flagship-hero-copy">
        <span className="flagship-kicker">{t('The SmartCommerce edit')}</span>
        <h1>{t('Good design belongs in everyday life.')}</h1>
        <p>{t('Discover technology, home and everyday essentials, with recommendations shaped by what you buy.')}</p>
        <div className="flagship-hero-actions">
          <Link to="/products" className="primary-link">{t('Shop the catalog')} <ArrowRight size={17} /></Link>
          <Link to="/for-you" className="text-link">{t('Find your picks')} <ArrowUpRight size={16} /></Link>
        </div>
      </div>
    </section>
    <section className="store-section">
      <div className="store-section-heading"><div><h2>{t('Explore the collections')}</h2></div><Link className="text-link" to="/products">{t('Shop')} <ArrowUpRight size={15} /></Link></div>
      <div className="editorial-grid">{edits.map((edit) => <Link key={edit.category} to={queryPath('/products', { category_id: edit.category })}>
        <ProductImage image={edit.image} alt="" eager />
        <div><h3>{t(edit.title)}</h3><span className="editorial-arrow"><ArrowUpRight size={19} /></span></div>
      </Link>)}</div>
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
      <CollectionSection title={t(result.strategy === 'personalized' ? 'Picked for you' : 'Popular in the store')} items={result.items.slice(0, 4)} reasons={result.reasons}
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
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('name')
  const brands = useApi<DisplayBrand[]>('/shop/brands')
  const categories = useApi<Category[]>('/shop/categories')
  return <>
    <StoreBreadcrumbs current={t('Brands')} />
    <header className="store-page-head brand-directory-head"><h1>{t('Shop by brand')}</h1><p>{t('Explore the brands carried in the demonstration catalog.')}</p></header>
    <div className="brand-toolbar">
      <Field label={t('Search brands')}><Input type="search" value={filter} maxLength={100} onChange={(event) => setFilter(event.target.value)} /></Field>
      <Field label={t('Category')}><select value={category} onChange={(event) => setCategory(event.target.value)}>
        <option value="">{t('All categories')}</option>
        {categories.data?.map((item) => <option key={item.category_id} value={item.category_id}>{t(item.name)}</option>)}
      </select></Field>
      <Field label={t('Sort by')}><select value={sort} onChange={(event) => setSort(event.target.value)}>
        <option value="name">{t('Name A–Z')}</option><option value="count">{t('Most products')}</option>
      </select></Field>
    </div>
    <DataState query={brands} label={t('Loading brands')}>{(data) => {
      const matches = data.filter((brand) => brand.name.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()) && (!category || brand.category_ids.includes(category)))
        .sort((left, right) => (sort === 'count' ? right.product_count - left.product_count : 0) || left.name.localeCompare(right.name, getLanguage()))
      return matches.length ? <><p className="result-count">{t('{{v1}} brands', { v1: number(matches.length) })}</p><BrandGrid brands={matches} /></> : <Empty title={t('No brands found')} />
    }}</DataState>
  </>
}

export function BrandPage() {
  const { brandSlug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const brand = useApi<DisplayBrand>(`/shop/brands/${encodeURIComponent(brandSlug)}`)
  const products = useApi<Page<ShopProduct>>(queryPath('/shop/products', { brand: brandSlug, page: params.get('page') ?? 1, page_size: 16 }))
  return <>
    <DataState query={brand} label={t('Loading brands')}>{(data) => <>
      <StoreBreadcrumbs links={[{ label: t('Brands'), to: '/brands' }]} current={data.name} />
      <header className="brand-page-heading">
        <BrandLogo name={data.name} logo={data.logo} />
        <div><h1>{data.name}</h1><p>{localized(data.description, '')}</p><span>{t('{{count}} products', { count: data.product_count })}</span></div>
      </header>
      <h2 className="brand-collection-title">{t('Shop the collection')}</h2>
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
  const rating = params.get('min_rating') ?? ''
  const minPrice = params.get('min_price') ?? ''
  const maxPrice = params.get('max_price') ?? ''
  const badRange = [minPrice, maxPrice].some((price) => price && (!Number.isFinite(Number(price)) || Number(price) < 0))
    || (!!minPrice && !!maxPrice && Number(minPrice) > Number(maxPrice))
  const query = useApi<Page<ShopProduct>>(queryPath('/shop/products', {
    q: debounced, category_id: category, brand, min_rating: rating,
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
  const brandName = brands.data?.find((item) => item.slug === brand)?.name
  const outOfStock = stock === 'out_of_stock'
  const chips = [
    { key: 'q', label: search },
    { key: 'category_id', label: categoryName ? t(categoryName) : category },
    { key: 'brand', label: brandName ?? brand },
    { key: 'min_price', label: minPrice && t('From {{v1}}', { v1: currency(Number(minPrice)) }) },
    { key: 'max_price', label: maxPrice && t('Up to {{v1}}', { v1: currency(Number(maxPrice)) }) },
    { key: 'stock', label: stock && t(outOfStock ? 'Out of stock' : 'In stock only') },
    { key: 'min_rating', label: rating && t('{{v1}} stars and up', { v1: rating }) },
  ].filter(({ label }) => !!label)
  const name = search ? t('Results for “{{v1}}”', { v1: search }) : categoryName ? t(categoryName) : t('Shop the catalog')
  function clearFilters() {
    setParams(params.has('sort') ? { sort: selectedSort } : {}, { replace: true })
  }
  const filters = <div className="filter-fields">
    <Field label={t("Search products")}><div className="input-icon"><Search size={16} /><Input value={search} type="search" maxLength={100} placeholder={t("Name or product ID")} onChange={(event) => change('q', event.target.value)} /></div></Field>
    <Field label={t("Category")}><select value={category} onChange={(event) => change('category_id', event.target.value)}>
      <option value="">{t("All categories")}</option>{categories.data?.map((value) => <option key={value.category_id} value={value.category_id}>{t(value.name)}</option>)}
    </select></Field>
    <Field label={t("Brand")}><select value={brand} onChange={(event) => change('brand', event.target.value)}>
      <option value="">{t("All brands")}</option>{brands.data?.map((value) => <option key={value.slug} value={value.slug}>{value.name}</option>)}
    </select></Field>
    <fieldset className="filter-range"><legend>{t('Price (MAD)')}</legend><div className="store-prices">
      <Field label={t("Min price (MAD)")}><Input aria-invalid={badRange} type="number" min={0} step="0.01" value={minPrice} onChange={(event) => change('min_price', event.target.value)} /></Field>
      <Field label={t("Max price (MAD)")}><Input aria-invalid={badRange} type="number" min={0} step="0.01" value={maxPrice} onChange={(event) => change('max_price', event.target.value)} /></Field>
    </div></fieldset>
    <Field label={t('Availability')}><select value={stock} onChange={(event) => change('stock', event.target.value)}>
      <option value="">{t('All products')}</option><option value="in_stock">{t('In stock only')}</option><option value="out_of_stock">{t('Out of stock')}</option>
    </select></Field>
    <Field label={t('Customer rating')}><select value={rating} onChange={(event) => change('min_rating', event.target.value)}>
      <option value="">{t('All ratings')}</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{t('{{v1}} stars and up', { v1: value })}</option>)}
    </select></Field>
    <Button variant="outline" onClick={clearFilters} disabled={!chips.length}>{t("Clear filters")}</Button>
  </div>
  return <>
    <StoreBreadcrumbs current={t('Shop')} />
    <header className="store-page-head store-list-head"><h1>{name}</h1></header>
    <div className="store-catalog-layout">
      <aside className="store-filter"><h2><SlidersHorizontal size={17} /> {t("Filters")}</h2>{filters}</aside>
      <section className="store-catalog-results" aria-label={t('Products')}>
        <div className="store-catalog-sort">
          <span aria-live="polite">{query.data ? t("{{v1}} products", { v1: number(query.data.total) }) : t("Products")}</span>
          <Dialog>
            <DialogTrigger className="outline-link mobile-filter-trigger"><SlidersHorizontal size={15} />{t('Filters')}{chips.length ? ` (${chips.length})` : ''}</DialogTrigger>
            <DialogContent className="filter-drawer" placement="right">
              <DialogTitle>{t('Filters')}</DialogTitle><DialogDescription className="sr-only">{t('Filter the product catalog')}</DialogDescription>
              {filters}
              <DialogClose className="primary-link">{t('Show products')}<ArrowRight size={16} /></DialogClose>
            </DialogContent>
          </Dialog>
          <Field label={t("Sort by")}><select value={selectedSort} onChange={(event) => change('sort', event.target.value)}>
            <option value="name:asc">{t("Name A–Z")}</option><option value="price:asc">{t("Price low to high")}</option><option value="price:desc">{t("Price high to low")}</option>
            <option value="stock:desc">{t('Most stock first')}</option>
          </select></Field>
        </div>
        {chips.length > 0 && <ul className="filter-chips">{chips.map(({ key, label }) => <li key={key}><button type="button" onClick={() => change(key, '')}
          aria-label={t('Remove filter {{v1}}', { v1: label })}>{label}<X size={13} /></button></li>)}</ul>}
        {badRange ? <p role="alert" className="store-error">{t("Enter non-negative prices with a minimum no higher than the maximum.")}</p>
          : query.isPending ? <><p className="sr-only" role="status">{t('Loading products')}</p><div className="store-product-grid" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => <div className="product-skeleton" key={index} />)}
          </div></> : <DataState query={query} label={t("Loading products")}>{(data) => <>
            <ProductCards items={data.items} />
            {data.items.length === 0 && chips.length > 0 && <div className="store-empty-actions"><Button variant="outline" onClick={clearFilters}>{t('Clear filters')}</Button></div>}
            <Pagination page={data} onPage={(next) => { change('page', String(next)); window.scrollTo(0, 0) }} />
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
        <DialogDescription>{t('Representative AI-generated product image')}</DialogDescription>
        <ProductImage image={product.image} alt={alternative} eager />
      </DialogContent>
    </Dialog>
    <p className="gallery-note">{t('Representative AI-generated product image')}</p>
  </div>
}

function ProductContent({ data }: { data: ShopProductDetails }) {
  const [quantity, setQuantity] = useState(1)
  const session = useSession()
  const similar = useApi<ShopRecommendations>(`/shop/products/${data.product_id}/similar`)
  const personalized = useApi<ShopRecommendations>('/shop/recommendations', { enabled: session.data?.role === 'customer' })
  return <>
    <StoreBreadcrumbs links={[
      { label: t('Shop'), to: '/products' },
      ...(data.category ? [{ label: t(data.category.name), to: queryPath('/products', { category_id: data.category_id }) }] : []),
    ]} current={data.name} />
    <div className="store-single-product">
      <ProductGallery product={data} />
      <div className="store-product-info">
        <p className="brand-reference">{data.brand ? <Link to={`/brands/${data.brand.slug}`}><BrandLogo name={data.brand.name} logo={data.brand.logo} />{data.brand.name}</Link> : data.brand_name}</p>
        <h1>{data.name}</h1>
        {localized(data.variant, '') && <p className="muted">{localized(data.variant, '')}</p>}
        {data.average_rating !== null && <a href="#customer-reviews"><Rating value={data.average_rating} /> <span className="muted">({data.reviews_count} {t("reviews)")}</span></a>}
        <div className="store-buy-panel">
          <div className="detail-price-row"><strong className="store-detail-price">{currency(data.price)}</strong><StockBadge stock={data.stock} /></div>
          <div className="store-buy">
          <Field label={t("Quantity")}><Input type="number" min={1} max={Math.min(data.stock || 1, 99)} value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(data.stock || 1, 99, Number(event.target.value))))} /></Field>
            <AddToCart item={data} quantity={quantity} />
          </div>
        </div>
        {data.description && <p className="detail-description">{(getLanguage() === 'fr' ? data.description_fr : data.description) || data.description}</p>}
        <details className="product-specifications" open><summary><h2>{t('Technical specifications')}</h2></summary>
          <Facts values={Object.entries(localized(data.specifications, data.attributes))
            .map(([key, value]) => [titleCase(key), propertyValue(value)])} />
        </details>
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
        <div className="store-section-heading"><div><h2>{t("Similar products")}</h2><p>{result.strategy === 'co_purchase' ? t("Products purchased by shoppers who also bought this item.") : t("More in this category.")}</p></div></div>
        <ProductCards items={result.items} reasons={result.reasons} />
      </>}</DataState>
    </section>
    {personalized.data?.strategy === 'personalized' && personalized.data.items.some((item) => item.product_id !== data.product_id) &&
      <CollectionSection title={t('Inspired by your purchases')} items={personalized.data.items.filter((item) => item.product_id !== data.product_id).slice(0, 4)}
        reasons={personalized.data.reasons} action={<Link className="text-link" to="/for-you">{t('See all recommendations')} <ArrowUpRight size={15} /></Link>} />}
  </>
}

export function StoreProductPage() {
  const { productId = '' } = useParams()
  const query = useApi<ShopProductDetails>(`/shop/products/${encodeURIComponent(productId)}`)
  return <>
    <DataState query={query} label={t("Loading the product")}>{(data) => <ProductContent key={data.product_id} data={data} />}</DataState>
  </>
}

export function ForYou() {
  const session = useSession()
  const customer = session.data?.role === 'customer'
  const picks = useApi<ShopRecommendations>(customer ? '/shop/recommendations' : '/shop/featured')
  return <>
    <StoreBreadcrumbs current={t('For you')} />
    <header className="store-page-head for-you-head"><Sparkles size={23} /><h1>{t("For you")}</h1><p>{t("Discover products based on what shoppers buy.")}</p></header>
    {!customer && <div className="notice"><span>{t("Sign in with a customer account to use your purchase history.")}</span><Link className="text-link" to="/sign-in" state={{ returnTo: '/for-you' }}>{t("Sign in")} <ArrowRight size={15} /></Link></div>}
    <DataState query={picks} label={t("Finding products")}>{(result) => <>
      <div className="store-section-heading"><div><h2>{result.strategy === 'personalized' ? t("Picked for you") : t("Popular in the store")}</h2>
        <p>{result.strategy === 'personalized' ? t("Inspired by your purchases") : t("Popular products from completed purchases.")}</p></div></div>
      <ProductCards items={result.items} reasons={result.reasons} />
    </>}</DataState>
  </>
}
