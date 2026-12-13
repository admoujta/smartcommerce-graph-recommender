import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowUpRight, BarChart3, ClipboardList, ChevronRight, CircleHelp, Database, LayoutDashboard,
  LogOut, Menu, MessageSquare, Moon, Network, Package, PanelLeftClose, PanelLeftOpen, Store, UserRoundCog,
  Search, ShoppingCart, Sparkles, Sun, Users, Waypoints,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Empty, ErrorState, Loading } from '@/components/shared'
import { entityHref, entityIcons } from '@/lib/entities'
import { queryPath, useApi, useDebouncedValue } from '@/lib/api'
import { titleCase } from '@/lib/format'
import type { SearchResult, SystemHealth } from '@/lib/types'
import { useSignOut } from '@/store/use-session'

const navigation = [
  { section: 'Store Operations', items: [
    { label: 'Overview', path: '/admin', icon: LayoutDashboard },
    { label: 'Manage products', path: '/admin/store/products', icon: Store },
    { label: 'Manage shoppers', path: '/admin/store/customers', icon: UserRoundCog },
    { label: 'Manage live orders', path: '/admin/store/orders', icon: ClipboardList },
  ] },
  { section: 'Academic Dataset', items: [
    { label: 'Product Catalog', path: '/admin/products', icon: Package },
    { label: 'Customers', path: '/admin/customers', icon: Users },
    { label: 'Orders', path: '/admin/orders', icon: ShoppingCart },
    { label: 'Reviews', path: '/admin/reviews', icon: MessageSquare },
  ] },
  { section: 'Intelligence', items: [
    { label: 'Recommendation Engine', path: '/admin/recommendations', icon: Sparkles },
    { label: 'Graph Explorer', path: '/admin/graph', icon: Network },
    { label: 'Algorithm Comparison', path: '/admin/algorithms', icon: BarChart3 },
  ] },
  { section: 'Operations', items: [
    { label: 'Database Performance', path: '/admin/performance', icon: Database },
    { label: 'System Health', path: '/admin/system', icon: Activity },
  ] },
]
const routes = navigation.flatMap((group) => group.items)

function SidebarContent({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  return <>
    <Link to="/admin" className="brand" onClick={onNavigate} aria-label="SmartCommerce overview">
      <span className="brand-mark"><Waypoints size={21} strokeWidth={2.4} /></span>
      {!collapsed && <span><strong>SmartCommerce</strong><small>Administration</small></span>}
    </Link>
    <nav className="navigation" aria-label="Main navigation">
      {navigation.map(({ section, items }) => <div key={section} className="nav-group">
        {!collapsed && <div className="nav-label">{section}</div>}
        {items.map(({ label, path, icon: Icon }) => <NavLink key={path} to={path} end={path === '/admin'}
          onClick={onNavigate} title={collapsed ? label : undefined} aria-label={label}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
          <Icon size={17} strokeWidth={1.8} />{!collapsed && <span>{label}</span>}
        </NavLink>)}
      </div>)}
    </nav>
    <div className="sidebar-bottom">
      <Link to="/" className="nav-item" title="Storefront" aria-label="Storefront" onClick={onNavigate}>
        <Store size={17} />{!collapsed && <><span>Storefront</span><ArrowUpRight size={13} className="ml-auto" /></>}
      </Link>
      <a href="/docs" target="_blank" rel="noreferrer" className="nav-item" title="API documentation" aria-label="API documentation">
        <CircleHelp size={17} />{!collapsed && <><span>API documentation</span><ArrowUpRight size={13} className="ml-auto" /></>}
      </a>
      {!collapsed && <div className="dataset-note"><span className="status-dot" />Synthetic dataset</div>}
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
      <DialogTitle>Global search</DialogTitle>
      <DialogDescription>Find products, customers, orders, reviews, categories and brands.</DialogDescription>
      <form onSubmit={(event) => { event.preventDefault(); if (visible && debounced === value.trim() && results.data?.[0]) goTo(results.data[0]) }}>
        <Input type="search" placeholder="Name or business ID" aria-label="Search all records" autoFocus maxLength={100} value={value} onChange={(event) => setValue(event.target.value)} />
      </form>
      {visible && (debounced !== value.trim() || results.isPending ? <Loading label="Searching" />
        : results.isError ? <ErrorState error={results.error} retry={() => void results.refetch()} />
        : results.data.length ? <ul className="search-results">
          {results.data.map((entry) => {
            const Icon = entityIcons[entry.type]
            return <li key={entry.id}><button onClick={() => goTo(entry)} type="button">
              <Icon size={17} /><span><strong>{entry.label}</strong><small>{titleCase(entry.type)} · {entry.id}</small></span><ChevronRight size={16} className="ml-auto" />
            </button></li>
          })}
        </ul> : <Empty description="Try a different name or identifier." />)}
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
  const logout = useSignOut()
  const health = useApi<SystemHealth>('/health', { poll: 30000, health: true })
  const parent = routes.find((item) => item.path === '/admin' ? pathname === '/admin' : pathname === item.path || pathname.startsWith(item.path + '/'))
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
    document.title = `${parent?.label ?? 'Page not found'} · SmartCommerce`
  }, [pathname, parent?.label])

  return <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}`}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar"><SidebarContent collapsed={collapsed} /></aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-left">
          <Button className="desktop-toggle" variant="ghost" size="icon" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          <Button className="mobile-toggle" variant="ghost" size="icon" onClick={() => setMobile(true)} aria-label="Open navigation"><Menu /></Button>
          <div className="topbar-separator" />
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/admin" className="breadcrumb-root">Workspace</Link>
            <ChevronRight size={13} aria-hidden="true" className="breadcrumb-root" />
            {detail && parent ? <><Link to={parent.path}>{parent.label}</Link><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{detail}</span></>
              : <span aria-current="page">{parent?.label ?? 'Page not found'}</span>}
          </nav>
        </div>
        <div className="topbar-actions">
          <button className="global-trigger" aria-label="Open global search" onClick={() => setSearch(true)}>
            <Search size={16} /><span>Search records</span><kbd>{/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <Link to="/admin/system" className={`topbar-health ${health.data?.status === 'ok' ? 'healthy' : ''}`} title={status}>
            <span className="status-dot" /><span>{status}</span>
          </Link>
          <Button variant="ghost" size="icon" aria-label="Sign out of administration" disabled={logout.isPending} onClick={() => logout.mutate()}><LogOut /></Button>
          <Button variant="ghost" size="icon" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setDark(!dark)}>{dark ? <Sun /> : <Moon />}</Button>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="main">{logout.error && <ErrorState error={logout.error} />}<Outlet /></main>
    </div>
    <Dialog open={mobile} onOpenChange={setMobile}>
      <DialogContent className="mobile-nav">
        <DialogTitle className="sr-only">Navigation</DialogTitle>
        <DialogDescription className="sr-only">SmartCommerce pages</DialogDescription>
        <SidebarContent onNavigate={() => setMobile(false)} />
      </DialogContent>
    </Dialog>
    <GlobalSearch open={search} setOpen={setSearch} />
  </div>
}
