import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowUpRight, BarChart3, ChevronDown, ChevronRight, CircleHelp, Database, LayoutDashboard,
  LogOut, Menu, MessageSquare, Moon, Network, Package, PanelLeftClose, PanelLeftOpen, Settings2, Store,
  Search, ShoppingCart, Sparkles, Sun, Tags, Users, Waypoints,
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

const workspace = [
  { label: 'Overview', path: '/admin', icon: LayoutDashboard },
  { label: 'Products', path: '/admin/store/products', icon: Package },
  { label: 'Orders', path: '/admin/store/orders', icon: ShoppingCart },
  { label: 'Customers', path: '/admin/store/customers', icon: Users },
  { label: 'Categories & Brands', path: '/admin/taxonomy', icon: Tags },
  { label: 'Reviews', path: '/admin/reviews', icon: MessageSquare },
]
const lab = [
  { label: 'Recommendation Engine', path: '/admin/recommendations', icon: Sparkles },
  { label: 'Graph Explorer', path: '/admin/graph', icon: Network },
  { label: 'Algorithm Comparison', path: '/admin/algorithms', icon: BarChart3 },
]
const analytics = { label: 'Business Analytics', path: '/admin/analytics', icon: BarChart3 }
const settings = [
  { label: 'General Settings', path: '/admin/settings', icon: Settings2 },
  { label: 'Database Performance', path: '/admin/performance', icon: Database },
  { label: 'System Health', path: '/admin/system', icon: Activity },
]
const routes = [
  ...workspace, analytics, ...lab, ...settings,
  { label: 'Academic catalog', path: '/admin/products' },
  { label: 'Academic orders', path: '/admin/orders' },
  { label: 'Academic customers', path: '/admin/customers' },
]

function SidebarContent({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const [labToggle, setLabToggle] = useState<{ path: string; open: boolean }>()
  const labOpen = labToggle?.path === pathname ? labToggle.open : lab.some(({ path }) => pathname.startsWith(path))
  const account = useSession().data
  const logout = useSignOut()
  const nav = ({ label, path, icon: Icon }: (typeof workspace)[number]) => <NavLink key={path} to={path} end={path === '/admin'}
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
      <div className="nav-group">
        {!collapsed && <div className="nav-label">{t('Workspace')}</div>}
        {workspace.map(nav)}
      </div>
      <div className="nav-group">
        {!collapsed && <div className="nav-label">{t('Analytics')}</div>}
        {nav(analytics)}
        {!collapsed && <button className="nav-item lab-toggle" type="button" aria-expanded={labOpen}
          onClick={() => setLabToggle({ path: pathname, open: !labOpen })}><Sparkles size={17} />{t('Recommendation Lab')}
          <ChevronDown size={14} className={labOpen ? 'lab-chevron open' : 'lab-chevron'} />
        </button>}
        {(labOpen || collapsed) && <div className="lab-children">{lab.map(nav)}</div>}
      </div>
      <div className="nav-group">
        {!collapsed && <div className="nav-label">{t('Settings')}</div>}
        {settings.map(nav)}
        <a href="/docs" target="_blank" rel="noreferrer" className="nav-item" title={t('API Documentation')} aria-label={t('API Documentation')}>
          <CircleHelp size={17} />{!collapsed && <><span>{t('API Documentation')}</span><ArrowUpRight size={13} className="ml-auto" /></>}
        </a>
      </div>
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

function GlobalSearch({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const [value, setValue] = useState('')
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
    <DialogContent className="search-dialog">
      <DialogTitle>{t("Global search")}</DialogTitle>
      <DialogDescription>{t("Find products, customers, orders, reviews, categories and brands.")}</DialogDescription>
      <form onSubmit={(event) => { event.preventDefault(); if (visible && debounced === value.trim() && results.data?.[0]) goTo(results.data[0]) }}>
        <Input type="search" placeholder={t("Name or business ID")} aria-label={t("Search all records")} autoFocus maxLength={100} value={value} onChange={(event) => setValue(event.target.value)} />
      </form>
      {visible && (debounced !== value.trim() || results.isPending ? <Loading label={t("Searching")} />
        : results.isError ? <ErrorState error={results.error} retry={() => void results.refetch()} />
        : results.data.length ? <ul className="search-results">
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
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem('smartcommerce-theme')
    return stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
  })
  const [search, setSearch] = useState(false)
  const [mobile, setMobile] = useState(false)
  const health = useApi<SystemHealth>('/health', { poll: 30000, health: true })
  const parent = routes.find((item) => item.path === '/admin' ? pathname === '/admin' : pathname === item.path || pathname.startsWith(item.path + '/'))
  const pageTitle = t(parent?.label ?? 'Page not found')
  const detail = parent && pathname !== parent.path ? pathname.slice(parent.path.length + 1) : null
  const status = health.isPending ? 'Checking systems' : health.data?.status === 'ok' ? 'Systems operational' : 'Check system health'

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('smartcommerce-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    localStorage.setItem('smartcommerce-sidebar', collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])

  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearch(true)
      }
    }
    window.addEventListener('keydown', openSearch)
    return () => window.removeEventListener('keydown', openSearch)
  }, [])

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
          <Button className="mobile-toggle" variant="ghost" size="icon" onClick={() => setMobile(true)} aria-label={t("Open navigation")}><Menu /></Button>
          <div className="topbar-separator" />
          <nav className="breadcrumbs" aria-label={t("Breadcrumb")}>
            <Link to="/admin" className="breadcrumb-root">{t("Workspace")}</Link>
            <ChevronRight size={13} aria-hidden="true" className="breadcrumb-root" />
            {detail && parent ? <><Link to={parent.path}>{t(parent.label)}</Link><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{detail}</span></>
              : <span aria-current="page">{pageTitle}</span>}
          </nav>
        </div>
        <div className="topbar-actions">
          <button className="global-trigger" aria-label={t("Open global search")} onClick={() => setSearch(true)}>
            <Search size={16} /><span>{t("Search records")}</span><kbd>{/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <Link to="/admin/system" className={`topbar-health ${health.data?.status === 'ok' ? 'healthy' : ''}`} title={t(status)}>
            <span className="status-dot" /><span>{t(status)}</span>
          </Link>
          <LanguageSelector />
          <Button variant="ghost" size="icon" aria-label={dark ? t("Switch to light mode") : t("Switch to dark mode")} onClick={() => setDark(!dark)}>{dark ? <Sun /> : <Moon />}</Button>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="main"><Outlet /></main>
    </div>
    <Dialog open={mobile} onOpenChange={setMobile}>
      <DialogContent className="mobile-nav">
        <DialogTitle className="sr-only">{t("Navigation")}</DialogTitle>
        <DialogDescription className="sr-only">{t("SmartCommerce pages")}</DialogDescription>
        <SidebarContent onNavigate={() => setMobile(false)} />
      </DialogContent>
    </Dialog>
    <GlobalSearch open={search} setOpen={setSearch} />
  </div>
}
