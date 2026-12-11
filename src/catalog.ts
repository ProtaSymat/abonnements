import { type Cycle, normalize } from './model'

export interface Preset {
  n: string
  p: number
  c: Cycle
}

export const CATALOG: Preset[] = [
  { n: 'Netflix Standard', p: 1499, c: 'm' },
  { n: 'Netflix Standard avec pub', p: 799, c: 'm' },
  { n: 'Netflix Premium', p: 2199, c: 'm' },
  { n: 'Spotify Premium', p: 1214, c: 'm' },
  { n: 'Spotify Duo', p: 1635, c: 'm' },
  { n: 'Spotify Famille', p: 2016, c: 'm' },
  { n: 'Deezer Premium', p: 1299, c: 'm' },
  { n: 'Apple Music', p: 1099, c: 'm' },
  { n: 'YouTube Premium', p: 1299, c: 'm' },
  { n: 'Amazon Prime', p: 6990, c: 'y' },
  { n: 'Amazon Prime (mensuel)', p: 699, c: 'm' },
  { n: 'Disney+ Standard', p: 999, c: 'm' },
  { n: 'Disney+ Standard avec pub', p: 599, c: 'm' },
  { n: 'Disney+ Premium', p: 1399, c: 'm' },
  { n: 'Max', p: 999, c: 'm' },
  { n: 'Apple TV+', p: 999, c: 'm' },
  { n: 'Paramount+', p: 799, c: 'm' },
  { n: 'Crunchyroll', p: 699, c: 'm' },
  { n: 'Canal+', p: 2499, c: 'm' },
  { n: 'iCloud+ 50 Go', p: 99, c: 'm' },
  { n: 'iCloud+ 200 Go', p: 299, c: 'm' },
  { n: 'iCloud+ 2 To', p: 999, c: 'm' },
  { n: 'Google One 100 Go', p: 199, c: 'm' },
  { n: 'Google One 2 To', p: 999, c: 'm' },
  { n: 'Apple One', p: 1995, c: 'm' },
  { n: 'Microsoft 365 Personnel', p: 9900, c: 'y' },
  { n: 'Microsoft 365 Famille', p: 12900, c: 'y' },
  { n: 'Dropbox Plus', p: 1199, c: 'm' },
  { n: 'ChatGPT Plus', p: 2299, c: 'm' },
  { n: 'Audible', p: 995, c: 'm' },
  { n: 'Kindle Unlimited', p: 999, c: 'm' },
  { n: 'PlayStation Plus Essential', p: 7199, c: 'y' },
  { n: 'Nintendo Switch Online', p: 1999, c: 'y' },
  { n: 'Xbox Game Pass Ultimate', p: 2699, c: 'm' },
  { n: 'Basic-Fit Comfort', p: 2999, c: 'm' },
  { n: 'Free Mobile 2 €', p: 200, c: 'm' },
  { n: 'Free Mobile 5G', p: 1999, c: 'm' },
  { n: 'Uber One', p: 599, c: 'm' },
  { n: 'Duolingo Super', p: 8399, c: 'y' },
]

const INDEX = CATALOG.map((preset, rank) => ({ preset, rank, key: normalize(preset.n) }))

export function suggest(query: string, limit = 6): Preset[] {
  const q = normalize(query)
  if (!q) return []
  const words = q.split(' ')
  return INDEX.filter(({ key }) => words.every((w) => key.includes(w)))
    .sort((a, b) => Number(b.key.startsWith(q)) - Number(a.key.startsWith(q)) || a.rank - b.rank)
    .slice(0, limit)
    .map(({ preset }) => preset)
}
