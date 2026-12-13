import { localized, t } from '@/lib/i18n'
import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, LockKeyhole, ShoppingBag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Field, OrderBadge, Panel } from '@/components/shared'
import { ProductImage } from './images'
import { usePresentation } from './presentation'
import { apiRequest, useApi } from '@/lib/api'
import { currency, date, titleCase } from '@/lib/format'
import { useCart } from './cart-state'
import { useSession } from './use-session'
import type { DemoOrder, ShopProductDetails } from './types'

function useCartProducts() {
  const { lines } = useCart()
  const queries = useQueries({
    queries: lines.map((line) => ({
      queryKey: [`/shop/products/${line.product_id}`],
      queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<ShopProductDetails>(`/shop/products/${line.product_id}`, { signal }),
      staleTime: 0,
      retry: false,
    })),
  })
  const subtotal = queries.reduce((sum, result, index) => sum + (result.data?.price_minor ?? 0) * lines[index].quantity, 0)
  const valid = lines.length > 0 && queries.every((result, index) => !result.isError && result.data && result.data.stock >= lines[index].quantity)
  return { queries, subtotal, valid }
}

function PurchaseSummary({ viaCheckout = false, subtotal, valid }: { viaCheckout?: boolean; subtotal: number; valid: boolean }) {
  const { lines } = useCart()
  return <Panel title={t("Order summary")} className="store-totals">
    <dl><div><dt>{t("Items")}</dt><dd>{lines.reduce((count, line) => count + line.quantity, 0)}</dd></div>
      <div><dt>{t("Shipping")}</dt><dd>{t("Simulated · no charge")}</dd></div>
      <div><dt>{t("Total")}</dt><dd>{currency(subtotal / 100)}</dd></div></dl>
    {!viaCheckout && (valid ? <Link to="/checkout" className="primary-link">{t("Continue to checkout")} <ArrowRight size={16} /></Link>
      : <Button disabled>{t("Continue to checkout")}</Button>)}
    <p className="muted"><LockKeyhole size={14} /> {t("Simulated payments")}</p>
  </Panel>
}

export function CartPage() {
  const { lines, change } = useCart()
  const { queries, subtotal, valid } = useCartProducts()
  return <>
    <header className="store-page-head"><Link to="/products" className="text-link"><ArrowLeft size={15} /> {t("Continue shopping")}</Link><h1>{t("Your cart")}</h1></header>
    {!lines.length ? <Panel><Empty title={t("Your cart is empty")} description={t("Add a product from the catalog to start an order.")} /></Panel>
      : <div className="store-checkout-grid">
        <Panel title={t("Cart items")}>
          <ul className="store-cart-list">{lines.map((line, index) => {
            const query = queries[index]
            const item = query.data
            return <li key={line.product_id}>
              <ProductImage className="table-photo" image={item?.image} alt={item ? localized(item.image_alt, item.name) : line.product_id} />
              <div>
                {item ? <Link className="row-primary" to={`/products/${item.product_id}`}>{item.name}</Link> : <strong>{line.product_id}</strong>}
                <div className="muted">{item ? currency(item.price) : query.isPending ? t("Checking price…") : t("Product unavailable")}</div>
                {item && item.stock < line.quantity && <p className="store-error">{t('Only {{count}} in stock.', { count: item.stock })}</p>}
              </div>
              <Field label={t("Quantity")}><Input type="number" min={1} max={99} value={line.quantity} aria-label={t("Quantity for {{v1}}", { v1: line.product_id })}
                onChange={(event) => { if (Number.isInteger(event.target.valueAsNumber) && event.target.valueAsNumber > 0) change(line.product_id, event.target.valueAsNumber) }} /></Field>
              <strong>{item && currency(item.price * line.quantity)}</strong>
              <Button variant="ghost" size="icon" aria-label={t("Remove {{v1}}", { v1: line.product_id })} onClick={() => change(line.product_id, 0)}><Trash2 size={17} /></Button>
            </li>
          })}</ul>
        </Panel>
        <PurchaseSummary subtotal={subtotal} valid={valid} />
      </div>}
  </>
}

export function CheckoutPage() {
  const { lines, clear } = useCart()
  const session = useSession()
  const { subtotal, valid, queries } = useCartProducts()
  const navigate = useNavigate()
  const cache = useQueryClient()
  const [recipient, setRecipient] = useState(session.data?.name ?? '')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [payment, setPayment] = useState<'approve' | 'decline'>('approve')
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null)
  const place = useMutation({
    mutationFn: () => {
      const details = { items: lines, recipient, address, city, payment }
      const fingerprint = JSON.stringify(details)
      if (!attempt.current || attempt.current.fingerprint !== fingerprint) {
        attempt.current = { fingerprint, key: crypto.randomUUID() }
      }
      return apiRequest<DemoOrder>('/shop/checkout', {
        method: 'POST', body: JSON.stringify({ ...details, request_id: attempt.current.key }),
      })
    },
    onSuccess: (order) => {
      clear()
      void cache.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('/shop/') })
      navigate(`/account/orders/${order.order_id}`, { replace: true })
    },
  })
  return <>
    <header className="store-page-head"><Link to="/cart" className="text-link"><ArrowLeft size={15} /> {t("Back to cart")}</Link>
      <h1>{t("Checkout")}</h1><p>{t("Use fictional delivery details for this demonstration.")}</p></header>
    {!lines.length ? <Panel><Empty title={t("No items to checkout")} /><div className="store-empty-actions"><Link to="/products" className="primary-link"><ShoppingBag size={15} />{t("Shop the catalog")}</Link></div></Panel>
      : <div className="store-checkout-grid">
        <form className="store-checkout-form" onSubmit={(event) => { event.preventDefault(); if (valid) place.mutate() }}>
          <Panel title={t("Delivery details")}>
            <div className="store-form-fields">
              <Field label={t("Recipient name")}><Input required minLength={2} maxLength={80} autoComplete="name" value={recipient} onChange={(event) => setRecipient(event.target.value)} /></Field>
              <Field label={t("Street address")}><Input required maxLength={250} autoComplete="street-address" value={address} onChange={(event) => setAddress(event.target.value)} /></Field>
              <Field label={t("City")}><Input required maxLength={250} autoComplete="address-level2" value={city} onChange={(event) => setCity(event.target.value)} /></Field>
            </div>
          </Panel>
          <Panel title={t("Payment simulation")}>
            <div className="store-form-fields">
              <p className="notice"><CreditCard size={18} />{t("Choose the simulated result. Payment information is never collected.")}</p>
              <fieldset className="store-payment"><legend>{t("Payment result")}</legend>
                <label><input type="radio" name="payment" checked={payment === 'approve'} onChange={() => setPayment('approve')} /> {t("Approve simulated payment")}</label>
                <label><input type="radio" name="payment" checked={payment === 'decline'} onChange={() => setPayment('decline')} /> {t("Decline simulated payment")}</label>
              </fieldset>
              {place.error && <p className="store-error" role="alert">{place.error.message}</p>}
              {!valid && !queries.some((query) => query.isPending) && <p className="store-error">{t("Review availability in your cart before placing this order.")}</p>}
              <Button disabled={!valid || place.isPending} type="submit">{place.isPending ? t("Placing order…") : t("Place simulated order")} <ArrowRight size={17} /></Button>
            </div>
          </Panel>
        </form>
        <PurchaseSummary viaCheckout subtotal={subtotal} valid={valid} />
      </div>}
  </>
}

export function ReceiptPage() {
  const { orderId = '' } = useParams()
  const presentation = usePresentation()
  const order = useApi<DemoOrder>(`/shop/orders/${encodeURIComponent(orderId)}`, { poll: 5000 })
  return <>
    <header className="store-page-head"><Link className="text-link" to="/account"><ArrowLeft size={15} /> {t("My account")}</Link>
      <h1>{order.data?.status === 'cancelled' ? t("Order cancelled") : t("Order details")}</h1>
      <p>{orderId}</p>
    </header>
    <DataState query={order} label={t("Loading order")}>{(data) => <>
      {data.status === 'completed' && <div className="notice"><CheckCircle2 size={18} />{t("Order placed with an approved simulated payment.")}</div>}
      <div className="store-checkout-grid">
        <Panel title={t("Order items")} description={date(data.created_at)} action={<OrderBadge status={data.status} />}>
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th scope="col">{t("Product")}</th><th scope="col" className="numeric">{t("Quantity")}</th><th scope="col" className="numeric">{t("Subtotal")}</th></tr></thead>
            <tbody>{data.items.map((line) => <tr key={line.product_id}>
              <td><div className="product-cell"><ProductImage className="table-photo" image={line.image ?? presentation.data?.[line.product_id]?.image} alt={presentation.data?.[line.product_id]?.name ?? line.name} />
                <div><Link className="row-primary" to={`/products/${line.product_id}`}>{presentation.data?.[line.product_id]?.name ?? line.name}</Link>
                <small>{localized(line.variant, '')}</small></div></div></td><td className="numeric">{line.quantity}</td>
              <td className="numeric">{currency(line.unit_price_minor * line.quantity / 100)}</td>
            </tr>)}</tbody>
          </table></div>
        </Panel>
        <Panel title={t("Order summary")} className="store-totals">
          <dl><div><dt>{t("Total")}</dt><dd>{currency(data.total_minor / 100)}</dd></div><div><dt>{t("Fulfillment")}</dt><dd>{titleCase(data.fulfillment)}</dd></div>
            <div><dt>{t("Delivery to")}</dt><dd>{data.recipient}<br />{data.address}<br />{data.city}</dd></div></dl>
          {!data.graph_synced && <p className="muted">{t("Purchase graph update pending.")}</p>}
          <Link className="primary-link" to="/for-you">{t("Shop your recommendations")} <ArrowRight size={16} /></Link>
        </Panel>
      </div>
    </>}</DataState>
  </>
}
