import { type Sub, addDays, fmtEUR, nextPayment, shareOf, today } from './model'

const compact = (iso: string) => iso.replaceAll('-', '')

const escape = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

function fold(line: string): string {
  const bytes = new TextEncoder()
  if (bytes.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  for (const ch of line) {
    if (bytes.encode(current + ch).length > (parts.length ? 74 : 75)) {
      parts.push(current)
      current = ch
    } else {
      current += ch
    }
  }
  parts.push(current)
  return parts.join('\r\n ')
}

function rrule(sub: Sub, until?: string): string {
  const [, month, day] = sub.s.split('-').map(Number)
  let rule: string
  if (sub.c === 'w') {
    rule = 'FREQ=WEEKLY'
  } else if (sub.c === 'm') {
    rule =
      day <= 28
        ? `FREQ=MONTHLY;BYMONTHDAY=${day}`
        : `FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: day - 27 }, (_, k) => 28 + k).join(',')};BYSETPOS=-1`
  } else {
    rule =
      month === 2 && day === 29
        ? 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1'
        : `FREQ=YEARLY;BYMONTH=${month};BYMONTHDAY=${day}`
  }
  return until ? `${rule};UNTIL=${compact(until)}` : rule
}

function slug(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function buildICS(subs: Sub[], now = today()): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//abonnements//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Abonnements',
  ]

  for (const sub of subs) {
    if (sub.e && sub.e <= now) continue
    if (sub.t && sub.s > now) {
      const remind = addDays(sub.s, -1)
      lines.push(
        'BEGIN:VEVENT',
        `UID:${slug(sub.n)}-${compact(sub.s)}-essai@abonnements`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compact(remind)}`,
        `DTEND;VALUE=DATE:${compact(sub.s)}`,
        `SUMMARY:${escape(`Fin de l'essai ${sub.n} demain`)}`,
        `DESCRIPTION:${escape(`Résilie ${sub.n} aujourd'hui si tu ne veux pas payer ${fmtEUR(sub.p)}.`)}`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escape(`Fin de l'essai ${sub.n} : pense à résilier`)}`,
        'TRIGGER:-P1D',
        'END:VALARM',
        'END:VEVENT',
      )
    }
    const periods = [{ from: sub.s, price: sub.p }, ...(sub.h ?? []).map(([from, price]) => ({ from, price }))]
    periods.forEach((period, j) => {
      const end = periods[j + 1]?.from ?? sub.e
      if (end && end <= now) return
      const start = nextPayment(sub, period.from)
      if (!start || (end && start >= end)) return
      const share = shareOf(sub)
      const amount =
        share > 1
          ? `${fmtEUR(period.price)} (ta part ${fmtEUR(period.price / share)})`
          : fmtEUR(period.price)
      lines.push(
        'BEGIN:VEVENT',
        `UID:${slug(sub.n)}-${compact(sub.s)}-${j}@abonnements`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compact(start)}`,
        `DTEND;VALUE=DATE:${compact(addDays(start, 1))}`,
        `RRULE:${rrule(sub, end ? addDays(end, -1) : undefined)}`,
        `SUMMARY:${escape(`${sub.n} · ${amount}`)}`,
        `DESCRIPTION:${escape(`Prélèvement ${sub.n} : ${amount}`)}`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escape(`Prélèvement ${sub.n} demain : ${amount}`)}`,
        'TRIGGER:-P1D',
        'END:VALARM',
        'END:VEVENT',
      )
    })
  }

  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function downloadICS(subs: Sub[]) {
  const blob = new Blob([buildICS(subs)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'abonnements.ics'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
