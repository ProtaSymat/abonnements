import { type KeyboardEvent, useState } from 'react'
import { CYCLE_LABEL, fmtEUR, normalize } from './model'
import { type Preset, suggest } from './catalog'
import { Logo } from './Logo'

export function NameField({
  value,
  onChange,
  onPick,
  onFocus,
  enabled,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  onPick: (preset: Preset) => void
  enabled: boolean
  placeholder: string
  onFocus: () => void
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const items = enabled && open ? suggest(value).filter((p) => normalize(p.n) !== normalize(value)) : []
  const shown = items.length > 0

  const pick = (preset: Preset) => {
    onPick(preset)
    setOpen(false)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!shown) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((a) => (a + step + items.length) % items.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(items[Math.min(active, items.length - 1)])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div className="name-field grow">
      <input
        id="sub-name"
        role="combobox"
        aria-label="Nom de l'abonnement"
        aria-expanded={shown}
        aria-controls="suggestions"
        aria-autocomplete="list"
        aria-activedescendant={shown ? `suggestion-${Math.min(active, items.length - 1)}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onFocus={() => {
          setOpen(true)
          onFocus()
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {shown && (
        <ul className="suggestions" id="suggestions" role="listbox">
          {items.map((preset, k) => (
            <li
              key={preset.n}
              id={`suggestion-${k}`}
              role="option"
              aria-selected={k === active}
              className={k === active ? 'on' : ''}
              onPointerDown={(e) => {
                e.preventDefault()
                pick(preset)
              }}
              onPointerEnter={() => setActive(k)}
            >
              <Logo name={preset.n} />
              <span className="suggestion-name">{preset.n}</span>
              <span className="suggestion-price">
                {fmtEUR(preset.p)}
                <small>/{CYCLE_LABEL[preset.c]}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
