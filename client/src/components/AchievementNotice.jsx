import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BadgeArt } from './Achievements'
import ExpRevealModal from './ExpRevealModal'
import { api,useAuth } from '../auth'
import { badgeCategories, badgeTierRank, badgeTiers } from '../data/badge-design'
import Link from './WorkspaceLink'
import './Achievements.css'

const TIER_FX = [
 { rings: 1, rays: 0, particles: 10, flash: false, shake: false, grandPop: false, notes: [523.25, 659.25, 783.99] },
 { rings: 1, rays: 0, particles: 14, flash: false, shake: false, grandPop: false, notes: [523.25, 659.25, 783.99] },
 { rings: 1, rays: 1, particles: 16, flash: false, shake: false, grandPop: false, notes: [523.25, 659.25, 783.99, 1046.5] },
 { rings: 2, rays: 1, particles: 20, flash: false, shake: false, grandPop: false, notes: [587.33, 739.99, 880, 1174.66] },
 { rings: 2, rays: 1, particles: 22, flash: false, shake: false, grandPop: false, notes: [587.33, 739.99, 880, 1174.66] },
 { rings: 2, rays: 1, particles: 26, flash: true, shake: false, grandPop: false, notes: [523.25, 659.25, 783.99, 987.77, 1046.5] },
 { rings: 2, rays: 1, particles: 30, flash: true, shake: false, grandPop: true, notes: [523.25, 659.25, 783.99, 987.77, 1174.66] },
 { rings: 3, rays: 1, particles: 34, flash: true, shake: false, grandPop: true, notes: [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5] },
 { rings: 3, rays: 2, particles: 40, flash: true, shake: true, grandPop: true, notes: [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98] },
 { rings: 3, rays: 2, particles: 48, flash: true, shake: true, grandPop: true, notes: [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093] },
]

const HOLO_PARTICLES = ['#ff55d8', '#7b61ff', '#2ee6ff', '#4dff9e', '#ffe84d', '#ffffff']

function playChimeNotes(notes, audioRef, step = 0.068, peak = 0.07) {
 if (typeof window === 'undefined') return
 if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
 try {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return
  audioRef.current ??= new Ctx()
  const ctx = audioRef.current
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  const now = ctx.currentTime
  notes.forEach((freq, i) => {
   const osc = ctx.createOscillator()
   const gain = ctx.createGain()
   osc.type = i >= notes.length - 2 ? 'triangle' : 'sine'
   osc.frequency.setValueAtTime(freq, now + i * step)
   gain.gain.setValueAtTime(0.0001, now + i * step)
   gain.gain.exponentialRampToValueAtTime(peak, now + i * step + 0.02)
   gain.gain.exponentialRampToValueAtTime(0.0001, now + i * step + (i === notes.length - 1 ? 0.62 : 0.4))
   osc.connect(gain)
   gain.connect(ctx.destination)
   osc.start(now + i * step)
   osc.stop(now + i * step + 0.66)
  })
 } catch { /* Celebration audio is optional. */ }
}

function playUnlockChime(rank, audioRef) {
 const fx = TIER_FX[Math.min(TIER_FX.length - 1, Math.max(0, rank - 1))]
 playChimeNotes(fx.notes, audioRef, rank >= 9 ? 0.055 : 0.068, rank >= 9 ? 0.085 : 0.07)
}

function buildParticles(count, rank, palette, spread) {
 const colors = rank === 10 ? HOLO_PARTICLES : [palette.vibrant, palette.vividRim, '#ffe66d', '#ffffff', palette.ink]
 return Array.from({ length: count }, (_, i) => {
  const angle = (Math.PI * 2 * i) / count + ((i % 3) - 1) * 0.11
  const dist = spread * (0.58 + ((i * 37) % 42) / 100)
  return {
   key: i,
   color: colors[i % colors.length],
   diamond: i % 3 === 0,
   size: (rank >= 9 ? 7.5 : 6) + (i % 2),
   tx: `${(Math.cos(angle) * dist).toFixed(1)}px`,
   ty: `${(Math.sin(angle) * dist - 8).toFixed(1)}px`,
   rot: `${(((i * 97) % 360) - 180)}deg`,
   dur: `${680 + ((i * 53) % 420)}ms`,
   delay: `${85 + ((i * 29) % 140)}ms`,
  }
 })
}

export default function AchievementNotice() {
 const {user}=useAuth()
 const [queue, setQueue] = useState([])
 const audioRef = useRef(null)
 const playXpNotes = useCallback(notes => playChimeNotes(notes, audioRef, 0.065, 0.065), [])

 useEffect(() => {
  let active = true, known, knownXp = null
  let chain=Promise.resolve()
  const seenRuns = new Set()
  const timers = new Set()

  async function check(event) {
   const storageKey=`asignx:reward-seen:${user.id}`
   const completedRun = event?.detail?.completedRun || null
   try {
    const { achievements, xp } = await api('/me/progress')
    if (!active) return
    const endTotalXp = Math.max(0, Number(xp) || 0)
    const previousXp = knownXp
    knownXp = endTotalXp

    const added = known ? achievements.filter(badge => !known.has(badge.id)) : []
    known = new Set(achievements.map(badge => badge.id))

    const nextItems = []
    let stored=[]
    try{stored=JSON.parse(sessionStorage.getItem(storageKey)||'[]')}catch{}
    if(!Array.isArray(stored))stored=[]
    if (completedRun && completedRun.id && !seenRuns.has(completedRun.id)&&!stored.includes(completedRun.id)) {
     seenRuns.add(completedRun.id)
     try{sessionStorage.setItem(storageKey,JSON.stringify([...stored,completedRun.id]))}catch{}
     const runXp = Number(completedRun.xp_earned)
     const earnedXp = Number.isFinite(runXp) && runXp > 0
      ? runXp
      : (previousXp !== null ? Math.max(0, endTotalXp - previousXp) : 0)
     if (earnedXp > 0) {
      seenRuns.add(completedRun.id)
      nextItems.push({
       kind: 'xp',
       id: `xp-${completedRun.id}`,
       mode: 'center',
       earnedXp,
       startTotalXp: Math.max(0, endTotalXp - earnedXp),
       endTotalXp,
       perfect: Boolean(completedRun.perfect),
      })
     }
    }

    if (added.length) {
     for (const badge of added) {
      const rank = badgeTierRank(badge.tier)
      const mode = 'center'
      nextItems.push({ kind: 'badge', badge, rank, mode })
     }
    }

    nextItems.sort((a,b)=>(a.kind==='xp')-(b.kind==='xp'))
    if (nextItems.length) {
     const enqueue = () => {
      if (active) setQueue(previous => [...previous, ...nextItems])
     }
     enqueue()
    }
   } catch { /* Reward notifications must not interrupt learning. */ }
  }
  const schedule=event=>{chain=chain.then(()=>check(event))}
  schedule()
  window.addEventListener('asignx-learning-activity', schedule)
  return () => {
   active = false
   timers.forEach(clearTimeout)
   timers.clear()
   window.removeEventListener('asignx-learning-activity', schedule)
  }
 }, [user.id])

 const current = queue[0] ?? null
 const dismissCurrent = useCallback(() => setQueue(previous => previous.slice(1)), [])

 useEffect(() => {
  if (!current || current.kind !== 'badge') return
  playUnlockChime(current.rank, audioRef)
 }, [current])

 useEffect(() => {
  if (!current || current.mode !== 'toast') return
  const timer = setTimeout(dismissCurrent, 5200)
  return () => clearTimeout(timer)
 }, [current, dismissCurrent])

 useEffect(() => {
  if (!current || current.mode !== 'center') return
  function onKeyDown(event) {
   if (event.key === 'Escape') dismissCurrent()
  }
  window.addEventListener('keydown', onKeyDown)
  return () => window.removeEventListener('keydown', onKeyDown)
 }, [current, dismissCurrent])

 const isBadge = current?.kind === 'badge'
 const palette = badgeCategories[current?.badge?.metric] || badgeCategories.completed_lessons
 const fx = isBadge ? TIER_FX[Math.min(TIER_FX.length - 1, Math.max(0, current.rank - 1))] : TIER_FX[0]
 const particles = useMemo(
  () => (isBadge ? buildParticles(current.mode === 'center' ? fx.particles : Math.min(14, fx.particles), current.rank, palette, current.mode === 'center' ? (current.rank >= 9 ? 136 : 112) : 52) : []),
  [isBadge, current, fx.particles, palette],
 )

 if (!current) return <div className="badge-announcer" aria-live="polite" />

 if (current.kind === 'xp') {
  return <ExpRevealModal
   key={current.id}
   item={current}
   queueRemaining={queue.length - 1}
   onDismiss={dismissCurrent}
   playNotes={playXpNotes}
  />
 }

 const { badge, rank, mode } = current
 const isHolo = rank === 10
 const tierLabel = badgeTiers[badge.tier || 'starter'] || 'Starter'

 if (mode === 'center') {
  return <div className={`badge-reveal-backdrop${isHolo ? ' is-holo' : rank === 9 ? ' is-legend' : ''}${fx.shake ? ' is-impact' : ''}`} role="dialog" aria-modal="true" aria-label={`Achievement unlocked: ${badge.name}`}>
   <div className={`badge-reveal-shell${isHolo ? ' is-holo' : ''}`}>
    <div className="badge-reveal-card">
     <div className="badge-reveal-stage">
      {fx.rays >= 1 && <div className={`badge-reveal-rays${isHolo ? ' is-holo' : ''}`} aria-hidden="true" />}
      {fx.rays >= 2 && <div className={`badge-reveal-rays is-rev${isHolo ? ' is-holo' : ''}`} aria-hidden="true" />}
      {fx.flash && <div className={`badge-reveal-flash${isHolo ? ' is-holo' : ''}`} aria-hidden="true" />}
      {fx.rings >= 1 && <span className="badge-reveal-ring is-r1" style={{ borderColor: isHolo ? '#2ee6ff' : palette.vibrant }} aria-hidden="true" />}
      {fx.rings >= 2 && <span className="badge-reveal-ring is-r2" style={{ borderColor: isHolo ? '#ff55d8' : '#ffe66d' }} aria-hidden="true" />}
      {fx.rings >= 3 && <span className="badge-reveal-ring is-r3" style={{ borderColor: isHolo ? '#ffe84d' : '#ffffff' }} aria-hidden="true" />}
      {particles.map(pt => <span key={pt.key} className="badge-unlock-particle" aria-hidden="true" style={{
       width: `${pt.size}px`, height: `${pt.size}px`, background: pt.color, borderRadius: pt.diamond ? '1px' : '999px',
       '--tx': pt.tx, '--ty': pt.ty, '--rot': pt.rot, '--dur': pt.dur, '--delay': pt.delay,
      }} />)}
      <div className={`badge-reveal-art${fx.grandPop ? ' is-grand' : ''}`}>
       <div className="badge-reveal-float">
        <BadgeArt badge={badge} showHoloShine={isHolo} />
       </div>
      </div>
     </div>

     <p className="badge-reveal-eyebrow">
      <span>Achievement unlocked</span>
      <span aria-hidden="true">·</span>
      <span style={{ color: palette.ink }}>{tierLabel}</span>
      {queue.length > 1 && <span className="badge-reveal-count">+{queue.length - 1} more</span>}
     </p>
     <h2>{badge.name}</h2>
     <p className="badge-reveal-desc">{badge.description}</p>
     <div className="badge-reveal-actions">
      <button type="button" className="btn btn-primary" onClick={dismissCurrent}>{queue.length > 1 ? (queue[1]?.kind === 'xp' ? 'Next reward' : 'Next badge') : 'Awesome!'}</button>
      <Link to="/progress#achievements" className="btn btn-secondary" onClick={() => setQueue([])}>View collection</Link>
     </div>
    </div>
   </div>
  </div>
 }

 return <div className="badge-announcer" aria-live="polite">
  <div key={badge.id} className={`badge-toast-shell${isHolo ? ' is-holo' : ''}`}>
   <div className="badge-notice badge-toast">
    <div className="badge-toast-art">
     <span className="badge-reveal-ring is-r1" style={{ borderColor: isHolo ? '#2ee6ff' : palette.vibrant }} aria-hidden="true" />
     {particles.map(pt => <span key={pt.key} className="badge-unlock-particle" aria-hidden="true" style={{
      width: `${pt.size}px`, height: `${pt.size}px`, background: pt.color, borderRadius: pt.diamond ? '1px' : '999px',
      '--tx': pt.tx, '--ty': pt.ty, '--rot': pt.rot, '--dur': pt.dur, '--delay': pt.delay,
     }} />)}
     <div className="badge-toast-pop">
      <BadgeArt badge={badge} showHoloShine={isHolo} />
     </div>
    </div>
    <div className="badge-toast-body">
     <span className="badge-toast-eyebrow">Achievement unlocked · {tierLabel}</span>
     <strong>{badge.name}</strong>
     <p>{badge.description}</p>
    </div>
    <div className="badge-toast-actions">
     <Link to="/progress#achievements" onClick={() => setQueue([])}>View</Link>
     <button type="button" aria-label="Dismiss achievement notification" onClick={dismissCurrent}>×</button>
    </div>
    <div className="badge-toast-bar" aria-hidden="true"><span style={{ background: isHolo ? 'linear-gradient(90deg,#ff55d8,#2ee6ff,#ffe84d)' : palette.ink }} /></div>
   </div>
  </div>
 </div>
}
