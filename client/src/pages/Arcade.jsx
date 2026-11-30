import CustomSelect from '../components/CustomSelect'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Lock, Maximize, Minimize, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import Link from '../components/WorkspaceLink'
import { useAuth } from '../auth'
import CameraPanel from '../components/CameraPanel'
import PlayerShipSvg from '../components/PlayerShipSvg'
import {
  arcadeAccuracy, ASL_HINTS, defenseLine, GAME_MODES,
  PACES, gameReducer, initialGame, readArcadeBest, readHighestArcadeScore, readMothershipDefeated,
  readSelectedShipSkin, saveArcadeBest, saveMothershipDefeated, saveSelectedShipSkin,
  SHIP_SKINS, unlockedShipSkins,
} from '../data/arcade'
import { playArcadeCues } from '../data/arcadeSound'
import { createBrowserFrameStream } from '../recognition/browserFrameStream'
import './Arcade.css'

function Ship({ enemy = false, carrier = false, boss = false, kind = 'normal', miniBossVariant = null, hp = 4, skin = 'classic' }) {
  if (boss) {
    return <svg className={`strike-boss-art${hp <= 2 ? ' is-damaged' : ''}${hp === 1 ? ' is-enraged' : ''}`} viewBox="0 0 1200 170" preserveAspectRatio="none" fill="none" aria-hidden="true">
      {/* Deep armored dreadnought upper superstructure & jagged prow */}
      <path d="M0 0 H1200 V44 L1164 114 L1120 78 L1060 94 L1022 130 L972 86 L888 102 L842 138 L786 98 L704 118 L650 132 L600 156 L550 132 L496 118 L414 98 L358 138 L312 102 L228 86 L178 130 L140 94 L80 78 L36 114 L0 44 Z" fill="var(--hull)" stroke="var(--edge)" strokeWidth="3" strokeLinejoin="round" />
      {/* Layered stepped wing armor decks */}
      <path d="M18 10 H310 L282 76 L194 84 L96 66 L14 38 Z M1182 10 H890 L918 76 L1006 84 L1104 66 L1186 38 Z" fill="var(--panel)" stroke="var(--edge)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M326 8 H514 L490 94 L390 100 L310 74 Z M874 8 H686 L710 94 L810 100 L890 74 Z" fill="var(--panel)" stroke="var(--edge)" strokeWidth="1.8" strokeLinejoin="round" />
      {/* Recessed glowing hangar bays where minions deploy */}
      <g fill="#0c040a" stroke="#ff6b8b" strokeWidth="1.5">
        <path d="M236 52 H302 L294 80 H244 Z" />
        <path d="M964 52 H898 L906 80 H956 Z" />
      </g>
      <path d="M244 62 H298 M246 72 H296 M902 62 H956 M904 72 H954" stroke="var(--light)" strokeWidth="1.4" strokeOpacity="0.65" />
      {/* Glowing plasma conduits along the wings */}
      <path d="M46 28 H266 M72 44 H222 M1154 28 H934 M1128 44 H978 M348 28 H492 M364 46 H476 M852 28 H708 M836 46 H724" stroke="var(--light)" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.7" />
      {/* Central armored command citadel */}
      <path d="M510 4 H690 L712 80 L656 122 L600 144 L544 122 L488 80 Z" fill="#1e0610" stroke="var(--edge)" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M532 14 H668 L678 40 L600 54 L522 40 Z" fill="#3a0c1f" stroke="var(--edge)" strokeWidth="1.6" strokeLinejoin="round" />
      {/* Fierce glowing angled visor eyes */}
      <path d="M524 46 L584 62 L574 76 L530 62 Z M676 46 L616 62 L626 76 L670 62 Z" fill="var(--light)" stroke="#fff0f3" strokeWidth="1" />
      {/* Multi-ring pulsing crimson plasma reactor core */}
      <circle cx="600" cy="78" r="24" fill="#2b0714" stroke="var(--edge)" strokeWidth="2" />
      <polygon className="strike-boss-core" points="600,52 622,78 600,104 578,78" fill="var(--light)" stroke="#ffe66d" strokeWidth="2" />
      <circle className="strike-boss-core" cx="600" cy="78" r="7" fill="#fff5d6" />
      {/* Hull damage cracks on Phase 2/3 and Enraged Final Phase */}
      {hp <= 2 && <path d="M180 20 L218 56 L198 84 M1020 20 L982 56 L1002 84 M420 24 L452 68 L434 94 M780 24 L748 68 L766 94" stroke="#ffe66d" strokeWidth="2.6" strokeLinecap="round" />}
      {hp === 1 && <path d="M548 16 L572 52 L554 106 M652 16 L628 52 L646 106 M340 30 L368 74 M860 30 L832 74" stroke="#ffe66d" strokeWidth="3.2" strokeLinecap="round" />}
      {/* 9 twin-coil heavy laser cannons across the full wingspan */}
      <g fill="#220712" stroke="var(--edge)" strokeWidth="2">
        <path d="M74 74 H98 L94 128 H78 Z" />
        <path d="M196 90 H220 L216 142 H200 Z" />
        <path d="M326 88 H350 L346 140 H330 Z" />
        <path d="M448 98 H474 L470 152 H452 Z" />
        <path d="M580 120 H620 L612 166 H588 Z" />
        <path d="M726 98 H752 L748 152 H730 Z" />
        <path d="M850 88 H874 L870 140 H854 Z" />
        <path d="M980 90 H1004 L1000 142 H984 Z" />
        <path d="M1102 74 H1126 L1122 128 H1106 Z" />
      </g>
      {/* Glowing energy coils & muzzles */}
      <g fill="var(--light)">
        <rect x="81" y="120" width="10" height="9" rx="2" />
        <rect x="203" y="134" width="10" height="9" rx="2" />
        <rect x="333" y="132" width="10" height="9" rx="2" />
        <rect x="456" y="144" width="10" height="9" rx="2" />
        <rect x="590" y="156" width="20" height="11" rx="3" />
        <rect x="734" y="144" width="10" height="9" rx="2" />
        <rect x="857" y="132" width="10" height="9" rx="2" />
        <rect x="987" y="134" width="10" height="9" rx="2" />
        <rect x="1109" y="120" width="10" height="9" rx="2" />
      </g>
    </svg>
  }
  if (carrier && miniBossVariant === 'laser') {
    return <svg className="strike-enemy-art strike-laser-cruiser-art" viewBox="0 0 116 74" fill="none" aria-hidden="true">
      <path d="M58 6 76 18 108 32 104 48 82 44 74 58 64 58 58 70 52 58 42 58 34 44 12 48 8 32 40 18Z" fill="var(--hull)" stroke="var(--edge)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 30 42 22 44 46 20 42Z M94 30 74 22 72 46 96 42Z" fill="var(--panel)" stroke="var(--edge)" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M44 18 H72 L68 50 H48 Z" fill="var(--panel)" stroke="var(--edge)" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="58" cy="34" r="7.5" fill="#121833" stroke="var(--edge)" strokeWidth="1.8" />
      <circle cx="58" cy="34" r="4" fill="var(--light)" />
      <rect x="52" y="52" width="12" height="10" rx="2" fill="#121833" stroke="var(--edge)" strokeWidth="1.4" />
      <rect x="54.5" y="59" width="7" height="7" rx="1.5" fill="var(--light)" />
    </svg>
  }
  if (kind === 'dart') {
    return <svg className="strike-enemy-art" viewBox="0 0 100 68" fill="none" aria-hidden="true">
      <path d="M50 2 64 26 78 58 58 48 50 64 42 48 22 58 36 26Z" fill="var(--hull)" stroke="var(--edge)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M50 10 56 38 50 48 44 38Z" fill="var(--light)" />
    </svg>
  }
  if (!enemy) return <PlayerShipSvg skin={skin} />
  return <svg className="strike-enemy-art" viewBox="0 0 100 68" fill="none" aria-hidden="true">
    {carrier && <g fill="var(--hull)" stroke="var(--edge)" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M22 13 36 24 34 58 5 58 10 29Z M78 13 64 24 66 58 95 58 90 29Z" />
      <path d="M15 34H28V48H15Z M72 34H85V48H72Z" fill="var(--panel)" />
    </g>}
    <path d="M50 3 64 23 93 49 94 59 63 50 57 57H43L37 50 6 59 7 49 36 23Z" fill="var(--hull)" stroke="var(--edge)" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M50 3 62 41 57 55H43L38 41Z" fill="var(--panel)" stroke="var(--edge)" strokeWidth="1.2" />
    <path d="m13 51 24-13m26 0 24 13" stroke="var(--edge)" strokeWidth="2" />
    {kind === 'repair'
      ? <path d="M47 26h6v7h7v6h-7v7h-6v-7h-7v-6h7Z" fill="var(--light)" />
      : kind === 'emp'
        ? <path d="M53 20 42 36h8l-3 14 11-16h-8Z" fill="var(--light)" />
        : kind === 'split'
          ? <path d="M50 48V34L36 22m14 12 14-12M36 22h8m-8 0v8m28-8h-8m8 0v8" stroke="var(--light)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          : <path d="m45 30 5-9 5 9v11H45Z" fill="var(--light)" />}
    <path d="M46 58h8l-4 10Z" fill="var(--light)" />
  </svg>
}

export default function Arcade() {
  const { user } = useAuth()
  const [game, dispatch] = useReducer(gameReducer, undefined, () => initialGame())
  const [input, setInput] = useState('camera')
  const [camera, setCamera] = useState(false)
  const [video, setVideo] = useState(null)
  const [recognition, setRecognition] = useState({ status: 'off', error: '' })
  const [fullscreen, setFullscreen] = useState(false)
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem('asignx-arcade-muted') === 'true' } catch { return false }
  })
  const [signHints, setSignHints] = useState(true)
  const [unlockedSkins, setUnlockedSkins] = useState(() => unlockedShipSkins(readHighestArcadeScore(user), readMothershipDefeated(user)))
  const [skin, setSkin] = useState(() => readSelectedShipSkin(unlockedShipSkins(readHighestArcadeScore(user), readMothershipDefeated(user)), user))
  const [carouselIndex, setCarouselIndex] = useState(() => {
    const initialUnlocked = unlockedShipSkins(readHighestArcadeScore(user), readMothershipDefeated(user))
    const idx = SHIP_SKINS.findIndex(item => item.id === readSelectedShipSkin(initialUnlocked, user))
    return idx >= 0 ? idx : 0
  })
  const [roundStartSkins, setRoundStartSkins] = useState(() => unlockedShipSkins(readHighestArcadeScore(user), readMothershipDefeated(user)))
  const [roundStartBest, setRoundStartBest] = useState(0)
  const [handShip, setHandShip] = useState({ x: 50, tilt: 0 })
  const [keyShip, setKeyShip] = useState({ x: 50, tilt: 0 })
  const handShipRef = useRef({ x: 50, tilt: 0 })
  const keyShipRef = useRef({ x: 50, tilt: 0 })
  const keysHeldRef = useRef({ left: false, right: false })
  const playerXRef = useRef(50)
  const arena = useRef(null)
  const stream = useRef(null)
  const audio = useRef(null)
  const audioId = useRef(null)
  const nativeFullscreen = useRef(false)
  const settings = PACES[game.pace]
  const playing = game.phase === 'playing'
  const paused = game.phase === 'paused'
  const complete = game.phase === 'complete'
  const counting = game.phase === 'countdown'
  const inRound = playing || paused || counting
  const cameraReady = Boolean(video && recognition.status === 'ready')
  const canPlay = input === 'keyboard' || cameraReady
  const locked = game.targets.find(target => target.id === game.lockedId)
  const seconds = Math.ceil(settings.duration - game.elapsed)
  const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  const savedBest = useMemo(() => readArcadeBest(game.mode, game.pace, input, user), [game.mode, game.pace, input, user])
  const best = complete ? Math.max(savedBest, roundStartBest, game.score) : Math.max(savedBest, roundStartBest)
  const isNewBest = complete && game.score > roundStartBest
  const multiplier = Math.max(1, Math.min(game.combo || 1, 5))
  const accuracy = arcadeAccuracy(game)
  const shieldState = game.shields <= 1 ? 'critical' : game.shields <= Math.ceil(settings.shields / 2) ? 'low' : 'steady'
  const impactActive = game.impactAt !== null
  const overdrive = game.combo >= 5
  const empActive = (game.empRemaining ?? 0) > 0
  const splitActive = (game.splitRemaining ?? 0) > 0
  const activeLasers = game.lasers?.length ? game.lasers : (game.laser ? [game.laser] : [])
  const dangerVignette = playing && game.shields === 1
  const playerX = input === 'camera' ? handShip.x : keyShip.x
  const playerTilt = input === 'camera' ? handShip.tilt : keyShip.tilt
  const aimTarget = locked ?? (game.laser ? { x: game.laser.x, y: game.laser.y } : null)
  const hintTarget = locked ?? [...game.targets].sort((a, b) => b.y - a.y)[0]
  const hintLetter = signHints && playing && hintTarget && (game.elapsed - (game.lastInputAt ?? 0)) >= 3
    ? hintTarget.word[hintTarget.typed]
    : null
  const starSpeed = Math.max(2.4, 5.5 - (game.wave - 1) * 0.25)

  useEffect(() => {
    playerXRef.current = playerX
  }, [playerX])

  useEffect(() => {
    if (!video || input !== 'camera') return
    const activeStream = createBrowserFrameStream(video, {
      staticOnly: true,
      onState: (status, error = '') => {
        setRecognition({ status, error })
        if (status === 'error') dispatch({ type: 'PAUSE' })
      },
      onResult: result => {
        if (typeof result.handX === 'number' && Number.isFinite(result.handX)) {
          const targetX = Math.max(16, Math.min(84, 16 + result.handX * 68))
          const prev = handShipRef.current
          const delta = targetX - prev.x
          if (Math.abs(delta) >= 0.7) {
            const nextX = prev.x + delta * 0.42
            const nextTilt = Math.max(-12, Math.min(12, delta * 0.55))
            const next = { x: nextX, tilt: nextTilt }
            handShipRef.current = next
            playerXRef.current = nextX
            setHandShip(next)
          } else if (prev.tilt !== 0) {
            const next = { x: prev.x, tilt: 0 }
            handShipRef.current = next
            setHandShip(next)
          }
        }
        const emission = result.emissions.find(item => /^[A-IK-Y]$/.test(item.label))
        if (emission) dispatch({ type: 'INPUT', letter: emission.label, fromX: handShipRef.current.x })
      },
    })
    activeStream.setPaused(true)
    stream.current = activeStream
    void activeStream.start()
    return () => {
      activeStream.stop()
      stream.current = null
    }
  }, [video, input])

  useEffect(() => {
    stream.current?.setPaused(!(playing || counting))
  }, [playing, counting])

  useEffect(() => {
    if (!canPlay) dispatch({ type: 'PAUSE' })
  }, [canPlay])

  useEffect(() => {
    if (!playing && !counting) return
    const stepMs = 60
    let lastTime = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.2, Math.max(0.01, (now - lastTime) / 1000))
      lastTime = now
      if (input === 'keyboard') {
        const dir = (keysHeldRef.current.right ? 1 : 0) - (keysHeldRef.current.left ? 1 : 0)
        const prev = keyShipRef.current
        const nextX = Math.max(16, Math.min(84, prev.x + dir * 52 * dt))
        const nextTilt = dir * 10
        if (nextX !== prev.x || nextTilt !== prev.tilt) {
          const next = { x: nextX, tilt: nextTilt }
          keyShipRef.current = next
          playerXRef.current = nextX
          setKeyShip(next)
        }
      }
      dispatch({ type: 'TICK', playerX: playerXRef.current, dt })
    }, stepMs)
    return () => window.clearInterval(timer)
  }, [playing, counting, input])

  useEffect(() => () => { void audio.current?.close().catch(() => {}); audio.current = null }, [])
  useEffect(() => {
    if (!game.audio || audioId.current === game.audio) return
    audioId.current = game.audio
    const context = audio.current
    if (!muted && context && context.state !== 'closed') playArcadeCues(context, game.audio.cues, game.audio.meta)
  }, [game.audio, muted])

  useEffect(() => {
    function onKeyDown(event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      if (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable="true"]')) return
      if (event.key === 'Escape' && !event.repeat && (playing || counting)) {
        event.preventDefault()
        dispatch({ type: 'PAUSE' })
        return
      }
      if (input !== 'keyboard' || (!playing && !counting)) return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        keysHeldRef.current.left = true
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        keysHeldRef.current.right = true
        return
      }
      if (!playing || event.repeat) return
      if (/^[a-ik-y]$/i.test(event.key)) {
        event.preventDefault()
        dispatch({ type: 'INPUT', letter: event.key, fromX: playerXRef.current })
      }
    }
    function onKeyUp(event) {
      if (event.key === 'ArrowLeft') keysHeldRef.current.left = false
      if (event.key === 'ArrowRight') keysHeldRef.current.right = false
    }
    function clearHeld() {
      keysHeldRef.current.left = false
      keysHeldRef.current.right = false
    }
    function visibility() {
      if (document.hidden) {
        clearHeld()
        dispatch({ type: 'PAUSE' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearHeld)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      clearHeld()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearHeld)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [input, playing, counting])

  useEffect(() => {
    function changed() {
      if (document.fullscreenElement === arena.current) nativeFullscreen.current = true
      else if (nativeFullscreen.current) {
        nativeFullscreen.current = false
        setFullscreen(false)
        dispatch({ type: 'PAUSE' })
      }
    }
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])

  const bossDefeatedInRun = game.mode === 'endless' && game.wave > 10
  const effectiveHighest = Math.max(readHighestArcadeScore(user), game.score)
  const currentUnlocked = useMemo(
    () => unlockedShipSkins(effectiveHighest, readMothershipDefeated(user) || bossDefeatedInRun),
    [effectiveHighest, bossDefeatedInRun, user],
  )
  const newlyUnlockedSkins = complete
    ? SHIP_SKINS.filter(item => currentUnlocked.includes(item.id) && !roundStartSkins.includes(item.id))
    : []

  useEffect(() => {
    if (!complete) return
    if (game.score > readArcadeBest(game.mode, game.pace, input, user)) {
      saveArcadeBest(game.mode, game.pace, input, game.score, user)
    }
    if (bossDefeatedInRun) {
      saveMothershipDefeated(user)
    }
  }, [complete, game.score, game.mode, game.pace, input, bossDefeatedInRun, user])

  function enterFullscreen() {
    setFullscreen(true)
    const request = arena.current?.requestFullscreen?.()
    request?.catch(() => { /* The viewport-filling layout also works without native fullscreen. */ })
  }

  function exitFullscreen() {
    setFullscreen(false)
    dispatch({ type: 'PAUSE' })
    if (document.fullscreenElement === arena.current) document.exitFullscreen().catch(() => {})
  }

  function play(type) {
    if (!canPlay) return
    if (!muted) unlockAudio()
    stream.current?.clear()
    if (type === 'START') {
      const unlocked = unlockedShipSkins(readHighestArcadeScore(user), readMothershipDefeated(user))
      setUnlockedSkins(unlocked)
      setRoundStartSkins(unlocked)
      setRoundStartBest(readArcadeBest(game.mode, game.pace, input, user))
      handShipRef.current = { x: 50, tilt: 0 }
      keyShipRef.current = { x: 50, tilt: 0 }
      keysHeldRef.current = { left: false, right: false }
      playerXRef.current = 50
      setHandShip({ x: 50, tilt: 0 })
      setKeyShip({ x: 50, tilt: 0 })
    }
    dispatch({ type, seed: type === 'START' ? Math.floor(Math.random() * 2 ** 32) : undefined })
  }

  function unlockAudio() {
    try {
      audio.current ??= new AudioContext()
      void audio.current.resume().catch(() => {})
    } catch { /* Sound is optional. */ }
  }

  function selectSkin(nextSkin) {
    if (!currentUnlocked.includes(nextSkin)) return
    setSkin(nextSkin)
    setUnlockedSkins(currentUnlocked)
    saveSelectedShipSkin(nextSkin, user)
  }

  function focusSkin(nextIndex) {
    const wrapped = (nextIndex + SHIP_SKINS.length) % SHIP_SKINS.length
    setCarouselIndex(wrapped)
    const candidate = SHIP_SKINS[wrapped]
    if (currentUnlocked.includes(candidate.id) || unlockedSkins.includes(candidate.id)) {
      selectSkin(candidate.id)
    }
  }

  const skinCount = SHIP_SKINS.length
  const carouselSkin = SHIP_SKINS[carouselIndex % skinCount]
  const carouselPrev = SHIP_SKINS[(carouselIndex - 1 + skinCount) % skinCount]
  const carouselNext = SHIP_SKINS[(carouselIndex + 1) % skinCount]
  const isSkinUnlocked = id => currentUnlocked.includes(id) || unlockedSkins.includes(id)
  const carouselUnlocked = isSkinUnlocked(carouselSkin.id)
  const equippedSkinName = SHIP_SKINS.find(item => item.id === skin)?.name ?? SHIP_SKINS[0].name

  function toggleMute() {
    const next = !muted
    setMuted(next)
    if (!next) unlockAudio()
    else void audio.current?.suspend().catch(() => {})
    try { localStorage.setItem('asignx-arcade-muted', String(next)) } catch { /* Storage is optional. */ }
  }

  const startCamera = useCallback(() => setCamera(true), [])
  const stopCamera = useCallback(() => {
    setCamera(false)
    setRecognition({ status: 'off', error: '' })
    stream.current?.stop()
    dispatch({ type: 'PAUSE' })
  }, [])

  return <section className="container strike-page">
    <Link to="/learn" className="text-link">Back to ASignLearn</Link>
    <div ref={arena} className={`strike-arena${fullscreen ? ' is-fullscreen' : ''}${playing || counting ? ' is-playing' : ''}${impactActive ? ' is-impact' : ''}${overdrive ? ' is-overdrive' : ''}${empActive ? ' is-emp' : ''}${dangerVignette ? ' is-danger' : ''}`} style={{ '--star-speed': `${starSpeed}s` }} aria-label="ASignStrike arena"
      onKeyDown={event => { if (event.key === 'Escape' && fullscreen && !document.fullscreenElement) exitFullscreen() }}>
      <header className="strike-hud">
        <div className="strike-brand"><h1>ASign<span>Strike</span></h1><p>{GAME_MODES[game.mode].title}</p></div>
        <dl className="strike-stats">
          <div><dt>Score</dt><dd>{game.score.toLocaleString()}</dd></div>
          <div className={overdrive ? 'is-max-combo' : multiplier >= 3 ? 'is-hot-combo' : undefined}><dt>Combo</dt><dd key={game.combo}>{overdrive ? '5× OVERDRIVE' : game.combo > 1 ? `${multiplier}×` : '1×'}</dd></div>
          <div><dt>{game.mode === 'endless' ? 'Wave' : 'Time'}</dt><dd>{game.mode === 'endless' ? game.wave : time}</dd></div>
          <div className={`strike-shields-stat is-${shieldState}`}><dt>Shields</dt><dd><span className="strike-shield-pips" aria-hidden="true">{Array.from({ length: settings.shields }, (_, index) => <i key={index} className={index < game.shields ? 'is-on' : undefined} />)}</span><span>{game.shields}</span></dd></div>
        </dl>
        <div className="strike-actions">
          {inRound && <button type="button" disabled={paused && !canPlay} onClick={() => paused ? play('RESUME') : dispatch({ type: 'PAUSE' })}>{paused ? <Play size={16} /> : <Pause size={16} />}<span>{paused ? 'Resume' : 'Pause'}</span></button>}
          <button type="button" aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'} onClick={toggleMute}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
          <button type="button" onClick={fullscreen ? exitFullscreen : enterFullscreen}>{fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}<span>{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}</span></button>
        </div>
      </header>

      <div className="strike-field">
        <div className="strike-stars-slow" aria-hidden="true" />
        <div className="strike-stars-fast" aria-hidden="true" />
        {dangerVignette && <div className="strike-danger-vignette" aria-hidden="true" />}
        {game.spawnAlert && <div className={`strike-spawn-alert is-${game.spawnAlert.kind}`} role="alert">
          <strong>{game.spawnAlert.title}</strong>
          <span>{game.spawnAlert.subtitle}</span>
        </div>}
        {(empActive || splitActive) && <div className="strike-powerup-badges" role="status">
          {empActive && <span className="strike-emp-badge">EMP SLOW · {Math.ceil(game.empRemaining)}s</span>}
          {splitActive && <span className="strike-split-badge">TWIN SHOT · {Math.ceil(game.splitRemaining)}s</span>}
        </div>}
        {game.bossLaser && (game.bossLaser.beams ?? [game.bossLaser.beamX]).map((bx, i) => <div
          key={`${game.bossLaser.id}-${i}`}
          className={`strike-boss-laser is-${game.bossLaser.phase}${game.bossLaser.ownerKind === 'miniboss' ? ' is-miniboss' : ''}`}
          style={{
            '--beam-x': bx,
            '--beam-y': game.bossLaser.sourceY ?? 23,
            '--beam-half': game.bossLaser.halfWidth ?? 8.5,
          }}
          role={i === 0 && game.bossLaser.phase === 'warning' ? 'alert' : undefined}
        >
          {game.bossLaser.phase === 'warning' && (
            <span className="strike-boss-warn-beam" aria-label="Laser incoming">
              <i className="strike-warn-flare" aria-hidden="true" />
              <span className="strike-warn-badge">
                <i className="strike-warn-ring" aria-hidden="true" />
                <svg className="strike-warn-icon" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                  <path className="strike-warn-tri" d="M32 5 L60 55 H4 Z" strokeWidth="3.5" strokeLinejoin="round" />
                  <path className="strike-warn-mark" d="M27.5 19 H36.5 L34.8 39 H29.2 Z" />
                  <circle className="strike-warn-mark" cx="32" cy="46.5" r="4.2" />
                </svg>
                <span className="strike-warn-label">DODGE</span>
              </span>
            </span>
          )}
        </div>)}
        {(game.enemyBullets ?? []).map(bullet => (
          <div
            key={bullet.id}
            className="strike-enemy-bullet"
            style={{ '--x': bullet.x, '--y': bullet.y }}
            aria-hidden="true"
          />
        ))}
        {(game.pickups ?? []).map(pickup => (
          <div
            key={pickup.id}
            className={`strike-pickup is-${pickup.kind}`}
            style={{ '--x': pickup.x, '--y': pickup.y }}
            aria-label={pickup.kind === 'repair' ? 'Shield pickup' : pickup.kind === 'emp' ? 'EMP pickup' : 'Twin shot pickup'}
          >
            <span className="strike-pickup-orb" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                {pickup.kind === 'repair'
                  ? <path d="M13.5 7h5v6.5H25v5h-6.5V25h-5v-6.5H7v-5h6.5Z" fill="currentColor" />
                  : pickup.kind === 'emp'
                    ? <path d="M18.5 5 9 18h6.5l-2 9L23 14h-6.5Z" fill="currentColor" />
                    : <path d="M16 25v-9L8 9m8 7 8-7M8 9h5.5M8 9v5.5M24 9h-5.5M24 9v5.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
            </span>
            <span className="strike-pickup-tag">
              {pickup.kind === 'repair' ? '+SHIELD' : pickup.kind === 'emp' ? 'EMP' : '2× SHOT'}
            </span>
          </div>
        ))}
        {game.targets.map(target => <div key={target.id} className={`strike-enemy${target.boss ? ' strike-boss' : target.carrier ? ` strike-carrier${target.miniBossVariant === 'laser' ? ' strike-laser-miniboss' : ''}${target.ramState === 'retreat' ? ' is-retreating' : ''}` : target.kind && target.kind !== 'normal' ? ` strike-${target.kind}` : ''}${target.id === game.lockedId ? ' is-locked' : ''}`} style={{ '--x': target.x, '--y': target.y, '--dx': target.miniBossVariant === 'laser' ? 0 : (game.playerX ?? 50) - target.x, '--dy': 82 - target.y }}>
          <div key={game.feedback?.targetId === target.id ? `miss-${game.shots}` : game.laser?.targetId === target.id ? `hit-${game.laser.id}` : 'steady'}
            className={`strike-enemy-body${game.feedback?.targetId === target.id ? ' is-wrong-letter' : game.laser?.targetId === target.id ? ' is-hit' : ''}`}>
            {target.boss && <div className="strike-boss-hp" aria-label={`Mothership hull ${target.hp} of ${target.maxHp}`}>
              <span>{target.hp === 1 ? 'MOTHERSHIP · ENRAGED' : 'MOTHERSHIP'}</span>
              <div>{Array.from({ length: target.maxHp }, (_, i) => <i key={i} className={i < target.hp ? 'is-on' : undefined} />)}</div>
            </div>}
            {target.carrier && !target.boss && <div className="strike-carrier-hp" aria-label={`${target.miniBossVariant === 'laser' ? 'Laser Cruiser' : 'Carrier'} hull ${target.hp} of ${target.maxHp}`}>
              {Array.from({ length: target.maxHp ?? 2 }, (_, i) => <i key={i} className={i < (target.hp ?? 1) ? 'is-on' : undefined} />)}
            </div>}
            {target.kind === 'repair' && <span className="strike-kind-tag is-repair">+SHIELD</span>}
            {target.kind === 'emp' && <span className="strike-kind-tag is-emp">EMP</span>}
            {target.kind === 'split' && <span className="strike-kind-tag is-split">2× SHOT</span>}
            <Ship enemy carrier={target.carrier} boss={target.boss} kind={target.kind} miniBossVariant={target.miniBossVariant} hp={target.hp} />
            <span className="strike-word">{target.word.split('').map((letter, index) => <span key={index} className={index < target.typed ? 'is-done' : target.id === game.lockedId && index === target.typed ? 'is-next' : undefined}>{letter}</span>)}</span>
          </div>
        </div>)}
        {(game.effects ?? []).map(effect => {
          if (effect.kind === 'death') {
            return <div
              key={effect.id}
              className={`strike-death-ship${effect.boss ? ' is-boss' : effect.carrier ? ` is-carrier${effect.miniBossVariant === 'laser' ? ' is-laser-miniboss' : ''}` : effect.shipKind && effect.shipKind !== 'normal' ? ` is-${effect.shipKind}` : ''}`}
              style={{ '--x': effect.x, '--y': effect.y }}
              aria-hidden="true"
            >
              <Ship enemy carrier={effect.carrier} boss={effect.boss} kind={effect.shipKind} miniBossVariant={effect.miniBossVariant} hp={1} />
            </div>
          }
          if (effect.kind === 'burst') {
            return <div key={effect.id} className={`strike-burst${effect.carrier ? ' is-carrier' : ''}${effect.boss ? ' is-boss' : ''}${effect.special ? ` is-${effect.special}` : ''}`} style={{ '--x': effect.x, '--y': effect.y, '--delay': `${effect.delay ?? 0}ms` }} aria-hidden="true">
              <span className="strike-burst-ring" />
              <span className="strike-burst-spark s1" /><span className="strike-burst-spark s2" /><span className="strike-burst-spark s3" />
              <span className="strike-burst-spark s4" /><span className="strike-burst-spark s5" /><span className="strike-burst-spark s6" />
              {effect.points && <span className="strike-score-pop">+{effect.points}{effect.combo > 1 ? ` · ${Math.min(effect.combo, 5)}×` : ''}</span>}
            </div>
          }
          return <div key={effect.id} className="strike-breach" style={{ '--x': effect.x, '--y': effect.y }} aria-hidden="true" />
        })}
        {activeLasers.length > 0 && <svg key={activeLasers[0].id} className={`strike-shot strike-shot-${skin}${activeLasers[0].overdrive ? ' is-overdrive' : ''}${activeLasers.length > 1 ? ' is-split' : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {activeLasers.map(beam => <line key={beam.id} x1={beam.fromX ?? playerX} y1="84" x2={beam.x} y2={beam.y} vectorEffect="non-scaling-stroke" />)}
        </svg>}
        <div className={`strike-defense is-${shieldState}${impactActive ? ' is-hit' : ''}`} style={{ top: defenseLine + '%' }} />
        <div
          className={`strike-player${aimTarget ? ' is-aiming' : ''}${overdrive ? ' is-overdrive' : ''}`}
          style={{
            '--px': playerX,
            '--tilt': playerTilt,
            '--aim-dx': aimTarget ? aimTarget.x - playerX : 0,
            '--aim-dy': aimTarget ? aimTarget.y - 84 : -1,
          }}
        >
          <div key={game.laser ? `fire-${game.laser.id}` : 'idle'} className={`strike-player-ship${game.laser ? ' is-firing' : ''}`}>
            <Ship skin={skin} />
          </div>
          {impactActive && (
            <svg key={`shield-break-${game.impactAt}`} className="strike-player-shield-break" viewBox="0 0 120 120" fill="none" aria-hidden="true">
              <circle className="shield-dome" cx="60" cy="60" r="46" stroke="#65d6ff" strokeWidth="3" />
              <path className="shield-shard s-tl" d="M60 14 A46 46 0 0 0 18 42 L44 52 L54 34 Z" fill="rgba(101, 214, 255, 0.22)" stroke="#ff7f9d" strokeWidth="2" />
              <path className="shield-shard s-tr" d="M60 14 A46 46 0 0 1 102 42 L76 52 L66 34 Z" fill="rgba(101, 214, 255, 0.22)" stroke="#ffe66d" strokeWidth="2" />
              <path className="shield-shard s-bl" d="M18 42 A46 46 0 0 0 42 102 L52 74 L38 62 Z" fill="rgba(255, 107, 139, 0.22)" stroke="#ff7f9d" strokeWidth="2" />
              <path className="shield-shard s-br" d="M102 42 A46 46 0 0 1 78 102 L68 74 L82 62 Z" fill="rgba(255, 107, 139, 0.22)" stroke="#65d6ff" strokeWidth="2" />
              <path className="shield-cracks" d="M60 16 L54 44 L28 56 M60 16 L68 46 L94 58 M54 44 L44 96 M68 46 L76 96" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          )}
        </div>
        {hintLetter && ASL_HINTS[hintLetter] && <p className="strike-sign-hint" role="status"><strong>{hintLetter}</strong> · {ASL_HINTS[hintLetter]}</p>}
        <p className="strike-prompt" aria-live="polite">
          {game.lastLetter && (input === 'camera' ? 'Detected ' : 'Typed ') + game.lastLetter + ' · '}
          {locked ? `${input === 'camera' ? 'Sign' : 'Type'} ${locked.word[locked.typed]}` : input === 'camera' ? 'Sign a first letter' : 'Type a first letter'}
        </p>
        {inRound && game.feedback && <p className={`strike-feedback is-${game.feedback.tone}`} role="status">{game.feedback.text}</p>}
      </div>

      {input === 'camera' && <aside className="strike-camera">
        <CameraPanel compact active={camera} onStart={startCamera} onStop={stopCamera} onVideoReady={setVideo} />
        {camera && recognition.error && <p role="alert">{recognition.error}</p>}
      </aside>}

      {counting && <div className="strike-countdown-text" role="status">
        <span>{game.mode === 'endless' ? `Wave ${game.wave}` : 'Get ready'}</span>
        <strong key={Math.ceil(game.countdown)}>{Math.ceil(game.countdown)}</strong>
      </div>}

      {game.phase === 'ready' && <div className="strike-overlay">
        <div className="strike-card strike-setup-card">
          <div className="strike-setup-head">
            <div>
              <h2>Word by word</h2>
              <p>Lock on with a ship’s first letter and finish its word before the defense line.</p>
            </div>
            <span className="strike-best-pill">Best · {best.toLocaleString()}</span>
          </div>

          <div className="strike-settings">
            <div className="strike-setting-group strike-setting-wide" role="group" aria-label="Mode">
              <span className="strike-setting-label">Mode</span>
              <div className="strike-seg-row">
                {Object.entries(GAME_MODES).map(([key, mode]) => (
                  <button
                    key={key}
                    type="button"
                    className={`strike-seg-btn${game.mode === key ? ' is-active' : ''}`}
                    aria-pressed={game.mode === key}
                    onClick={() => dispatch({ type: 'CONFIGURE', mode: key })}
                  >
                    {mode.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="strike-setting-group" role="group" aria-label="Pace">
              <span className="strike-setting-label">Pace</span>
              <div className="strike-seg-row">
                {Object.entries(PACES).map(([key, pace]) => (
                  <button
                    key={key}
                    type="button"
                    className={`strike-seg-btn${game.pace === key ? ' is-active' : ''}`}
                    aria-pressed={game.pace === key}
                    onClick={() => dispatch({ type: 'CONFIGURE', pace: key })}
                  >
                    {pace.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="strike-setting-group" role="group" aria-label="Controls">
              <span className="strike-setting-label">Controls</span>
              <div className="strike-seg-row">
                <button
                  type="button"
                  className={`strike-seg-btn${input === 'camera' ? ' is-active' : ''}`}
                  aria-pressed={input === 'camera'}
                  onClick={() => { if (input !== 'camera') { stopCamera(); setInput('camera') } }}
                >
                  Camera
                </button>
                <button
                  type="button"
                  className={`strike-seg-btn${input === 'keyboard' ? ' is-active' : ''}`}
                  aria-pressed={input === 'keyboard'}
                  onClick={() => { if (input !== 'keyboard') { stopCamera(); setInput('keyboard') } }}
                >
                  Keyboard
                </button>
              </div>
            </div>

            <div className="strike-setting-group" role="group" aria-label="Sign hints">
              <span className="strike-setting-label">Sign hints</span>
              <div className="strike-seg-row">
                <button
                  type="button"
                  className={`strike-seg-btn${signHints ? ' is-active' : ''}`}
                  aria-pressed={signHints}
                  onClick={() => setSignHints(true)}
                >
                  After 3s
                </button>
                <button
                  type="button"
                  className={`strike-seg-btn${!signHints ? ' is-active' : ''}`}
                  aria-pressed={!signHints}
                  onClick={() => setSignHints(false)}
                >
                  Off
                </button>
              </div>
            </div>
          </div>

          <div className="strike-skins" role="group" aria-label="Ship skin">
            <div className="strike-skins-head">
              <span className="strike-setting-label">Ship skin</span>
              <span className="strike-skin-meta">
                {carouselUnlocked
                  ? carouselSkin.name
                  : <><Lock size={11} aria-hidden="true" /> {carouselSkin.name} · {carouselSkin.requirement} (using {equippedSkinName})</>}
              </span>
            </div>
            <div className="strike-skin-carousel">
              <button
                type="button"
                className="strike-carousel-nav"
                aria-label="Previous ship skin"
                onClick={() => focusSkin(carouselIndex - 1)}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>

              <button
                type="button"
                className={`strike-carousel-slot is-side${isSkinUnlocked(carouselPrev.id) ? '' : ' is-locked'}`}
                aria-label={`Select previous ship: ${carouselPrev.name}`}
                onClick={() => focusSkin(carouselIndex - 1)}
              >
                <span className="strike-carousel-art">
                  <Ship skin={carouselPrev.id} />
                  {!isSkinUnlocked(carouselPrev.id) && <span className="strike-carousel-lock" aria-hidden="true"><Lock size={11} /></span>}
                </span>
                <span className="strike-carousel-name">{carouselPrev.name}</span>
              </button>

              <div
                className={`strike-carousel-slot is-current${carouselUnlocked ? ' is-selected' : ' is-locked'}`}
                aria-live="polite"
              >
                <span className="strike-carousel-art">
                  <Ship skin={carouselSkin.id} />
                  {!carouselUnlocked && <span className="strike-carousel-lock is-large" aria-hidden="true"><Lock size={14} /></span>}
                </span>
                <span className="strike-carousel-name">{carouselSkin.name}</span>
              </div>

              <button
                type="button"
                className={`strike-carousel-slot is-side${isSkinUnlocked(carouselNext.id) ? '' : ' is-locked'}`}
                aria-label={`Select next ship: ${carouselNext.name}`}
                onClick={() => focusSkin(carouselIndex + 1)}
              >
                <span className="strike-carousel-art">
                  <Ship skin={carouselNext.id} />
                  {!isSkinUnlocked(carouselNext.id) && <span className="strike-carousel-lock" aria-hidden="true"><Lock size={11} /></span>}
                </span>
                <span className="strike-carousel-name">{carouselNext.name}</span>
              </button>

              <button
                type="button"
                className="strike-carousel-nav"
                aria-label="Next ship skin"
                onClick={() => focusSkin(carouselIndex + 1)}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="strike-setup-foot">
            <button className="strike-primary" type="button" disabled={!canPlay} onClick={() => { if (!fullscreen) enterFullscreen(); play('START') }}>Start round</button>
            {input === 'camera' && <p className="strike-camera-hint" role="status">{cameraReady ? 'Camera ready. Lower your hand briefly before signing the same letter again.' : recognition.status === 'loading' ? 'Loading sign recognition…' : 'Start the camera to enable fingerspelling.'}</p>}
          </div>
        </div>
      </div>}

      {paused && <div className="strike-overlay"><div className="strike-card"><h2>Paused</h2>
        {!canPlay && <p>Restart the camera to resume this round.</p>}
        <div className="strike-card-actions">
          <button className="strike-primary" type="button" disabled={!canPlay} onClick={() => play('RESUME')}>Resume round</button>
          <button className="strike-secondary" type="button" onClick={() => dispatch({ type: 'END' })}>End round</button>
        </div>
      </div></div>}

      {complete && <div className="strike-overlay"><div className="strike-card">
        <div className="strike-complete-head">
          <h2>{game.shields ? 'Round complete' : 'Out of shields'}</h2>
          {isNewBest && <span className="strike-new-best">New best</span>}
        </div>
        <dl className="strike-summary">
          <div><dt>Score</dt><dd>{game.score.toLocaleString()}</dd></div>
          <div><dt>Cleared</dt><dd>{game.cleared}</dd></div>
          <div><dt>Accuracy</dt><dd>{accuracy}%</dd></div>
          <div><dt>Best combo</dt><dd>{game.bestCombo}×</dd></div>
          {game.mode === 'endless' && <div><dt>Highest wave</dt><dd>{game.wave}</dd></div>}
        </dl>
        {newlyUnlockedSkins.length > 0 && (
          <p className="strike-skin-unlock" role="status">
            Ship unlocked: {newlyUnlockedSkins.map(item => item.name).join(', ')}!
          </p>
        )}
        <div className="strike-card-actions">
          <button className="strike-primary" type="button" disabled={!canPlay} onClick={() => play('START')}>Play again</button>
          <button className="strike-secondary" type="button" onClick={() => dispatch({ type: 'RESET' })}>Round settings</button>
        </div>
      </div></div>}
    </div>
  </section>
}
