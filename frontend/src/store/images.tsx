import { useState } from 'react'
import { Box } from 'lucide-react'
import { t } from '@/lib/i18n'

export function ProductImage({ image, alt, className, eager = false }: {
  image?: string | null; alt: string; className?: string; eager?: boolean
}) {
  const [failed, setFailed] = useState<string>()
  return <span className={`product-photo${className ? ` ${className}` : ''}`}>
    {image && image !== failed
      ? <img src={image} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(image)} />
      : <span className="photo-fallback" role="img" aria-label={t('Product image unavailable')}><Box size={31} strokeWidth={1.3} /></span>}
  </span>
}

export function BrandLogo({ name, logo }: { name: string; logo?: string | null }) {
  const [unavailable, setUnavailable] = useState(false)
  return <span className="brand-symbol" aria-hidden="true">
    {logo && !unavailable ? <img src={logo} alt="" loading="lazy" onError={() => setUnavailable(true)} /> : <span>{name}</span>}
  </span>
}
