import { type MouseEvent, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    const next = !dark
    const apply = () => {
      document.documentElement.dataset.theme = next ? 'dark' : 'light'
      flushSync(() => setDark(next))
    }
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply()
      return
    }
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX || box.left + box.width / 2
    const y = e.clientY || box.top + box.height / 2
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const transition = document.startViewTransition(apply)
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
  }

  return (
    <button
      className={`theme-toggle${dark ? ' is-dark' : ''}`}
      onClick={toggle}
      aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}
      title={dark ? 'Mode clair' : 'Mode sombre'}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <mask id="moon-cut">
          <rect width="24" height="24" fill="#fff" />
          <circle className="moon-bite" cx="17.5" cy="6.5" r="7.5" fill="#000" />
        </mask>
        <circle className="sun-core" cx="12" cy="12" r="9" mask="url(#moon-cut)" />
        <g className="sun-rays">
          {Array.from({ length: 8 }, (_, k) => (
            <line key={k} x1="12" y1="1.6" x2="12" y2="3.8" transform={`rotate(${k * 45} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  )
}

export function AccountPill({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>(undefined)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (editing) input.current?.focus()
  }, [editing])

  if (editing || !value) {
    const commit = () => {
      onChange(draft.trim())
      setEditing(false)
    }
    return (
      <label className="pill">
        <i className="pill-dot" />
        <input
          ref={input}
          value={draft}
          placeholder="Votre prénom"
          size={Math.max(draft.length, 12)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') {
              setDraft(value)
              setEditing(false)
            }
          }}
        />
      </label>
    )
  }

  return (
    <button
      className={`pill${copied ? ' copied' : ''}`}
      title="double-clic pour modifier le prénom"
      onClick={async () => {
        await navigator.clipboard.writeText(location.href)
        setCopied(true)
        clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setCopied(false), 1600)
      }}
      onDoubleClick={() => {
        setDraft(value)
        setEditing(true)
      }}
    >
      <span className="pill-tab">{copied ? 'lien copié !' : 'cliquer pour copier !'}</span>
      <i className="pill-dot" />
      <span className="pill-name">{value}</span>
    </button>
  )
}
