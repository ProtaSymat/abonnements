import { useMemo } from 'react'
import {
  type Sub,
  addDays,
  colorOf,
  daysBetween,
  fmtEUR,
  fmtIn,
  fmtShort,
  myPart,
  paymentDates,
  priceAt,
  shareOf,
} from './model'
import { Logo } from './Logo'
import { downloadICS } from './ics'

const HORIZON = 30

export function Upcoming({ subs, now }: { subs: Sub[]; now: string }) {
  const days = useMemo(() => {
    const until = addDays(now, HORIZON)
    const all = subs.flatMap((sub, i) =>
      paymentDates(sub, now, until).map((date) => ({ date, sub, i, amount: myPart(sub, date) })),
    )
    all.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount)
    const groups = new Map<string, typeof all>()
    for (const p of all) {
      if (!groups.has(p.date)) groups.set(p.date, [])
      groups.get(p.date)!.push(p)
    }
    return [...groups.entries()]
  }, [subs, now])

  const total = days.reduce((t, [, ps]) => t + ps.reduce((u, p) => u + p.amount, 0), 0)
  const canExport = subs.some((s) => !s.e || s.e > now)

  return (
    <div className="history-body upcoming">
      <div className="upcoming-head">
        <p className="grand-total">
          {days.length ? `${fmtEUR(total)} à venir sur ${HORIZON} jours` : `Rien à payer dans les ${HORIZON} prochains jours.`}
        </p>
        {canExport && (
          <button className="link-btn" onClick={() => downloadICS(subs)} title="Fichier .ics avec un rappel la veille de chaque prélèvement">
            ajouter à mon agenda
          </button>
        )}
      </div>
      {days.map(([date, ps]) => (
        <div key={date} className="month">
          <div className="month-head">
            <span>
              {fmtIn(daysBetween(now, date))} <small>· {fmtShort(date)}</small>
            </span>
            <span>{fmtEUR(ps.reduce((t, p) => t + p.amount, 0))}</span>
          </div>
          <ul>
            {ps.map((p) => (
              <li key={p.i}>
                <span className="pay-name">
                  <i className="dot" style={{ background: colorOf(p.sub, p.i) }} />
                  <Logo name={p.sub.n} />
                  {p.sub.n}
                  {p.sub.t && p.date === p.sub.s && <span className="tag trial">fin d'essai</span>}
                </span>
                <span className="pay-amount">
                  {fmtEUR(p.amount)}
                  {shareOf(p.sub) > 1 && <small> sur {fmtEUR(priceAt(p.sub, p.date))}</small>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
