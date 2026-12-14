import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowUpRight, BarChart3, ChevronDown, ChevronRight, CircleHelp, Database, LayoutDashboard,
  LogOut, Menu, MessageSquare, Network, Package, PanelLeftClose, PanelLeftOpen, Settings2, Store,
  Search, ShoppingCart, Sparkles, Tag, Tags, Users, Waypoints,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Empty, ErrorState, Loading } from '@/components/shared'
import { LanguageSelector } from '@/components/language'
import { entityHref, entityIcons, initials } from '@/lib/entities'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { titleCase } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { SearchResult, SystemHealth } from '@/lib/types'
import { useSession, useSignOut } from '@/store/use-session'
import { ThemeSelector } from '@/theme/selector'
import { ProfileMenu } from '@/components/profile-menu'

const sections = [
  { label: 'Overview', items: [{ label: 'Dashboard', path: '/admin', icon: LayoutDashboard }] },
  { label: 'Commerce', items: [
    { label: 'Products', path: '/admin/store/products', icon: Package },
    { label: 'Categories', path: '/admin/store/categories', icon: Tags },
    { label: 'Brands', path: '/admin/store/brands', icon: Tag },
    { label: 'Orders', path: '/admin/store/orders', icon: ShoppingCart },
    { label: 'Customers', path: '/admin/store/customers', icon: Users },
    { label: 'Reviews', path: '/admin/reviews', icon: MessageSquare },
  ] },
  { label: 'Intelligence', items: [
    { label: 'Recommendation Engine', path: '/admin/recommendations', icon: Sparkles },
    { label: 'Graph Explorer', path: '/admin/graph', icon: Network },
    { label: 'Algorithm Comparison', path: '/admin/algorithms', icon: BarChart3 },
  ] },
  { label: 'Analytics', items: [
    { label: 'Business Analytics', path: '/admin/analytics', icon: BarChart3 },
    { label: 'Database Performance', path: '/admin/performance', icon: Database },
  ] },
  { label: 'Settings', items: [
    { label: 'General Settings', path: '/admin/settings', icon: Settings2 },
    { label: 'System Health', path: '/admin/system', icon: Activity },
  ] },
]
const routes = [
  ...sections.flatMap((section) => section.items),
  { label: 'Academic catalog', path: '/admin/products' },
  { label: 'Academic orders', path: '/admin/orders' },
  { label: 'Academic customers', path: '/admin/customers' },
  { label: 'Categories & Brands', path: '/admin/taxonomy' },
]

function SidebarContent({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const [closed, setClosed] = useState<string[]>([])
  const account = useSession().data
  const logout = useSignOut()
  const nav = ({ label, path, icon: Icon }: (typeof sections)[number]['items'][number]) => <NavLink key={path} to={path} end={path === '/admin'}
    onClick={onNavigate} title={collapsed ? t(label) : undefined} aria-label={t(label)}
    className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
    <Icon size={17} strokeWidth={1.8} />{!collapsed && <span>{t(label)}</span>}
  </NavLink>
  return <>
    <Link to="/admin" className="brand" onClick={onNavigate} aria-label={t('SmartCommerce overview')}>
      <span className="brand-mark"><Waypoints size={21} strokeWidth={2.4} /></span>
      {!collapsed && <span><strong>SmartCommerce</strong><small>{t('Administration')}</small></span>}
    </Link>
    <nav className="navigation" aria-label={t('Main navigation')}>
      {sections.map(({ label, items }) => {
        const open = !closed.includes(label)
        const active = items.some(({ path }) => path === pathname || (path !== '/admin' && pathname.startsWith(path + '/')))
        const id = `nav-${label}-${onNavigate ? 'mobile' : 'desktop'}`
        return <div className="nav-group" key={label}>
          {!collapsed && (label === 'Overview' ? <div className="nav-label">{t(label)}</div> :
            <button type="button" className={`nav-label nav-section-toggle${active ? ' selected' : ''}`} aria-expanded={open} aria-controls={id}
              onClick={() => setClosed((current) => open ? [...current, label] : current.filter((item) => item !== label))}>
              {t(label)}<ChevronDown size={12} aria-hidden="true" />
            </button>)}
          <div className="nav-section-items" id={id} hidden={!collapsed && !open && label !== 'Overview'}>
            {items.map(nav)}
            {label === 'Settings' && <a href="/docs" target="_blank" rel="noreferrer" className="nav-item" title={t('API Documentation')} aria-label={t('API Documentation')}>
              <CircleHelp size={16} />{!collapsed && <><span>{t('API Documentation')}</span><ArrowUpRight size={13} className="ml-auto" /></>}
            </a>}
          </div>
        </div>
      })}
    </nav>
    <div className="sidebar-bottom">
      <Link to="/" className="nav-item" aria-label={t('View Store')} onClick={onNavigate}>
        <Store size={17} />{!collapsed && <><span>{t('View Store')}</span><ArrowUpRight size={13} className="ml-auto" /></>}
      </Link>
      <Link className="nav-item admin-identity" to="/admin/settings" aria-label={t('Administrator profile')} onClick={onNavigate}>
        <span className="sidebar-avatar">{initials(account?.name ?? 'SmartCommerce')}</span>
        {!collapsed && <span><strong>{account?.name ?? t('Administrator')}</strong><small>{t('Administrator profile')}</small></span>}
      </Link>
      <button className="nav-item" aria-label={t('Sign out')} disabled={logout.isPending} onClick={() => logout.mutate()}>
        <LogOut size={17} />{!collapsed && <span>{t('Sign out')}</span>}
      </button>
      {logout.error && <p className="sidebar-error" role="alert">{logout.error.message}</p>}
    </div>
  </>
}

function GlobalSearch({ open, setOpen, restoreFocus }: {
  open: boolean; setOpen: (open: boolean) => void; restoreFocus: () => void
}) {
  const [value, setValue] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const debounced = useDebouncedValue(value.trim())
  const navigate = useNavigate()
  const results = useApi<SearchResult[]>(queryPath('/search', { q: debounced }), { enabled: open && debounced.length >= 2 })
  const close = (next: boolean) => {
    setOpen(next)
    if (!next) setValue('')
  }
  const goTo = (result: SearchResult) => {
    navigate(entityHref(result.type, result.id))
    close(false)
  }
  const visible = value.trim().length >= 2
  return <Dialog open={open} onOpenChange={close}>
    <DialogContent className="search-dialog" onCloseAutoFocus={(event) => {
      event.preventDefault()
      restoreFocus()
    }}>
      <DialogTitle>{t("Global search")}</DialogTitle>
      <DialogDescription>{t("Find products, customers, orders, reviews, categories and brands.")}</DialogDescription>
      <form onSubmit={(event) => { event.preventDefault(); if (visible && debounced === value.trim() && results.data?.[0]) goTo(results.data[0]) }}>
        <Input ref={input} type="search" placeholder={t("Name or business ID")} aria-label={t("Search all records")} autoFocus maxLength={100}
          value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
            const options = list.current?.querySelectorAll('button')
            const next = event.key === 'ArrowDown' ? options?.[0] : options?.[options.length - 1]
            if (next) {
              event.preventDefault()
              next.focus()
            }
          }} />
      </form>
      {visible && (debounced !== value.trim() || results.isPending ? <Loading label={t("Searching")} />
        : results.isError ? <ErrorState error={results.error} retry={() => void results.refetch()} />
        : results.data.length ? <ul ref={list} className="search-results" onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          const options = Array.from(event.currentTarget.querySelectorAll('button'))
          const current = options.findIndex((option) => option === document.activeElement)
          if (current < 0) return
          event.preventDefault()
          const next = current + (event.key === 'ArrowDown' ? 1 : -1)
          const target = options[next] ?? input.current
          target?.focus()
        }}>
          {results.data.map((entry) => {
            const Icon = entityIcons[entry.type]
            return <li key={entry.id}><button onClick={() => goTo(entry)} type="button">
              <Icon size={17} /><span><strong>{entry.label}</strong><small>{titleCase(entry.type)} · {entry.id}</small></span><ChevronRight size={16} className="ml-auto" />
            </button></li>
          })}
        </ul> : <Empty description={t("Try a different name or identifier.")} />)}
    </DialogContent>
  </Dialog>
}

export function Layout() {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('smartcommerce-sidebar') === 'collapsed')
  const [search, setSearch] = useState(false)
  const [mobile, setMobile] = useState(false)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const mobileTrigger = useRef<HTMLButtonElement>(null)
  const health = useApi<SystemHealth>('/health', { poll: 30000, health: true })
  const parent = routes.find((item) => item.path === '/admin' ? pathname === '/admin' : pathname === item.path || pathname.startsWith(item.path + '/'))
  const pageTitle = t(parent?.label ?? 'Page not found')
  const detail = parent && pathname !== parent.path ? pathname.slice(parent.path.length + 1) : null
  const status = health.isPending ? 'Checking systems' : health.data?.status === 'ok' ? 'Systems operational' : 'Check system health'

  useEffect(() => {
    localStorage.setItem('smartcommerce-sidebar', collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])

  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      if (!mobile && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearch(true)
      }
    }
    window.addEventListener('keydown', openSearch)
    return () => window.removeEventListener('keydown', openSearch)
  }, [mobile])

  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = `${pageTitle} · SmartCommerce`
  }, [pathname, pageTitle])

  return <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}`}>
    <a className="skip-link" href="#main-content">{t("Skip to content")}</a>
    <aside className="sidebar"><SidebarContent collapsed={collapsed} /></aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-left">
          <Button className="desktop-toggle" variant="ghost" size="icon" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? t("Expand sidebar") : t("Collapse sidebar")}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          <Button ref={mobileTrigger} className="mobile-toggle" variant="ghost" size="icon" onClick={() => setMobile(true)} aria-label={t("Open navigation")}><Menu /></Button>
          <div className="topbar-separator" />
          <nav className="breadcrumbs" aria-label={t("Breadcrumb")}>
            <Link to="/admin" className="breadcrumb-root">{t("Workspace")}</Link>
            <ChevronRight size={13} aria-hidden="true" className="breadcrumb-root" />
            {detail && parent ? <><Link to={parent.path}>{t(parent.label)}</Link><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{detail}</span></>
              : <span aria-current="page">{pageTitle}</span>}
          </nav>
        </div>
        <div className="topbar-actions">
          <button ref={searchTrigger} className="global-trigger" aria-keyshortcuts="Control+k Meta+k" aria-label={t("Open global search")} onClick={() => setSearch(true)}>
            <Search size={16} /><span>{t("Search records")}</span><kbd>{/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <Link to="/admin/system" className={`topbar-health ${health.data?.status === 'ok' ? 'healthy' : ''}`} title={t(status)}>
            <span className="status-dot" /><span>{t(status)}</span>
          </Link>
          <LanguageSelector />
          <ThemeSelector />
          <ProfileMenu admin />
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="main"><Outlet /></main>
    </div>
    <Dialog open={mobile} onOpenChange={setMobile}>
      <DialogContent className="mobile-nav" onCloseAutoFocus={(event) => {
        event.preventDefault()
        mobileTrigger.current?.focus({ preventScroll: true })
      }}>
        <DialogTitle className="sr-only">{t("Navigation")}</DialogTitle>
        <DialogDescription className="sr-only">{t("SmartCommerce pages")}</DialogDescription>
        <SidebarContent onNavigate={() => setMobile(false)} />
      </DialogContent>
    </Dialog>
    <GlobalSearch open={search} setOpen={setSearch} restoreFocus={() => searchTrigger.current?.focus({ preventScroll: true })} />
  </div>
}
