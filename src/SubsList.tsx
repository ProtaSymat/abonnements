import { type FormEvent, type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from 'react'
import {
  type Cycle,
  fmtShort,
  type Status,
  type Sub,
  fmtEUR,
  freeSlot,
  isActive,
  monthly,
  parsePrice,
  priceAt,
  priceInput,
  shareOf,
  statusOf,
  today,
  withPrice,
} from './model'
import { NameField } from './NameField'
import { SubRow } from './SubRow'

interface Draft {
  n: string
  p: string
  c: Cycle
  s: string
  k: string
  g: string
  t: boolean
  from: string
}

const blankDraft = (): Draft => ({ n: '', p: '', c: 'm', s: today(), k: '1', g: '', t: false, from: today() })

const CYCLE_SHORT: Record<Cycle, string> = { m: 'mois', y: 'an', w: 'sem.' }

const openPicker = (e: MouseEvent<HTMLInputElement>) => {
  try {
    e.currentTarget.showPicker?.()
  } catch {
    e.currentTarget.focus()
  }
}

const ORDER: Record<Status, number> = { active: 0, trial: 1, future: 2, stopped: 3 }

export function SubsList({
  subs,
  now,
  cat,
  setCat,
  update,
  onDelete,
}: {
  subs: Sub[]
  now: string
  cat: string | null
  setCat: (cat: string | null) => void
  update: (fn: (subs: Sub[]) => Sub[]) => void
  onDelete: (index: number) => void
}) {
  const [draft, setDraft] = useState<Draft>(blankDraft)
  const [editing, setEditing] = useState<Sub | null>(null)
  const [showCat, setShowCat] = useState(false)
  const [open, setOpen] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const catRef = useRef<HTMLInputElement>(null)

  const editIdx = editing ? subs.indexOf(editing) : -1
  const current = editIdx >= 0 ? subs[editIdx] : null

  useEffect(() => {
    if (!current) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      setDraft(blankDraft())
      setEditing(null)
      setShowCat(false)
      ;(document.activeElement as HTMLElement | null)?.blur()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current])

  const categories = [...new Set(subs.map((s) => s.g).filter((g): g is string => !!g))].sort((a, b) =>
    a.localeCompare(b, 'fr'),
  )
  const hasUncategorized = categories.length > 0 && subs.some((s) => !s.g)
  const catTotal = (g: string) =>
    subs.filter((s) => (s.g ?? '') === g && isActive(s, now)).reduce((t, s) => t + monthly(s, now), 0)

  const rows = subs
    .map((sub, i) => ({ sub, i, order: ORDER[statusOf(sub, now)] }))
    .filter(({ sub }) => cat === null || (sub.g ?? '') === cat)
    .sort((a, b) => a.order - b.order || monthly(b.sub, now) - monthly(a.sub, now))

  const price = parsePrice(draft.p)
  const share = Math.max(1, Math.floor(Number(draft.k)) || 1)
  const valid = draft.n.trim() !== '' && price !== null && draft.s !== ''
  const priceChanged = current !== null && price !== null && price !== priceAt(current, now)

  const expanded = open || current !== null || draft.n !== ''

  useEffect(() => {
    if (!expanded) return
    const onDown = (e: PointerEvent) => {
      if (formRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [expanded])

  const reset = () => {
    setDraft(blankDraft())
    setEditing(null)
    setShowCat(false)
    setOpen(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid || price === null) return
    const fields: Partial<Sub> = {
      n: draft.n.trim(),
      c: draft.c,
      s: draft.s,
      k: share > 1 ? share : undefined,
      g: draft.g.trim() || undefined,
      t: draft.t ? 1 : undefined,
    }
    if (current) {
      const base = { ...current, ...fields } as Sub
      const next = priceChanged ? withPrice(base, price, draft.from || now) : base
      update((list) => list.map((x) => (x === current ? clean(next) : x)))
    } else {
      update((list) => [...list, clean({ ...fields, p: price, o: freeSlot(list) } as Sub)])
    }
    reset()
  }

  const startEdit = (sub: Sub) => {
    setEditing(sub)
    setShowCat(!!sub.g)
    setDraft({
      n: sub.n,
      p: priceInput(priceAt(sub, now)),
      c: sub.c,
      s: sub.s,
      k: String(shareOf(sub)),
      g: sub.g ?? '',
      t: !!sub.t,
      from: now,
    })
    requestAnimationFrame(() => document.getElementById('sub-name')?.focus())
  }

  const onFormKey = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Escape') return
    reset()
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  return (
    <>
      <div className="history-body">
        {categories.length > 0 && (
          <div className="cats" role="group" aria-label="Filtrer par catégorie">
            <button className={cat === null ? 'on' : ''} onClick={() => setCat(null)}>
              tout
            </button>
            {categories.map((g) => (
              <button key={g} className={cat === g ? 'on' : ''} onClick={() => setCat(cat === g ? null : g)}>
                {g} <small>{fmtEUR(catTotal(g))}</small>
              </button>
            ))}
            {hasUncategorized && (
              <button className={cat === '' ? 'on' : ''} onClick={() => setCat(cat === '' ? null : '')}>
                sans catégorie <small>{fmtEUR(catTotal(''))}</small>
              </button>
            )}
          </div>
        )}

        {rows.length === 0 && (
          <p className="empty">
            {subs.length === 0
              ? "Aucun abonnement pour l'instant. Ajoute le premier ci‑dessous."
              : 'Aucun abonnement dans cette catégorie.'}
          </p>
        )}

        <ul className="subs">
          {rows.map(({ sub, i }) => (
            <SubRow
              key={sub.o ?? i}
              sub={sub}
              index={i}
              now={now}
              editing={sub === current}
              onEdit={() => startEdit(sub)}
              onReplace={(next) => update((list) => list.map((x) => (x === sub ? clean(next) : x)))}
              onDelete={() => {
                if (sub === current) reset()
                onDelete(i)
              }}
            />
          ))}
        </ul>
      </div>

      <form ref={formRef} className={`add${expanded ? ' open' : ''}`} onSubmit={submit} onKeyDown={onFormKey}>
        <div className="add-card">
          <div className="add-main">
            <NameField
              value={draft.n}
              enabled={current === null}
              placeholder={expanded ? 'Netflix, Spotify…' : 'ajouter un abonnement'}
              onFocus={() => setOpen(true)}
              onChange={(n) => setDraft((d) => ({ ...d, n }))}
              onPick={(preset) => setDraft((d) => ({ ...d, n: preset.n, p: priceInput(preset.p), c: preset.c }))}
            />
            <div className="add-reveal">
              <label className="money">
                <input
                  aria-label="Prix en euros"
                  placeholder="0,00"
                  inputMode="decimal"
                  tabIndex={expanded ? 0 : -1}
                  value={draft.p}
                  onChange={(e) => setDraft({ ...draft, p: e.target.value })}
                />
                <span>€</span>
              </label>
              <div className="segmented" role="radiogroup" aria-label="Fréquence">
                {(['m', 'y', 'w'] as Cycle[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={draft.c === c}
                    tabIndex={expanded ? 0 : -1}
                    className={draft.c === c ? 'on' : ''}
                    onClick={() => setDraft({ ...draft, c })}
                  >
                    {CYCLE_SHORT[c]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="add-more">
            <div className="add-more-inner">
              <div className="chips">
                <label className="chip">
                  <span className="chip-label">{draft.t ? "fin d'essai" : 'début'}</span>
                  <strong>{draft.s === now ? "aujourd'hui" : draft.s ? fmtShort(draft.s) : '—'}</strong>
                  <input
                    type="date"
                    className="chip-date"
                    tabIndex={expanded ? 0 : -1}
                    value={draft.s}
                    onClick={openPicker}
                    onChange={(e) => setDraft({ ...draft, s: e.target.value })}
                  />
                </label>

                <span className="chip stepper">
                  <span className="chip-label">partagé</span>
                  <button
                    type="button"
                    aria-label="Une personne de moins"
                    tabIndex={expanded ? 0 : -1}
                    disabled={share <= 1}
                    onClick={() => setDraft({ ...draft, k: String(Math.max(1, share - 1)) })}
                  >
                    −
                  </button>
                  <strong aria-live="polite">{share === 1 ? 'non' : `à ${share}`}</strong>
                  <button
                    type="button"
                    aria-label="Une personne de plus"
                    tabIndex={expanded ? 0 : -1}
                    onClick={() => setDraft({ ...draft, k: String(Math.min(50, share + 1)) })}
                  >
                    +
                  </button>
                </span>

                <button
                  type="button"
                  className={`chip toggle${draft.t ? ' on' : ''}`}
                  aria-pressed={draft.t}
                  tabIndex={expanded ? 0 : -1}
                  onClick={() => setDraft({ ...draft, t: !draft.t })}
                >
                  essai gratuit
                </button>

                {showCat ? (
                  <label className="chip cat-chip">
                    <span className="chip-label">catégorie</span>
                    <input
                      ref={catRef}
                      list="categories"
                      placeholder="streaming…"
                      tabIndex={expanded ? 0 : -1}
                      value={draft.g}
                      onChange={(e) => setDraft({ ...draft, g: e.target.value })}
                    />
                    <datalist id="categories">
                      {categories.map((g) => (
                        <option key={g} value={g} />
                      ))}
                    </datalist>
                  </label>
                ) : (
                  <button
                    type="button"
                    className="chip ghost-chip"
                    tabIndex={expanded ? 0 : -1}
                    onClick={() => {
                      setShowCat(true)
                      requestAnimationFrame(() => catRef.current?.focus())
                    }}
                  >
                    + catégorie
                  </button>
                )}
              </div>

              {priceChanged && (
                <div className="price-from">
                  <label className="chip">
                    <span className="chip-label">nouveau prix dès</span>
                    <strong>{draft.from === now ? "aujourd'hui" : fmtShort(draft.from)}</strong>
                    <input
                      type="date"
                      className="chip-date"
                      value={draft.from}
                      onClick={openPicker}
                      onChange={(e) => setDraft({ ...draft, from: e.target.value })}
                    />
                  </label>
                  <p className="hint">
                    Les prélèvements d'avant gardent l'ancien prix. Pour corriger une erreur, choisis la date de début.
                  </p>
                </div>
              )}

              <div className="add-actions">
                {(current || draft.n) && (
                  <button type="button" className="ghost" tabIndex={expanded ? 0 : -1} onClick={reset}>
                    annuler
                  </button>
                )}
                <button type="submit" className="primary" tabIndex={expanded ? 0 : -1} disabled={!valid}>
                  {current ? 'enregistrer' : 'ajouter'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </>
  )
}

function clean(sub: Sub): Sub {
  const out = { ...sub }
  if (!out.k || out.k <= 1) delete out.k
  if (!out.g) delete out.g
  if (!out.e) delete out.e
  if (!out.t) delete out.t
  if (!out.h?.length) delete out.h
  return out
}
