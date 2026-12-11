import { useEffect, useRef, useState } from 'react'
import { fmtEUR } from './model'
import { Logo } from './Logo'

export type Period = 'mois' | 'an'

export interface Slice {
  key: string
  label: string
  value: number
  color: string
  muted?: boolean
}

const R = 100
const RI = 64

function point(turn: number, r: number) {
  const a = turn * 2 * Math.PI
  return `${(r * Math.sin(a)).toFixed(3)} ${(-r * Math.cos(a)).toFixed(3)}`
}

function arcPath(t0: number, t1: number) {
  if (t1 - t0 >= 0.99999) {
    return [
      `M 0 ${-R} A ${R} ${R} 0 1 1 0 ${R} A ${R} ${R} 0 1 1 0 ${-R} Z`,
      `M 0 ${-RI} A ${RI} ${RI} 0 1 0 0 ${RI} A ${RI} ${RI} 0 1 0 0 ${-RI} Z`,
    ].join(' ')
  }
  const end = t1
  const large = end - t0 > 0.5 ? 1 : 0
  return [
    `M ${point(t0, R)}`,
    `A ${R} ${R} 0 ${large} 1 ${point(end, R)}`,
    `L ${point(end, RI)}`,
    `A ${RI} ${RI} 0 ${large} 0 ${point(t0, RI)}`,
    'Z',
  ].join(' ')
}

function useTilt(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const target = { x: 0, y: 0 }
    const cur = { x: 0, y: 0 }
    let frame = 0

    const tick = () => {
      cur.x += (target.x - cur.x) * 0.07
      cur.y += (target.y - cur.y) * 0.07
      el.style.setProperty('--tx', cur.x.toFixed(4))
      el.style.setProperty('--ty', cur.y.toFixed(4))
      const settled = Math.abs(target.x - cur.x) < 0.0005 && Math.abs(target.y - cur.y) < 0.0005
      frame = settled ? 0 : requestAnimationFrame(tick)
    }
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const reach = Math.max(r.width, 320)
      target.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / reach))
      target.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / reach))
      kick()
    }
    const onLeave = () => {
      target.x = 0
      target.y = 0
      kick()
    }
    window.addEventListener('pointermove', onMove)
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [ref])
}

export function Pie({
  slices,
  total,
  factor,
  period,
  count,
  onToggle,
}: {
  slices: Slice[]
  total: number
  factor: number
  period: Period
  count: number
  onToggle: () => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const coin = useRef<HTMLSpanElement>(null)
  const flipping = useRef(false)
  const [hover, setHover] = useState<string | null>(null)
  useTilt(ref)

  const flip = async () => {
    const el = coin.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return onToggle()
    if (flipping.current) return
    flipping.current = true
    const dir = period === 'mois' ? 1 : -1
    await el.animate(
      [
        { transform: 'perspective(900px) rotateY(0deg) scale(1)' },
        { transform: `perspective(900px) rotateY(${90 * dir}deg) scale(0.94)` },
      ],
      { duration: 260, easing: 'cubic-bezier(0.55, 0, 0.9, 0.45)' },
    ).finished
    onToggle()
    await el.animate(
      [
        { transform: `perspective(900px) rotateY(${-90 * dir}deg) scale(0.94)` },
        { transform: 'perspective(900px) rotateY(0deg) scale(1)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
    ).finished
    flipping.current = false
  }

  const sum = slices.reduce((t, s) => t + s.value, 0)
  let acc = 0
  const arcs = slices.map((s) => {
    const t0 = acc / sum
    acc += s.value
    const t1 = acc / sum
    return { ...s, d: arcPath(t0, t1), mid: (t0 + t1) / 2 }
  })
  const focused = arcs.find((a) => a.key === hover)

  return (
    <button
      ref={ref}
      className="circle"
      onClick={flip}
      onPointerLeave={() => setHover(null)}
      title="Basculer mois / an"
    >
      <span className="tilt">
        <span className={`coin${period === 'an' ? ' year' : ''}`} ref={coin}>
          <svg className="aura" viewBox="-106 -106 212 212" aria-hidden="true">
            {arcs.map((a) => (
              <path key={a.key} d={a.d} style={{ fill: a.color }} />
            ))}
          </svg>
          <svg className="ring" viewBox="-106 -106 212 212" aria-hidden="true">
            <defs>
              <linearGradient id="sheen" x1="0" y1="0" x2="0.4" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
                <stop offset="0.45" stopColor="#fff" stopOpacity="0.12" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={arcPath(0, 1)} className="ring-base" />
            {arcs.map((a) => (
              <path
                key={a.key}
                d={a.d}
                className={`slice${(hover ? hover !== a.key : a.muted) ? ' dim' : ''}`}
                style={{
                  fill: a.color,
                  transform:
                    hover === a.key ? `translate(${point(a.mid, 4).replace(' ', 'px, ')}px)` : undefined,
                }}
                onPointerEnter={() => setHover(a.key)}
              />
            ))}
            <path d={arcPath(0, 1)} fill="url(#sheen)" className="ring-sheen" />
          </svg>
          <span className="gloss" />
          <span className="glass">
            {focused ? (
              <>
                <Logo name={focused.label} className="circle-logo" />
                <span className="circle-label circle-name">{focused.label}</span>
                <span className="circle-amount">{fmtEUR(focused.value * factor)}</span>
                <span className="circle-sub">
                  par {period} ({Math.round((focused.value / sum) * 100)} %)
                </span>
              </>
            ) : (
              <>
                <span className="circle-label">dépenses</span>
                <span className="circle-amount">{fmtEUR(total * factor)}</span>
                <span className="period-switch" data-period={period}>
                  <i className="period-thumb" />
                  <span className={period === 'mois' ? 'on' : ''}>mois</span>
                  <span className={period === 'an' ? 'on' : ''}>année</span>
                </span>
                <span className="circle-sub">
                  {count} actif{count > 1 ? 's' : ''}
                </span>
              </>
            )}
          </span>
        </span>
      </span>
    </button>
  )
}
