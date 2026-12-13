const integers = new Intl.NumberFormat('en-GB')
const decimals = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
const compactFormatter = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 })
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })

export const number = (value: number) => integers.format(value)
export const currency = (value: number) => `${decimals.format(value)} MAD`
export const compact = (value: number) => compactFormatter.format(value)
export const date = (value: string | null) => value ? day.format(new Date(value)) : '—'
export const monthName = (value: string) => month.format(new Date(`${value}-01T00:00:00Z`))
export const percent = (value: number) => `${(value * 100).toFixed(2)}%`
export const titleCase = (value: string) => value.replaceAll('_', ' ').replace(/^./, (first) => first.toUpperCase())

export function propertyValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (Array.isArray(value)) return value.map(propertyValue).join(', ')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
