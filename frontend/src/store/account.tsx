import { t } from '@/lib/i18n'
import { LanguageSelector } from '@/components/language'
import { ThemeSelector } from '@/theme/selector'
import { StoreBreadcrumbs } from './layout'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Field, OrderBadge, Panel } from '@/components/shared'
import { apiRequest, useApi } from '@/lib/api'
import { currency, date, titleCase } from '@/lib/format'
import { ProductImage } from './images'
import { usePresentation } from './presentation'
import { useSession, useSignOut } from './use-session'
import type { Account, OrderHistory } from './types'

function Profile({ account }: { account: Account }) {
  const [name, setName] = useState(account.name)
  const cache = useQueryClient()
  const update = useMutation({
    mutationFn: () => apiRequest<Account>('/shop/account', { method: 'PATCH', body: JSON.stringify({ name }) }),
    onSuccess: (value) => cache.setQueryData(['/auth/me'], value),
  })
  return <Panel title={t("Profile")}>
    <form className="store-form-fields" onSubmit={(event) => { event.preventDefault(); update.mutate() }}>
      <Field label={t("Name")}><Input required maxLength={80} minLength={2} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label={t("Email")}><Input type="email" value={account.email} readOnly /></Field>
      {update.error && <p role="alert" className="store-error">{update.error.message}</p>}
      {update.isSuccess && <p role="status">{t("Your profile was saved.")}</p>}
      <Button type="submit" disabled={update.isPending || name.trim() === account.name}>{t("Save profile")}</Button>
    </form>
  </Panel>
}

export function AccountPage() {
  const session = useSession()
  const logout = useSignOut()
  const products = usePresentation()
  const history = useApi<OrderHistory>('/shop/orders')
  return <>
    <StoreBreadcrumbs current={t('My account')} />
    <header className="store-page-head account-head"><div><h1>{t("My account")}</h1><p>{session.data?.name}</p></div>
      <Button variant="outline" disabled={logout.isPending} onClick={() => logout.mutate()}><LogOut size={16} /> {t("Sign out")}</Button></header>
    {logout.error && <p className="store-error" role="alert">{logout.error.message}</p>}
    <div className="store-account-grid">
      <div className="stack">
        {session.data && <Profile key={session.data.account_id} account={session.data} />}
        <Panel title={t('Preferences')}>
          <div className="preference-rows">
            <div><span>{t('Language')}</span><LanguageSelector /></div>
            <div><span>{t('Appearance')}</span><ThemeSelector withLabel /></div>
          </div>
        </Panel>
      </div>
      <div className="stack" id="purchase-history">
        <Panel title={t("Purchase history")} description={t("Orders placed at the demonstration storefront")} action={<Link className="text-link" to="/for-you">{t("For you")} <ArrowUpRight size={14} /></Link>}>
          <DataState query={history} label={t("Loading purchase history")}>{(data) => data.demo.length ?
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th scope="col">{t("Order")}</th><th scope="col">{t("Date")}</th><th scope="col">{t("Status")}</th><th scope="col" className="numeric">{t("Total")}</th></tr></thead>
              <tbody>{data.demo.map((order) => <tr key={order.order_id}>
                <td><Link className="row-primary" to={`/account/orders/${order.order_id}`}>{order.order_id}</Link><div className="order-items-preview">{order.items.slice(0, 3).map((item) =>
                  <ProductImage key={item.product_id} className="table-photo" image={item.image ?? products.data?.[item.product_id]?.image} alt={products.data?.[item.product_id]?.name ?? item.name} />)}</div></td>
                <td>{date(order.created_at)}</td><td><OrderBadge status={order.status} /><small>{titleCase(order.fulfillment)}</small></td>
                <td className="numeric">{currency(order.total_minor / 100)}</td>
              </tr>)}</tbody>
            </table></div> : <Empty title={t("You haven’t placed an order yet")} description={t("Completed checkout receipts will appear here.")} />}</DataState>
        </Panel>
        {history.data && history.data.academic.length > 0 && <Panel title={t("Linked synthetic history")} description={t("Purchase history for the academic demo profile")}>
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th scope="col">{t("Order")}</th><th scope="col">{t("Date")}</th><th scope="col">{t("Status")}</th><th scope="col" className="numeric">{t("Total")}</th></tr></thead>
            <tbody>{history.data.academic.map((order) => <tr key={order.order_id}>
              <th scope="row">{order.order_id}<div className="order-items-preview">{order.items.slice(0, 3).map((item) =>
                <ProductImage key={item.product_id} className="table-photo" image={products.data?.[item.product_id]?.image} alt={products.data?.[item.product_id]?.name ?? item.product_id} />)}</div></th><td>{date(order.created_at)}</td><td><OrderBadge status={order.status} /></td>
              <td className="numeric">{currency(order.total)}</td>
            </tr>)}</tbody>
          </table></div>
        </Panel>}
      </div>
    </div>
  </>
}
