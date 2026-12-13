import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataState, Empty, Field, OrderBadge, Panel } from '@/components/shared'
import { apiRequest, useApi } from '@/lib/api'
import { currency, date, titleCase } from '@/lib/format'
import { useSession, useSignOut } from './use-session'
import type { Account, OrderHistory } from './types'

function Profile({ account }: { account: Account }) {
  const [name, setName] = useState(account.name)
  const cache = useQueryClient()
  const update = useMutation({
    mutationFn: () => apiRequest<Account>('/shop/account', { method: 'PATCH', body: JSON.stringify({ name }) }),
    onSuccess: (value) => cache.setQueryData(['/auth/me'], value),
  })
  return <Panel title="Profile">
    <form className="store-form-fields" onSubmit={(event) => { event.preventDefault(); update.mutate() }}>
      <Field label="Name"><Input required maxLength={80} minLength={2} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label="Email"><Input type="email" value={account.email} readOnly /></Field>
      {update.error && <p role="alert" className="store-error">{update.error.message}</p>}
      {update.isSuccess && <p role="status">Your profile was saved.</p>}
      <Button type="submit" disabled={update.isPending || name.trim() === account.name}>Save profile</Button>
    </form>
  </Panel>
}

export function AccountPage() {
  const session = useSession()
  const logout = useSignOut()
  const history = useApi<OrderHistory>('/shop/orders')
  return <>
    <header className="store-page-head account-head"><div><h1>My account</h1><p>{session.data?.name}</p></div>
      <Button variant="outline" disabled={logout.isPending} onClick={() => logout.mutate()}><LogOut size={16} /> Sign out</Button></header>
    {logout.error && <p className="store-error" role="alert">{logout.error.message}</p>}
    <div className="store-account-grid">
      {session.data && <Profile key={session.data.account_id} account={session.data} />}
      <div className="stack">
        <Panel title="Purchase history" description="Orders placed at the demonstration storefront" action={<Link className="text-link" to="/for-you">For you <ArrowUpRight size={14} /></Link>}>
          <DataState query={history} label="Loading purchase history">{(data) => data.demo.length ?
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col" className="numeric">Total</th></tr></thead>
              <tbody>{data.demo.map((order) => <tr key={order.order_id}>
                <td><Link className="row-primary" to={`/account/orders/${order.order_id}`}>{order.order_id}</Link></td>
                <td>{date(order.created_at)}</td><td><OrderBadge status={order.status} /><small>{titleCase(order.fulfillment)}</small></td>
                <td className="numeric">{currency(order.total_minor / 100)}</td>
              </tr>)}</tbody>
            </table></div> : <Empty title="You haven’t placed an order yet" description="Completed checkout receipts will appear here." />}</DataState>
        </Panel>
        {history.data && history.data.academic.length > 0 && <Panel title="Linked synthetic history" description="Purchase history for the academic demo profile">
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col" className="numeric">Total</th></tr></thead>
            <tbody>{history.data.academic.map((order) => <tr key={order.order_id}>
              <th scope="row">{order.order_id}</th><td>{date(order.created_at)}</td><td><OrderBadge status={order.status} /></td>
              <td className="numeric">{currency(order.total)}</td>
            </tr>)}</tbody>
          </table></div>
        </Panel>}
      </div>
    </div>
  </>
}
