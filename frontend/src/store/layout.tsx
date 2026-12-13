import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Search, ShoppingBag, UserRound, Waypoints } from 'lucide-react'
import { useCart } from './cart-state'
import { useSession } from './use-session'

export function StoreLayout() {
  const { lines } = useCart()
  const session = useSession()
  const [term, setTerm] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const quantity = lines.reduce((total, item) => total + item.quantity, 0)
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = 'SmartCommerce Store'
  }, [location.pathname])
  return <div className="store">
    <a className="skip-link" href="#store-content">Skip to content</a>
    <header className="store-header">
      <div className="store-shell store-header-inner">
        <Link className="store-logo" to="/" aria-label="SmartCommerce storefront"><span className="brand-mark"><Waypoints size={21} /></span><strong>SmartCommerce</strong></Link>
        <nav aria-label="Store navigation" className="store-nav">
          <NavLink to="/products">Shop</NavLink>
          <NavLink to="/for-you">For you</NavLink>
        </nav>
        <form className="store-search" onSubmit={(event) => {
          event.preventDefault()
          navigate(term.trim() ? `/products?q=${encodeURIComponent(term.trim())}` : '/products')
        }}>
          <Search size={17} /><input type="search" aria-label="Search the store" placeholder="Search the store" value={term} maxLength={100} onChange={(event) => setTerm(event.target.value)} />
        </form>
        <div className="store-tools">
          <Link to={session.data?.role === 'admin' ? '/admin' : '/account'} aria-label="My account"><UserRound size={18} /><span>Account</span></Link>
          <Link to="/cart" aria-label={`Cart, ${quantity} ${quantity === 1 ? 'item' : 'items'}`}><ShoppingBag size={18} /><span>Cart</span><b>{quantity}</b></Link>
        </div>
      </div>
    </header>
    <main id="store-content" className="store-shell store-content" tabIndex={-1}><Outlet /></main>
    <footer className="store-footer">
      <div className="store-shell"><Link className="store-logo" to="/"><Waypoints size={20} /><strong>SmartCommerce</strong></Link>
        <p>Academic storefront · Simulated payments</p>
        <Link className="text-link" to="/admin">Administration <ArrowUpRight size={15} /></Link>
      </div>
    </footer>
  </div>
}
