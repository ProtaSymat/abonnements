import { useEffect, useRef, useState } from 'react'
import {
  CYCLE_LABEL,
  type Sub,
  addDays,
  colorOf,
  daysBetween,
  fmtDate,
  fmtEUR,
  fmtIn,
  fmtShort,
  nextPayment,
  paidSoFar,
  parsePrice,
  perMonthFull,
  priceAt,
  priceChanges,
  priceInput,
  shareOf,
  statusOf,
  withPrice,
} from './model'
import { Logo } from './Logo'

export function SubRow({
  sub,
  index,
  now,
  editing,
  onEdit,
  onReplace,
  onDelete,
}: {
  sub: Sub
  index: number
  now: string
  editing: boolean
  onEdit: () => void
  onReplace: (next: Sub) => void
  onDelete: () => void
}) {
  const [priceDraft, setPriceDraft] = useState<string | null>(null)
  const [stopDate, setStopDate] = useState<string | null>(null)
  const priceRef = useRef<HTMLInputElement>(null)

  const editingPrice = priceDraft !== null
  useEffect(() => {
    if (!editingPrice) return
    priceRef.current?.focus()
    priceRef.current?.select()
  }, [editingPrice])

  const status = statusOf(sub, now)
  const next = status === 'stopped' ? null : nextPayment(sub, now)
  const { last, next: upcoming } = priceChanges(sub, now)
  const current = priceAt(sub, now)
  const parts = shareOf(sub)

  const commitPrice = () => {
    if (priceDraft === null) return
    const price = parsePrice(priceDraft)
    setPriceDraft(null)
    if (price !== null && price !== current) onReplace(withPrice(sub, price, now))
  }

  const commitStop = () => {
    if (!stopDate) return
    onReplace({ ...sub, e: stopDate < sub.s ? sub.s : stopDate })
    setStopDate(null)
  }

  return (
    <li className={`${status}${editing ? ' editing' : ''}`}>
      <div className="sub-main">
        <span className="sub-name">
          <i className="dot" style={{ background: colorOf(sub, index) }} />
          <Logo name={sub.n} />
          {sub.n}
          {status === 'trial' && <span className="tag trial">essai gratuit</span>}
          {sub.g && <span className="tag">{sub.g}</span>}
        </span>
        {status === 'trial' && (
          <span className="sub-next warn">
            fin de l'essai {fmtIn(daysBetween(now, sub.s))} ({fmtShort(sub.s)}) · résilie avant si tu ne le gardes pas
          </span>
        )}
        {next && status !== 'trial' && (
          <span className="sub-next">
            {status === 'future' ? 'commence' : 'prochain'} : {fmtShort(next)} · {fmtIn(daysBetween(now, next))}
          </span>
        )}
        <span className="sub-meta">
          {status === 'trial' || status === 'future' ? `à partir du ${fmtDate(sub.s)}` : `depuis le ${fmtDate(sub.s)}`}
          {sub.e && ` · arrêté le ${fmtDate(sub.e)}`}
          {status !== 'trial' && status !== 'future' && ` · ${fmtEUR(paidSoFar(sub, now))} payés${parts > 1 ? ' (ta part)' : ''}`}
        </span>
        {last && (
          <span className="sub-meta">
            {current >= last.before ? '↗' : '↘'} avant {fmtEUR(last.before)}, jusqu'au {fmtDate(addDays(last.date, -1))}
          </span>
        )}
        {upcoming && (
          <span className="sub-meta">
            → passe à {fmtEUR(upcoming.price)} le {fmtDate(upcoming.date)}
          </span>
        )}
      </div>

      <span className="sub-price">
        {priceDraft === null ? (
          <button
            className="price-btn"
            onClick={() => setPriceDraft(priceInput(current))}
            title="Cliquer pour changer le prix (à partir d'aujourd'hui)"
          >
            {fmtEUR(current)}
            <small>/{CYCLE_LABEL[sub.c]}</small>
          </button>
        ) : (
          <input
            ref={priceRef}
            className="price-inline"
            aria-label={`Nouveau prix de ${sub.n}`}
            inputMode="decimal"
            value={priceDraft}
            onChange={(e) => setPriceDraft(e.target.value)}
            onBlur={commitPrice}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPrice()
              if (e.key === 'Escape') {
                e.stopPropagation()
                setPriceDraft(null)
              }
            }}
          />
        )}
        {sub.c !== 'm' && <span className="sub-equiv">≈ {fmtEUR(perMonthFull(sub, now))}/mois</span>}
        {parts > 1 && (
          <span className="sub-equiv">
            à {parts} · ta part {fmtEUR(current / parts)}
          </span>
        )}
      </span>

      <span className="sub-actions">
        {stopDate !== null ? (
          <span className="stop-form">
            <input
              type="date"
              aria-label={`Date de résiliation de ${sub.n}`}
              min={sub.s}
              value={stopDate}
              onChange={(e) => setStopDate(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitStop()
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setStopDate(null)
                }
              }}
            />
            <button className="strong" onClick={commitStop}>
              résilier
            </button>
            <button onClick={() => setStopDate(null)} aria-label="Annuler la résiliation">
              annuler
            </button>
          </span>
        ) : (
          <>
            <button onClick={onEdit}>modifier</button>
            {sub.e ? (
              <button
                onClick={() => {
                  const revived = { ...sub }
                  delete revived.e
                  onReplace(revived)
                }}
              >
                réactiver
              </button>
            ) : (
              <button onClick={() => setStopDate(now < sub.s ? sub.s : now)} title="Choisir la date de résiliation">
                résilier
              </button>
            )}
            <button aria-label={`Supprimer ${sub.n}`} onClick={onDelete}>
              ✕
            </button>
          </>
        )}
      </span>
    </li>
  )
}
