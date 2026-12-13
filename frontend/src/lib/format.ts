import { getLanguage, t } from './i18n'

const locales = { en: 'en-GB', fr: 'fr-FR' }
const locale = () => locales[getLanguage()]
const format = (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale(), options).format(value)
const dateFormat = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' })

export const number = (value: number) => format(value)
export const decimal = (value: number, digits = 2) => format(value, { minimumFractionDigits: digits, maximumFractionDigits: digits })
export const currency = (value: number) => `${format(value, { maximumFractionDigits: 2 })} MAD`
export const compact = (value: number) => format(value, { notation: 'compact', maximumFractionDigits: 1 })
export const date = (value: string | null) => value ? dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—'
export const dateTime = (value: string | number) => dateFormat({ dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
export const monthName = (value: string) => dateFormat({ month: 'short' }).format(new Date(`${value}-01T00:00:00Z`))
export const percent = (value: number, digits = 2) => format(value, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits })
export const titleCase = (value: string) => t(value.replaceAll('_', ' ').replace(/^./, (first) => first.toUpperCase()))

export function propertyValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (Array.isArray(value)) return value.map(propertyValue).join(', ')
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'number') return number(value)
  return t(String(value))
}
