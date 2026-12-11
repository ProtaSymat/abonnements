import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from 'lz-string'

export type Cycle = 'm' | 'y' | 'w'

export interface Sub {
  n: string
  p: number
  c: Cycle
  s: string
  e?: string
  h?: [string, number][]
  k?: number
  g?: string
  o?: number
  t?: 1
}

export interface State {
  a: string
  s: Sub[]
}

export const EMPTY: State = { a: '', s: [] }

export const CYCLE_LABEL: Record<Cycle, string> = {
  m: 'mois',
  y: 'an',
  w: 'semaine',
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const isDate = (v: unknown): v is string => typeof v === 'string' && DATE_RE.test(v)
const isCents = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

function isSub(x: unknown): x is Sub {
  if (!x || typeof x !== 'object') return false
  const o = x as Record<string, unknown>
  return (
    typeof o.n === 'string' &&
    isCents(o.p) &&
    (o.c === 'm' || o.c === 'y' || o.c === 'w') &&
    isDate(o.s) &&
    (o.e === undefined || isDate(o.e)) &&
    (o.h === undefined ||
      (Array.isArray(o.h) &&
        o.h.every((c) => Array.isArray(c) && c.length === 2 && isDate(c[0]) && isCents(c[1])))) &&
    (o.k === undefined || (Number.isInteger(o.k) && (o.k as number) >= 1)) &&
    (o.g === undefined || typeof o.g === 'string') &&
    (o.o === undefined || (Number.isInteger(o.o) && (o.o as number) >= 0)) &&
    (o.t === undefined || o.t === 1)
  )
}

export function readHash(): State {
  const raw = location.hash.slice(1)
  if (!raw) return EMPTY
  try {
    const json = decompressFromEncodedURIComponent(raw)
    const data = JSON.parse(json ?? '')
    return {
      a: typeof data?.a === 'string' ? data.a : '',
      s: Array.isArray(data?.s) ? withSlots(data.s.filter(isSub)) : [],
    }
  } catch {
    return EMPTY
  }
}

function withSlots(subs: Sub[]): Sub[] {
  return subs.map((sub, i) => (sub.o === undefined ? { ...sub, o: i } : sub))
}

export function freeSlot(subs: Sub[]): number {
  const used = new Set(subs.map((s) => s.o))
  let slot = 0
  while (used.has(slot)) slot++
  return slot
}

export function writeHash(state: State) {
  const empty = !state.a && state.s.length === 0
  const hash = empty ? '' : '#' + compressToEncodedURIComponent(JSON.stringify(state))
  if (hash === location.hash) return
  history.replaceState(null, '', location.pathname + location.search + hash)
}

export function today(): string {
  const d = new Date()
  return toISO(d.getFullYear(), d.getMonth(), d.getDate())
}

function toISO(y: number, m: number, d: number): string {
  const dt = new Date(y, m, d)
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${dt.getFullYear()}-${mm}-${dd}`
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return toISO(y, m - 1, d + days)
}

export function daysBetween(from: string, to: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(to) - utc(from)) / 86400000)
}

function daysInMonth(y: number, m: number) {
  return new Date(y, m + 1, 0).getDate()
}

function* occurrences(sub: Sub): Generator<string> {
  const [y, m, d] = sub.s.split('-').map(Number)
  for (let k = 0; k < 20000; k++) {
    let date: string
    if (sub.c === 'w') {
      date = toISO(y, m - 1, d + 7 * k)
    } else {
      const mi = m - 1 + (sub.c === 'y' ? 12 : 1) * k
      const yy = y + Math.floor(mi / 12)
      const mm = ((mi % 12) + 12) % 12
      date = toISO(yy, mm, Math.min(d, daysInMonth(yy, mm)))
    }
    if (sub.e && date >= sub.e) return
    yield date
  }
}

export function paymentDates(sub: Sub, from: string, until: string): string[] {
  const out: string[] = []
  for (const date of occurrences(sub)) {
    if (date > until) break
    if (date >= from) out.push(date)
  }
  return out
}

export function pastPayments(sub: Sub, until = today()): string[] {
  return paymentDates(sub, sub.s, until)
}

export function nextPayment(sub: Sub, from = today()): string | null {
  for (const date of occurrences(sub)) if (date >= from) return date
  return null
}

export function isActive(sub: Sub, on = today()) {
  return sub.s <= on && (!sub.e || sub.e > on)
}

export type Status = 'active' | 'trial' | 'future' | 'stopped'

export function statusOf(sub: Sub, on = today()): Status {
  if (sub.e && sub.e <= on) return 'stopped'
  if (sub.s > on) return sub.t ? 'trial' : 'future'
  return 'active'
}

export function perMonthFull(sub: Sub, on = today()): number {
  const price = priceAt(sub, on)
  if (sub.c === 'y') return price / 12
  if (sub.c === 'w') return (price * 52) / 12
  return price
}

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function priceAt(sub: Sub, date: string): number {
  let price = sub.p
  for (const [d, v] of sub.h ?? []) if (d <= date) price = v
  return price
}

export const shareOf = (sub: Sub) => (sub.k && sub.k > 1 ? sub.k : 1)

export const myPart = (sub: Sub, date: string) => priceAt(sub, date) / shareOf(sub)

export function monthly(sub: Sub, on = today()): number {
  const part = myPart(sub, on)
  if (sub.c === 'y') return part / 12
  if (sub.c === 'w') return (part * 52) / 12
  return part
}

export function paidSoFar(sub: Sub, until = today()): number {
  return pastPayments(sub, until).reduce((t, d) => t + myPart(sub, d), 0)
}

export function priceChanges(sub: Sub, on = today()) {
  const changes = sub.h ?? []
  let last: { date: string; before: number } | null = null
  let next: { date: string; price: number } | null = null
  let prev = sub.p
  for (const [d, v] of changes) {
    if (d <= on) {
      last = { date: d, before: prev }
    } else if (!next) {
      next = { date: d, price: v }
    }
    prev = v
  }
  return { last, next }
}

export function withPrice(sub: Sub, price: number, from: string): Sub {
  if (price === priceAt(sub, from) && !(sub.h ?? []).some(([d]) => d > from)) return sub
  if (from <= sub.s) {
    const fixed: Sub = { ...sub, p: price }
    delete fixed.h
    return fixed
  }
  const h = (sub.h ?? []).filter(([d]) => d < from)
  h.push([from, price])
  return { ...sub, h }
}

const VARIANTS = [
  (c: string) => c,
  (c: string) => `color-mix(in oklab, ${c} 65%, #fff)`,
  (c: string) => `color-mix(in oklab, ${c} 72%, #000)`,
  (c: string) => `color-mix(in oklab, ${c} 45%, #fff)`,
  (c: string) => `color-mix(in oklab, ${c} 52%, #000)`,
]

export function colorOf(sub: Sub, index: number) {
  const i = sub.o ?? index
  return VARIANTS[Math.floor(i / 8) % VARIANTS.length](`var(--s${i % 8})`)
}

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const fmtEUR = (cents: number) => eur.format(Math.round(cents) / 100)

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
const shortFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const fmtDate = (iso: string) => dateFmt.format(parse(iso))
export const fmtShort = (iso: string) => shortFmt.format(parse(iso))
export const fmtMonth = (isoMonth: string) => monthFmt.format(parse(isoMonth + '-01'))

export function fmtIn(days: number): string {
  if (days <= 0) return "aujourd'hui"
  if (days === 1) return 'demain'
  return `dans ${days} jours`
}

export function parsePrice(input: string): number | null {
  const v = Number(input.replace(/\s/g, '').replace(',', '.'))
  if (input.trim() === '' || !Number.isFinite(v) || v < 0) return null
  return Math.round(v * 100)
}

export const priceInput = (cents: number) => (cents / 100).toString().replace('.', ',')
