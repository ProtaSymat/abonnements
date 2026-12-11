import { useMemo } from 'react'
import { type Sub, colorOf, fmtDate, fmtEUR, fmtMonth, myPart, pastPayments, priceAt, shareOf } from './model'
import { Logo } from './Logo'

export function Payments({ subs, now }: { subs: Sub[]; now: string }) {
  const months = useMemo(() => {
    const all = subs.flatMap((sub, i) =>
      pastPayments(sub, now).map((date) => ({ date, sub, i, amount: myPart(sub, date) })),
    )
    all.sort((a, b) => b.date.localeCompare(a.date) || a.sub.n.localeCompare(b.sub.n))
    const groups = new Map<string, typeof all>()
    for (const p of all) {
      const key = p.date.slice(0, 7)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(p)
    }
    return [...groups.entries()]
  }, [subs, now])

  const total = months.reduce((t, [, ps]) => t + ps.reduce((u, p) => u + p.amount, 0), 0)

  if (months.length === 0)
    return (
      <div className="history-body">
        <p className="empty">Aucun prélèvement passé.</p>
      </div>
    )

  return (
    <div className="history-body payments">
      <p className="grand-total">{fmtEUR(total)} dépensés au total</p>
      {months.map(([month, ps]) => (
        <div key={month} className="month">
          <div className="month-head">
            <span>{fmtMonth(month)}</span>
            <span>{fmtEUR(ps.reduce((t, p) => t + p.amount, 0))}</span>
          </div>
          <ul>
            {ps.map((p) => (
              <li key={`${p.i}-${p.date}`}>
                <span className="pay-date">{fmtDate(p.date)}</span>
                <span className="pay-name">
                  <i className="dot" style={{ background: colorOf(p.sub, p.i) }} />
                  <Logo name={p.sub.n} />
                  {p.sub.n}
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
