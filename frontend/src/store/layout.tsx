import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, Search, ShoppingBag, UserRound, Waypoints } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { LanguageSelector } from '@/components/language'
import { DataState } from '@/components/shared'
import { queryPath, useApi } from '@/lib/api'
import { t } from '@/lib/i18n'
import type { Category } from '@/lib/types'
import { useCart } from './cart-state'
import { useSession } from './use-session'

export function StoreLayout() {
  const { lines } = useCart()
  const session = useSession()
  const categories = useApi<Category[]>('/shop/categories')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [term, setTerm] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const quantity = lines.reduce((total, item) => total + item.quantity, 0)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])
  const title = t('SmartCommerce Store')
  useEffect(() => { document.title = title }, [title])
  const browse = (category?: string) => queryPath('/products', { category_id: category })
  return <div className="store">
    <a className="skip-link" href="#store-content">{t('Skip to content')}</a>
    <header className="store-header">
      <div className="store-shell store-header-inner">
        <Link className="store-logo" to="/" aria-label={t('SmartCommerce storefront')}><span className="brand-mark"><Waypoints size={21} /></span><strong>SmartCommerce</strong></Link>
        <form className="store-search" onSubmit={(event) => {
          event.preventDefault()
          navigate(term.trim() ? `/products?q=${encodeURIComponent(term.trim())}` : '/products')
        }}>
          <Search size={18} aria-hidden="true" /><input type="search" aria-label={t('Search the store')} placeholder={t('Search the store')} value={term} maxLength={100} onChange={(event) => setTerm(event.target.value)} />
        </form>
        <div className="store-tools">
          <LanguageSelector />
          <Link to={session.data?.role === 'admin' ? '/admin' : '/account'} aria-label={t('My account')}><UserRound size={19} /><span>{t('Account')}</span></Link>
          <Link to="/cart" aria-label={t(quantity === 1 ? 'Cart, {{count}} item' : 'Cart, {{count}} items', { count: quantity })}><ShoppingBag size={19} /><span>{t('Cart')}</span><b>{quantity}</b></Link>
        </div>
      </div>
      <nav aria-label={t('Store navigation')} className="store-shell store-nav">
        <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
          <DialogTrigger className="category-menu">{t('Categories')} <ChevronDown size={13} /></DialogTrigger>
          <DialogContent className="category-dialog">
            <DialogTitle>{t('Shop by category')}</DialogTitle>
            <DialogDescription className="sr-only">{t('Choose a category')}</DialogDescription>
            <DataState query={categories} label={t('Loading categories')}>{(data) => <div className="category-menu-links">
              {data.map((category) => <Link to={browse(category.category_id)} key={category.category_id} onClick={() => setCategoryOpen(false)}>{t(category.name)}</Link>)}
            </div>}</DataState>
          </DialogContent>
        </Dialog>
        <NavLink to="/products">{t('Shop')}</NavLink>
        <NavLink to="/brands">{t('Brands')}</NavLink>
        <NavLink to="/for-you">{t('For you')}</NavLink>
      </nav>
    </header>
    <main id="store-content" className="store-shell store-content" tabIndex={-1}><Outlet /></main>
    <footer className="store-footer">
      <div className="store-shell store-footer-grid">
        <div><Link className="store-logo" to="/"><Waypoints size={21} /><strong>SmartCommerce</strong></Link>
          <p>{t('Independent academic demonstration. Payments are simulated. Product imagery is representative and brand marks identify their respective owners.')}</p></div>
        <div><strong>{t('Explore')}</strong><Link to="/products">{t('Shop the catalog')}</Link><Link to="/brands">{t('Shop by brand')}</Link><Link to="/for-you">{t('For you')}</Link></div>
        <div><strong>{t('Workspace')}</strong><Link to="/account">{t('My account')}</Link><Link to="/cart">{t('Cart')}</Link>
          <Link className="text-link" to="/admin">{t('Administration')} <ArrowUpRight size={15} /></Link></div>
      </div>
    </footer>
  </div>
}
