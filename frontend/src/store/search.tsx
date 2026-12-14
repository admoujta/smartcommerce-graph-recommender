import { useId, useState } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { currency } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Category, Page } from '@/lib/types'
import { ProductImage } from './images'
import type { ShopProduct } from './types'

export function StoreSearch({ categories }: { categories: Category[] }) {
  const [params] = useSearchParams()
  const [draft, setDraft] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [selected, setSelected] = useState(-1)
  const id = useId()
  const navigate = useNavigate()
  const value = draft ?? params.get('q') ?? ''
  const term = value.trim()
  const debounced = useDebouncedValue(term)
  const open = focused && term.length >= 2
  const query = useApi<Page<ShopProduct>>(queryPath('/shop/products', { q: debounced, page_size: 5 }), {
    enabled: open && debounced === term,
  })
  const products = debounced === term ? query.data?.items ?? [] : []
  const categoryMatches = categories.filter((category) => t(category.name).toLocaleLowerCase().includes(term.toLocaleLowerCase())).slice(0, 3)
  const options = [
    ...categoryMatches.map((category) => ({ href: queryPath('/products', { category_id: category.category_id }), label: t(category.name), detail: t('Category'), image: null })),
    ...products.map((product) => ({ href: `/products/${product.product_id}`, label: product.name, detail: currency(product.price), image: product.image })),
  ]
  const all = queryPath('/products', { q: term })
  function select(href: string) {
    navigate(href)
    setFocused(false)
    setSelected(-1)
    setDraft(null)
  }
  return <form className="store-search" role="search" onSubmit={(event) => {
    event.preventDefault()
    select(open && options[selected] ? options[selected].href : all)
  }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setFocused(false); setSelected(-1) } }}>
    <Search size={18} aria-hidden="true" />
    <input type="search" role="combobox" aria-label={t('Search the store')} placeholder={t('Search products, brands…')}
      aria-autocomplete="list" aria-expanded={open} aria-controls={open ? id : undefined}
      aria-activedescendant={open && options[selected] ? `${id}-${selected}` : undefined}
      autoComplete="off" value={value} maxLength={100} onFocus={() => setFocused(true)}
      onChange={(event) => { setDraft(event.target.value); setSelected(-1); setFocused(true) }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          setFocused(false)
          setSelected(-1)
        }
        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && term.length >= 2) {
          event.preventDefault()
          setFocused(true)
          if (options.length) setSelected((index) => event.key === 'ArrowDown'
            ? (index + 1) % options.length : (index <= 0 ? options.length - 1 : index - 1))
        }
      }} />
    <button type="submit" className="search-submit" aria-label={t('View search results')}><ArrowRight size={17} /></button>
    {open && <div className="store-search-popover">
      <ul id={id} role="listbox" aria-label={t('Search suggestions')}>
        {options.map((option, index) => <li id={`${id}-${index}`} key={option.href} role="option" aria-selected={selected === index}
          onMouseDown={(event) => event.preventDefault()} onClick={() => select(option.href)}>
          {option.image && <ProductImage image={option.image} alt="" />}
          <span><strong>{option.label}</strong><small>{option.detail}</small></span>
        </li>)}
      </ul>
      <div className="search-feedback" role="status">
        {debounced !== term || query.isPending ? t('Searching') : query.isError ? t('Suggestions unavailable') : !options.length ? t('No products found') : null}
      </div>
      <Link to={all} className="text-link" onClick={() => { setFocused(false); setSelected(-1); setDraft(null) }}>{t('View search results')}<ArrowRight size={15} /></Link>
    </div>}
  </form>
}
