import { useState } from 'react'
import { useLogo } from './logos'

export function Logo({ name, className = 'logo' }: { name: string; className?: string }) {
  const url = useLogo(name)
  const [broken, setBroken] = useState<string | null>(null)
  if (!url || broken === url) return null
  return <img className={className} src={url} alt="" loading="lazy" decoding="async" onError={() => setBroken(url)} />
}
