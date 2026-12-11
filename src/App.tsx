import { useEffect, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { type State, type Sub, colorOf, isActive, monthly, readHash, today, writeHash } from './model'
import { type Period, type Slice, Pie } from './Pie'
import { AccountPill, ThemeToggle } from './Top'
import { SubsList } from './SubsList'
import { Upcoming } from './Upcoming'
import { Payments } from './Payments'

type Tab = 'abonnements' | 'à venir' | 'paiements'
const TABS: Tab[] = ['abonnements', 'à venir', 'paiements']

export default function App() {
  const [state, setState] = useState<State>(readHash)
  const [period, setPeriod] = useState<Period>('mois')
  const [tab, setTab] = useState<Tab>('abonnements')
  const [cat, setCat] = useState<string | null>(null)
  const [removed, setRemoved] = useState<{ sub: Sub; index: number } | null>(null)
  const undoTimer = useRef<number>(undefined)

  useEffect(() => writeHash(state), [state])
  useEffect(() => {
    const onHash = () => setState(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => () => clearTimeout(undoTimer.current), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      setTab('abonnements')
      requestAnimationFrame(() => document.getElementById('sub-name')?.focus())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const now = today()
  const usesCategories = state.s.some((s) => s.g)
  const activeCat = cat !== null && usesCategories && state.s.some((s) => (s.g ?? '') === cat) ? cat : null
  const active = state.s.filter((s) => isActive(s, now))
  const perMonth = active.reduce((t, s) => t + monthly(s, now), 0)
  const slices: Slice[] = state.s
    .map((sub, i) => ({ sub, i }))
    .filter(({ sub }) => isActive(sub, now) && monthly(sub, now) > 0)
    .map(({ sub, i }) => ({
      key: String(sub.o ?? i),
      label: sub.n,
      value: monthly(sub, now),
      color: colorOf(sub, i),
      muted: activeCat !== null && (sub.g ?? '') !== activeCat,
    }))

  const updateSubs = (fn: (subs: Sub[]) => Sub[]) => setState((st) => ({ ...st, s: fn(st.s) }))

  const remove = (index: number) => {
    const sub = state.s[index]
    if (!sub) return
    updateSubs((list) => list.filter((_, j) => j !== index))
    setRemoved({ sub, index })
    clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => setRemoved(null), 6000)
  }

  const undo = () => {
    if (!removed) return
    const { sub, index } = removed
    updateSubs((list) => [...list.slice(0, index), sub, ...list.slice(index)])
    setRemoved(null)
    clearTimeout(undoTimer.current)
  }

  return (
    <main className="page">
      <section className="history">
        <h1>historique</h1>
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
          {removed && (
            <div className="toast" role="status" key={`${removed.index}-${removed.sub.n}`}>
              <span>« {removed.sub.n} » supprimé</span>
              <button onClick={undo}>annuler</button>
            </div>
          )}
        </nav>
        {tab === 'abonnements' && (
          <SubsList
            subs={state.s}
            now={now}
            cat={activeCat}
            setCat={setCat}
            update={updateSubs}
            onDelete={remove}
          />
        )}
        {tab === 'à venir' && <Upcoming subs={state.s} now={now} />}
        {tab === 'paiements' && <Payments subs={state.s} now={now} />}

      </section>

      <aside className="side">
        <header className="top">
          <AccountPill value={state.a} onChange={(a) => setState((st) => ({ ...st, a }))} />
          <ThemeToggle />
        </header>
        <div className="pie-wrap">
          <Pie
            slices={slices}
            total={perMonth}
            factor={period === 'mois' ? 1 : 12}
            period={period}
            count={active.length}
            onToggle={() => setPeriod((p) => (p === 'mois' ? 'an' : 'mois'))}
          />
        </div>
      </aside>

      <footer className="foot">
        <a href="https://mathysgirault.fr" target="_blank" rel="noopener">
          mathysgirault.fr
        </a>
      </footer>
      <Analytics />
    </main>
  )
}
