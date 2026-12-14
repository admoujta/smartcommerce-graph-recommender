import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { t } from '@/lib/i18n'
import { setTheme, useTheme, type Theme } from './preference'

const choices = {
  system: { label: 'System preference', icon: Monitor },
  light: { label: 'Light mode', icon: Sun },
  dark: { label: 'Dark mode', icon: Moon },
} as const

export function ThemeSelector({ withLabel = false }: { withLabel?: boolean }) {
  const theme = useTheme()
  const Icon = choices[theme].icon
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger className={`shell-control${withLabel ? ' labeled' : ''}`} title={t('Appearance')} aria-label={t('Appearance')}>
      <Icon size={17} />
      {withLabel && <span>{t(choices[theme].label)}</span>}
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content className="shell-menu" align="end" sideOffset={8}>
        <DropdownMenu.Label>{t('Appearance')}</DropdownMenu.Label>
        <DropdownMenu.RadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
          {(Object.entries(choices) as [Theme, typeof choices[Theme]][]).map(([value, option]) =>
            <DropdownMenu.RadioItem className="shell-menu-item" key={value} value={value}>
              <option.icon size={16} />{t(option.label)}
              <DropdownMenu.ItemIndicator className="menu-indicator"><Check size={15} /></DropdownMenu.ItemIndicator>
            </DropdownMenu.RadioItem>)}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
}
