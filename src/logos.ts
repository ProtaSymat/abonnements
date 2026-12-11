import { useEffect, useState } from 'react'
import { normalize } from './model'

const cache = new Map<string, Promise<string | null>>()

interface SearchResult {
  icon?: string
  score?: number
}

async function search(q: string): Promise<string | null> {
  const res = await fetch(`https://logoapi.sh/search?q=${encodeURIComponent(q)}`)
  if (!res.ok) throw new Error(String(res.status))
  const data: { results?: SearchResult[] } = await res.json()
  const hit = data.results?.find((r) => (r.score ?? 0) >= 60 && r.icon)
  return hit?.icon ?? null
}

export function findLogo(name: string): Promise<string | null> {
  const key = normalize(name)
  if (!key) return Promise.resolve(null)
  let pending = cache.get(key)
  if (!pending) {
    pending = (async () => {
      const full = await search(key)
      if (full) return full
      const first = key.split(' ')[0]
      return first !== key && first.length >= 3 ? search(first) : null
    })().catch(() => {
      cache.delete(key)
      return null
    })
    cache.set(key, pending)
  }
  return pending
}

export function useLogo(name: string): string | null {
  const [found, setFound] = useState<{ name: string; url: string | null } | null>(null)
  useEffect(() => {
    let alive = true
    findLogo(name).then((url) => alive && setFound({ name, url }))
    return () => {
      alive = false
    }
  }, [name])
  return found?.name === name ? found.url : null
}
