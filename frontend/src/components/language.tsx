import { Globe2 } from 'lucide-react'
import { setLanguage, t, useLanguage } from '@/lib/i18n'

export function LanguageSelector() {
  const language = useLanguage()
  return <label className="locale-control">
    <Globe2 size={16} aria-hidden="true" />
    <span className="sr-only">{t('Language')}</span>
    <select value={language} onChange={(event) => setLanguage(event.target.value === 'fr' ? 'fr' : 'en')}>
      <option value="en" lang="en">EN</option>
      <option value="fr" lang="fr">FR</option>
    </select>
  </label>
}
