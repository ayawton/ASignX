import { useEffect, useMemo, useState } from 'react'
import { levelFromXp } from '../data/profile'

const XP_PARTICLES_NORMAL = ['#2962f5', '#ffe66d', '#d9a404', '#ffffff']
const XP_PARTICLES_LEVELUP = ['#2962f5', '#ffe66d', '#d9a404', '#ffffff', '#18294c']

function buildXpParticles(count, spread, colors) {
 return Array.from({ length: count }, (_, i) => {
  const angle = (Math.PI * 2 * i) / count + ((i % 3) - 1) * 0.11
  const dist = spread * (0.58 + ((i * 37) % 42) / 100)
  return {
   key: i,
   color: colors[i % colors.length],
   diamond: i % 3 === 0,
   size: 6 + (i % 2),
   tx: `${(Math.cos(angle) * dist).toFixed(1)}px`,
   ty: `${(Math.sin(angle) * dist - 8).toFixed(1)}px`,
   rot: `${(((i * 97) % 360) - 180)}deg`,
   dur: `${660 + ((i * 53) % 380)}ms`,
   delay: `${75 + ((i * 29) % 120)}ms`,
  }
 })
}

function BoltLogo({ leveledUp }) {
 const fill = leveledUp ? '#ffe66d' : '#ffd84d'
 const stroke = leveledUp ? '#8b6513' : '#a8760d'
 const highlight = leveledUp ? '#fff8cc' : '#ffef9e'
 return <svg className="xp-reveal-bolt" width="92" height="92" viewBox="0 0 96 96" aria-hidden="true">
  <path d="M55 8L20 54h23l-6 34 39-48H52l3-32z" fill={fill} stroke={stroke} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
  <path d="M50 19L30 48h14" fill="none" stroke={highlight} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
 </svg>
}

export default function ExpRevealModal({ item, queueRemaining, onDismiss, playNotes }) {
 const startInfo = useMemo(() => levelFromXp(item.startTotalXp), [item.startTotalXp])
 const endInfo = useMemo(() => levelFromXp(item.endTotalXp), [item.endTotalXp])
 const willLevelUp = endInfo.level > startInfo.level
 const reducedMotion = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

 const [shownGain, setShownGain] = useState(() => (reducedMotion ? item.earnedXp : 0))
 const [displayInfo, setDisplayInfo] = useState(() => (reducedMotion ? endInfo : startInfo))
 const [barPercent, setBarPercent] = useState(() => (reducedMotion ? endInfo.percent : startInfo.percent))
 const [barAmber, setBarAmber] = useState(false)
 const [leveledUp, setLeveledUp] = useState(() => (reducedMotion ? willLevelUp : false))
 const [burstKey, setBurstKey] = useState(0)

 const particles = useMemo(
  () => buildXpParticles(leveledUp ? 30 : 18, leveledUp ? 118 : 96, leveledUp ? XP_PARTICLES_LEVELUP : XP_PARTICLES_NORMAL),
  [leveledUp],
 )

 useEffect(() => {
  playNotes([523.25, 659.25, 783.99])
  if (reducedMotion) return

  let cancelled = false
  let frameId = 0

  const wait = ms => new Promise(resolve => {
   if (cancelled || ms <= 0) return resolve()
   const start = performance.now()
   function tick(now) {
    if (cancelled || now - start >= ms) return resolve()
    frameId = requestAnimationFrame(tick)
   }
   frameId = requestAnimationFrame(tick)
  })

  const tween = (durationMs, onFrame) => new Promise(resolve => {
   if (cancelled || durationMs <= 0) {
    if (!cancelled) onFrame(1)
    return resolve()
   }
   const start = performance.now()
   function step(now) {
    if (cancelled) return resolve()
    const t = Math.min(1, (now - start) / durationMs)
    onFrame(1 - Math.pow(1 - t, 3))
    if (t < 1) frameId = requestAnimationFrame(step)
    else resolve()
   }
   frameId = requestAnimationFrame(step)
  })

  async function run() {
   await wait(140)
   if (cancelled) return

   if (!willLevelUp) {
    await tween(760, p => {
     const gained = Math.round(item.earnedXp * p)
     const next = levelFromXp(item.startTotalXp + gained)
     setShownGain(gained)
     setDisplayInfo(next)
     setBarPercent(next.percent)
    })
   } else {
    let cursorTotal = item.startTotalXp
    let gainedSoFar = 0
    let cursorInfo = startInfo

    while (cursorInfo.level < endInfo.level && !cancelled) {
     const xpToThreshold = cursorInfo.remainingXp
     const baseTotal = cursorTotal
     const baseGained = gainedSoFar
     const levelStartXp = cursorInfo.currentXp
     const levelCapXp = cursorInfo.nextLevelXp

     await tween(580, p => {
      const stepGained = Math.round(xpToThreshold * p)
      const cur = levelStartXp + stepGained
      setShownGain(baseGained + stepGained)
      setDisplayInfo({
       ...cursorInfo,
       totalXp: baseTotal + stepGained,
       currentXp: cur,
       remainingXp: levelCapXp - cur,
      })
      setBarPercent((cur / levelCapXp) * 100)
     })
     if (cancelled) return

     setBarAmber(true)
     await wait(200)
     if (cancelled) return

     cursorTotal = baseTotal + xpToThreshold
     gainedSoFar = baseGained + xpToThreshold
     cursorInfo = levelFromXp(cursorTotal)

     setBarAmber(false)
     setLeveledUp(true)
     setBurstKey(k => k + 1)
     playNotes([523.25, 659.25, 783.99, 1046.5, 1318.5])
     setDisplayInfo(cursorInfo)
     setBarPercent(0)

     await wait(140)
     if (cancelled) return
    }

    const overflow = Math.max(0, item.earnedXp - gainedSoFar)
    if (overflow > 0 && !cancelled) {
     const baseTotal = cursorTotal
     const baseGained = gainedSoFar
     await tween(520, p => {
      const extra = Math.round(overflow * p)
      const next = levelFromXp(baseTotal + extra)
      setShownGain(baseGained + extra)
      setDisplayInfo(next)
      setBarPercent(next.percent)
     })
    }
   }

   if (!cancelled) {
    setShownGain(item.earnedXp)
    setDisplayInfo(endInfo)
    setBarPercent(endInfo.percent)
   }
  }

  void run()
  return () => {
   cancelled = true
   if (frameId) cancelAnimationFrame(frameId)
  }
 }, [item, startInfo, endInfo, willLevelUp, reducedMotion, playNotes])

 return <div
  className={`badge-reveal-backdrop${leveledUp ? ' is-legend is-impact' : ''}`}
  role="dialog"
  aria-modal="true"
  aria-label={leveledUp ? `Earned ${item.earnedXp} XP and reached Level ${endInfo.level}` : `Earned ${item.earnedXp} XP`}
 >
  <div className="badge-reveal-shell">
   <div className="badge-reveal-card">
    <div className="badge-reveal-stage">
     <div key={burstKey} className="xp-reveal-fx" aria-hidden="true">
      <div className="badge-reveal-rays" />
      {leveledUp && <div className="badge-reveal-rays is-rev" />}
      <div className="badge-reveal-flash" />
      <span className="badge-reveal-ring is-r1" style={{ borderColor: leveledUp ? '#ffe66d' : '#2962f5' }} />
      <span className="badge-reveal-ring is-r2" style={{ borderColor: '#2962f5' }} />
      {leveledUp && <span className="badge-reveal-ring is-r3" style={{ borderColor: '#ffffff' }} />}
      {particles.map(pt => <span key={pt.key} className="badge-unlock-particle" style={{
       width: `${pt.size}px`, height: `${pt.size}px`, background: pt.color, borderRadius: pt.diamond ? '1px' : '999px',
       '--tx': pt.tx, '--ty': pt.ty, '--rot': pt.rot, '--dur': pt.dur, '--delay': pt.delay,
      }} />)}
     </div>
     <div key={`art-${burstKey}`} className={`badge-reveal-art${leveledUp ? ' is-grand' : ''}`}>
      <div className="badge-reveal-float">
       <BoltLogo leveledUp={leveledUp} />
      </div>
     </div>
    </div>

    <p className="badge-reveal-eyebrow">
     <span>{leveledUp ? 'Level up!' : item.perfect ? 'Perfect run' : 'Lesson complete'}</span>
     <span aria-hidden="true">·</span>
     <span style={{ color: '#8b6513' }}>{leveledUp ? `Lv. ${displayInfo.level} · ${displayInfo.title}` : 'Experience'}</span>
     {queueRemaining > 0 && <span className="badge-reveal-count">+{queueRemaining} more</span>}
    </p>

    <h2 className="xp-reveal-headline">+{shownGain} XP</h2>

    <div className="xp-reveal-meter">
     <div className="xp-reveal-meter-top">
      <span className="xp-reveal-level-group">
       <span className="xp-reveal-level-pill">Lv. {displayInfo.level}</span>
       <span className="xp-reveal-level-title">{displayInfo.title}</span>
      </span>
      <span className="xp-reveal-ratio">{displayInfo.currentXp} / {displayInfo.nextLevelXp} XP</span>
     </div>
     <div className="xp-reveal-track" role="progressbar" aria-label="Level XP progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(barPercent)}>
      <div className={`xp-reveal-fill${barAmber ? ' is-amber' : ''}`} style={{ width: `${Math.max(0, Math.min(100, barPercent))}%` }} />
     </div>
     <div className="xp-reveal-meter-bottom">
      <span>Total: {displayInfo.totalXp} XP</span>
      <span>{displayInfo.remainingXp} XP to Lv. {displayInfo.level + 1}</span>
     </div>
    </div>

    <div className="badge-reveal-actions">
     <button type="button" className="btn btn-primary" onClick={onDismiss}>{queueRemaining > 0 ? 'Next reward' : 'Awesome!'}</button>
    </div>
   </div>
  </div>
 </div>
}
