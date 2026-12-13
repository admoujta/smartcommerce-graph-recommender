import { useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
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
  if (query.isPending) return <Loading label="Checking your session" />
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />
  if (!query.data) return <Navigate to={role === 'admin' ? '/admin/sign-in' : '/sign-in'} state={{ returnTo: pathname + search }} replace />
  if (query.data.role !== role) return <Navigate to={role === 'admin' ? '/admin/sign-in' : '/admin'} state={{ returnTo: pathname + search }} replace />
  return <Outlet />
}

export function SignIn({ admin = false }: { admin?: boolean }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [feedback, setFeedback] = useState('')
  const cache = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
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
  return <section className="store-auth">
    <div className="store-auth-intro">
      {admin ? <LockKeyhole size={31} /> : <Waypoints size={31} />}
      <h1>{admin ? 'Admin sign-in' : registering ? 'Create your account' : 'Welcome back'}</h1>
      <p>{admin ? 'Sign in to manage the store and review the academic experiments.' : 'See your orders and recommendations based on your purchases.'}</p>
    </div>
    <form onSubmit={(event) => { event.preventDefault(); setFeedback(''); auth.mutate() }}>
      {registering && <Field label="Name"><Input autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Field>}
      <Field label="Email"><Input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></Field>
      <Field label="Password"><Input type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={10} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
      {feedback && <p className="store-error" role="alert">{feedback}</p>}
      <Button disabled={auth.isPending} type="submit">{auth.isPending ? 'Please wait…' : registering ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></Button>
    </form>
    {!admin && <button className="text-link" onClick={() => { setMode(registering ? 'login' : 'register'); setFeedback('') }}>
      {registering ? 'Already have an account? Sign in' : 'New to SmartCommerce? Create an account'}
    </button>}
  </section>
}
