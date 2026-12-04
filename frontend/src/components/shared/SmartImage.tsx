import { useState } from 'react'
import type { ImgHTMLAttributes } from 'react'

export function SmartImage({
  src,
  alt,
  className = '',
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const isFallback = failedSrc === src
  const resolvedSrc = isFallback
    ? `https://placehold.co/600x450/EFE8D8/1E5F54?text=${encodeURIComponent(alt || 'NutriCare')}`
    : src

  return (
    <img
      {...props}
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={() => setFailedSrc(src)}
    />
  )
}
