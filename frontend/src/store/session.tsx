import { t } from '@/lib/i18n'
import { useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, LockKeyhole, Waypoints } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ErrorState, Field, Loading } from '@/components/shared'
import { apiRequest } from '@/lib/api'
import type { Account } from './types'
import { useSession } from './use-session'

export function RequireRole({ role }: { role: Account['role'] }) {
  const query = useSession()
  const { pathname, search } = useLocation()
  if (query.isPending) return <Loading label={t("Checking your session")} />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return <Navigate to={role === 'admin' ? '/admin/sign-in' : '/sign-in'} state={{ returnTo: pathname + search }} replace />
  if (query.data.role !== role) return <Navigate to={role === 'admin' ? '/admin/sign-in' : '/admin'} state={{ returnTo: pathname + search }} replace />
  return <Outlet />
}

export function SignIn({ admin = false }: { admin?: boolean }) {
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const mode = !admin && params.get('mode') === 'register' ? 'register' : 'login'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [feedback, setFeedback] = useState('')
  const cache = useQueryClient()
  const navigate = useNavigate()
  const auth = useMutation({
    mutationFn: () => apiRequest<Account>(`/auth/${mode}`, {
      method: 'POST', body: JSON.stringify(mode === 'register' ? { name, email, password } : { email, password }),
    }),
    onSuccess: async (account) => {
      await cache.cancelQueries()
      cache.removeQueries({ predicate: (query) => query.queryKey[0] !== '/auth/me' })
      cache.setQueryData(['/auth/me'], account)
      if (admin && account.role !== 'admin') {
        setFeedback('This is a customer account. Sign in with an administrator account to open the dashboard.')
        return
      }
      const next: unknown = location.state?.returnTo
      const valid = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') &&
        (account.role === 'admin' ? next.startsWith('/admin') : !next.startsWith('/admin'))
      navigate(valid ? next : account.role === 'admin' ? '/admin' : '/account', { replace: true })
    },
    onError: (error) => setFeedback(error.message),
  })
  const registering = mode === 'register'
  return <div className="auth-layout">
    <div className="auth-art" aria-hidden="true">
      <img src="/store/flagship-hero-small.webp" alt="" width={768} height={512} />
    </div>
    <section className="store-auth">
      <div className="store-auth-intro">
        {admin ? <LockKeyhole size={31} /> : <Waypoints size={31} />}
        <h1>{admin ? t("Admin sign-in") : registering ? t("Create your account") : t("Welcome back")}</h1>
        <p>{admin ? t("Sign in to manage the store and review the academic experiments.") : t("See your orders and recommendations based on your purchases.")}</p>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); setFeedback(''); auth.mutate() }}>
        {registering && <Field label={t("Name")}><Input autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Field>}
        <Field label={t("Email")}><Input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
        <Field label={t("Password")}><Input type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={10} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
        {feedback && <p className="store-error" role="alert">{t(feedback)}</p>}
        <Button disabled={auth.isPending} type="submit">{auth.isPending ? t("Please wait…") : registering ? t("Create account") : t("Sign in")} <ArrowRight size={17} /></Button>
      </form>
      {!admin && <button className="text-link" onClick={() => {
        setParams(registering ? {} : { mode: 'register' }, { replace: true, state: location.state })
        setFeedback('')
      }}>
        {registering ? t("Already have an account? Sign in") : t("New to SmartCommerce? Create an account")}
      </button>}
    </section>
  </div>
}
