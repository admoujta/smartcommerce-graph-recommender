import { t } from '@/lib/i18n'
import { AudioLines, BookOpen, Cable, CookingPot, Dumbbell, Footprints, Gamepad2, House, Laptop, Monitor, NotebookPen, Package, Shirt, Smartphone, Sparkles, Watch, Network } from 'lucide-react'
import { Link } from 'react-router-dom'
import { graphHref } from '@/lib/entities'
import type { SearchType } from '@/lib/types'

const categoryIcons = {
  CAT001: Laptop, CAT002: Smartphone, CAT003: Gamepad2, CAT004: AudioLines,
  CAT005: Monitor, CAT006: Shirt, CAT007: Footprints, CAT008: Dumbbell,
  CAT009: BookOpen, CAT010: House, CAT011: CookingPot, CAT012: Sparkles, CAT013: Cable, CAT014: NotebookPen, CAT015: Watch,
}
export function GraphLink({ type, id }: { type: SearchType; id: string }) {
  return <Link className="outline-link" to={graphHref(type, id)}><Network size={16} />{t("View in graph")}</Link>
}

export function ProductMark({ category, large = false }: { category: string; large?: boolean }) {
  const Icon = categoryIcons[category as keyof typeof categoryIcons] ?? Package
  return <span className={`product-mark${large ? ' large' : ''}`} aria-hidden="true"><Icon size={large ? 32 : 17} strokeWidth={1.7} /></span>
}
