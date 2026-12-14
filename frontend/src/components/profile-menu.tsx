import { Link } from 'react-router-dom'
import { LogIn, LogOut, Settings2, ShoppingBag, Sparkles, Store, UserRound } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { initials } from '@/lib/entities'
import { t } from '@/lib/i18n'
import { useSession, useSignOut } from '@/store/use-session'

export function ProfileMenu({ admin = false }: { admin?: boolean }) {
  const { data } = useSession()
  const logout = useSignOut()
  const actions = admin ? [
    { to: '/admin/settings', label: 'Account settings', icon: Settings2 },
    { to: '/', label: 'View Store', icon: Store },
  ] : data?.role === 'customer' ? [
    { to: '/account', label: 'My account', icon: UserRound },
    { to: '/account#purchase-history', label: 'Purchase history', icon: ShoppingBag },
    { to: '/for-you', label: 'For you', icon: Sparkles },
  ] : data?.role === 'admin' ? [
    { to: '/admin', label: 'Administration', icon: Settings2 },
  ] : [
    { to: '/sign-in', label: 'Sign in', icon: LogIn },
    { to: '/sign-in?mode=register', label: 'Create account', icon: UserRound },
  ]
  return <>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="shell-control" aria-label={t(admin ? 'Administrator profile' : 'My account')}>
        {data ? <span className="profile-avatar">{initials(data.name)}</span> : <UserRound size={19} />}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="shell-menu" align="end" sideOffset={8}>
          <DropdownMenu.Label>{data?.name ?? t('Account')}</DropdownMenu.Label>
          {actions.map(({ to, label, icon: Icon }) => <DropdownMenu.Item className="shell-menu-item" key={to} asChild>
            <Link to={to}><Icon size={16} />{t(label)}</Link>
          </DropdownMenu.Item>)}
          {data && <DropdownMenu.Item className="shell-menu-item" disabled={logout.isPending} onSelect={() => logout.mutate()}>
            <LogOut size={16} />{t('Sign out')}
          </DropdownMenu.Item>}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
    {logout.error && <div className="shell-alert" role="alert">{logout.error.message}</div>}
  </>
}
