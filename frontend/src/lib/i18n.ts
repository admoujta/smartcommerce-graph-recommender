import i18next from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import french from '@/locales/fr.json'

export type Language = 'en' | 'fr'

const key = 'smartcommerce-language'
const stored = localStorage.getItem(key)
const initial: Language = stored === 'fr' || (!stored && navigator.language.toLowerCase().startsWith('fr')) ? 'fr' : 'en'

void i18next.use(initReactI18next).init({
  lng: initial,
  supportedLngs: ['en', 'fr'],
  fallbackLng: 'en',
  initAsync: false,
  resources: { en: { translation: {} }, fr: { translation: french } },
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
})

document.documentElement.lang = initial
i18next.on('languageChanged', (language) => {
  document.documentElement.lang = language
  localStorage.setItem(key, language)
  document.querySelectorAll('input,select,textarea').forEach((element) => {
    if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) element.setCustomValidity('')
  })
})

export const t = (message: string, values?: Record<string, string | number>) => i18next.t(message, values ?? {})
export const getLanguage = (): Language => i18next.language === 'fr' ? 'fr' : 'en'
export const setLanguage = (language: Language) => void i18next.changeLanguage(language)
export const localized = <T,>(value: Partial<Record<Language, T>> | undefined, fallback: T): T =>
  value?.[getLanguage()] ?? value?.en ?? fallback

export function useLanguage(): Language {
  useTranslation()
  return getLanguage()
}
