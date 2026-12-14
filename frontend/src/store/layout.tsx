import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, ChevronRight, Waypoints } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { LanguageSelector } from '@/components/language'
import { DataState } from '@/components/shared'
import { queryPath, useApi } from '@/lib/api'
import { t } from '@/lib/i18n'
import type { Category } from '@/lib/types'
import { ProfileMenu } from '@/components/profile-menu'
import { ProductMark } from '@/components/entity'
import { ThemeSelector } from '@/theme/selector'
import { CartDrawer } from './cart-drawer'
import { StoreSearch } from './search'

export function StoreLayout() {
  const categories = useApi<Category[]>('/shop/categories')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const location = useLocation()
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [location.pathname, location.hash])
  const title = t('SmartCommerce Store')
  useEffect(() => { document.title = title }, [title])
  const browse = (category?: string) => queryPath('/products', { category_id: category })
  return <div className="store">
    <a className="skip-link" href="#store-content">{t('Skip to content')}</a>
    <header className="store-header">
      <div className="store-shell store-header-inner">
        <Link className="store-logo" to="/" aria-label={t('SmartCommerce storefront')}><span className="brand-mark"><Waypoints size={21} /></span><strong>SmartCommerce</strong></Link>
        <StoreSearch key={location.pathname} categories={categories.data ?? []} />
        <div className="store-tools">
          <LanguageSelector />
          <ThemeSelector />
          <ProfileMenu />
          <CartDrawer />
        </div>
      </div>
      <nav aria-label={t('Store navigation')} className="store-shell store-nav">
        <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
          <DialogTrigger className="category-menu">{t('Categories')} <ChevronDown size={13} /></DialogTrigger>
          <DialogContent className="category-dialog">
            <DialogTitle>{t('Shop by category')}</DialogTitle>
            <DialogDescription className="sr-only">{t('Choose a category')}</DialogDescription>
            <DataState query={categories} label={t('Loading categories')}>{(data) => <div className="category-menu-links">
              {data.map((category) => <Link to={browse(category.category_id)} key={category.category_id} onClick={() => setCategoryOpen(false)}><ProductMark category={category.category_id} /><strong>{t(category.name)}</strong><ChevronRight size={14} /></Link>)}
            </div>}</DataState>
            <Link className="text-link" to="/products" onClick={() => setCategoryOpen(false)}>{t('Shop the catalog')}<ArrowUpRight size={16} /></Link>
          </DialogContent>
        </Dialog>
        <NavLink to="/products" end>{t('Shop')}</NavLink>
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
        <div><strong>{t('Account')}</strong><Link to="/account">{t('My account')}</Link><Link to="/cart">{t('Cart')}</Link>
          </div>
        <div><strong>{t('SmartCommerce project')}</strong><Link className="text-link" to="/admin">{t('Administration')} <ArrowUpRight size={15} /></Link><a href="/docs">{t('API Documentation')} <ArrowUpRight size={15} /></a></div>
      </div>
    </footer>
  </div>
}

export function StoreBreadcrumbs({ links, current }: { links?: { label: string; to: string }[]; current: string }) {
  return <nav className="store-breadcrumbs" aria-label={t('Breadcrumb')}>
    <Link to="/">{t('Store home')}</Link>
    {links?.map(({ label, to }) => <span key={to}><ChevronRight size={13} aria-hidden="true" /><Link to={to}>{label}</Link></span>)}
    <span><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{current}</span></span>
  </nav>
}
