import { useSyncExternalStore } from 'react'

export type Theme = 'system' | 'light' | 'dark'

const key = 'smartcommerce-theme'
const systemScheme = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()
const stored = document.documentElement.dataset.theme
let theme: Theme = stored === 'light' || stored === 'dark' ? stored : 'system'

function applyTheme() {
  const root = document.documentElement
  root.dataset.theme = theme
  root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && systemScheme.matches))
}

systemScheme.addEventListener('change', applyTheme)
window.addEventListener('storage', (event) => {
  if (event.key !== key && event.key !== null) return
  theme = event.newValue === 'dark' || event.newValue === 'light' ? event.newValue : 'system'
  applyTheme()
  listeners.forEach((listener) => listener())
})

export function setTheme(next: Theme) {
  theme = next
  applyTheme()
  try {
    localStorage.setItem(key, next)
  } catch {
    // Theme selection remains available when the browser disables storage.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useTheme() {
  return useSyncExternalStore(subscribe, () => theme)
}
