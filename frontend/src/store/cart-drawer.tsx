import { useState } from 'react'
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { currency } from '@/lib/format'
import { t } from '@/lib/i18n'
import { useCartProducts } from './cart-queries'
import { useCart } from './cart-state'
import { ProductImage } from './images'

export function CartDrawer() {
  const [open, setOpen] = useState(false)
  const { lines, change } = useCart()
  const { queries, subtotal, valid, ready } = useCartProducts(open)
  const quantity = lines.reduce((total, item) => total + item.quantity, 0)
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger className="shell-control cart-control" aria-label={t(quantity === 1 ? 'Cart, {{count}} item' : 'Cart, {{count}} items', { count: quantity })}>
      <ShoppingBag size={19} /><b>{quantity}</b>
    </DialogTrigger>
    <DialogContent className="cart-drawer" placement="right">
      <header>
        <DialogTitle>{t('Your cart')}</DialogTitle>
        <DialogDescription>{t(quantity === 1 ? 'Cart, {{count}} item' : 'Cart, {{count}} items', { count: quantity })}</DialogDescription>
      </header>
      {lines.length ? <ul className="drawer-lines" aria-label={t('Cart items')}>
        {lines.map((line, index) => {
          const query = queries[index]
          const item = query.data
          return <li key={line.product_id}>
            <ProductImage image={item?.image} alt="" />
            <div>
              {item ? <DialogClose asChild><Link to={`/products/${line.product_id}`}>{item.name}</Link></DialogClose> : <strong>{line.product_id}</strong>}
              <p>{item ? currency(item.price_minor * line.quantity / 100) : query.isPending ? t('Checking price…') : t('Product unavailable')}</p>
              {item && item.stock < line.quantity && <p className="store-error">{t('Only {{count}} in stock.', { count: item.stock })}</p>}
              <div className="drawer-quantity">
                <button type="button" disabled={line.quantity <= 1} onClick={() => change(line.product_id, line.quantity - 1)} aria-label={t('Decrease quantity for {{v1}}', { v1: item?.name ?? line.product_id })}><Minus size={15} /></button>
                <span aria-live="polite">{line.quantity}</span>
                <button type="button" disabled={!item || line.quantity >= Math.min(99, item.stock)} onClick={() => change(line.product_id, line.quantity + 1)} aria-label={t('Increase quantity for {{v1}}', { v1: item?.name ?? line.product_id })}><Plus size={15} /></button>
              </div>
            </div>
            <button className="shell-control" type="button" aria-label={t('Remove {{v1}}', { v1: line.product_id })} onClick={() => change(line.product_id, 0)}><Trash2 size={16} /></button>
          </li>
        })}
      </ul> : <div className="drawer-empty"><ShoppingBag size={26} /><p>{t('Your cart is empty')}</p></div>}
      <footer>
        {lines.length > 0 && <div className="drawer-total"><span>{t('Subtotal')}</span><strong aria-live="polite">{ready ? currency(subtotal / 100) : '—'}</strong></div>}
        {valid && <DialogClose asChild><Link className="primary-link" to="/checkout">{t('Continue to checkout')}<ArrowRight size={17} /></Link></DialogClose>}
        <DialogClose asChild><Link className="outline-link" to={lines.length ? '/cart' : '/products'}>{t(lines.length ? 'View cart' : 'Continue shopping')}</Link></DialogClose>
      </footer>
    </DialogContent>
  </Dialog>
}
