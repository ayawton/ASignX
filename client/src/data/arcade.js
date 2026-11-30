const words = [
  'ANT', 'ARC', 'ASH', 'BAT', 'BEE', 'BOW', 'CAT', 'CUP', 'DAY', 'DOT', 'ELF', 'FAN',
  'GAP', 'HAT', 'ICE', 'KEY', 'MAP', 'NET', 'OAK', 'OWL', 'PEN', 'PIG', 'RAY', 'SEA',
  'SKY', 'SUN', 'TEA', 'TOP', 'VAN', 'WEB', 'WET', 'YAK',
  'BIRD', 'BOAT', 'CAMP', 'CAVE', 'CLAW', 'COAT', 'CORAL', 'DART', 'DAWN', 'DUNE',
  'FIRE', 'FISH', 'FROG', 'GLOW', 'GOLD', 'HAWK', 'HOME', 'KITE', 'LEAF', 'LIFT',
  'MINT', 'MOON', 'MOTH', 'NEST', 'ORCA', 'PATH', 'RAIN', 'RAMP', 'REEF', 'ROCK',
  'SAIL', 'SAND', 'SEAL', 'SHIP', 'SNOW', 'STAR', 'SWAN', 'TIDE', 'VINE', 'WAVE',
  'AMBER', 'APPLE', 'BEACH', 'BLOOM', 'BREAD', 'BRICK', 'CLOUD', 'COMET', 'FLAME',
  'GRAPE', 'GREEN', 'HELLO', 'LIGHT', 'NIGHT', 'ORBIT', 'OTTER', 'PEARL', 'PLANT',
  'RIVER', 'SHELL', 'STORM', 'TRAIL', 'WATER', 'WHEAT', 'BEACON', 'BREECH', 'CANYON',
  'COBALT', 'ECHOES', 'FOREST', 'GALLOP', 'GLIDER', 'HARBOR', 'ISLAND', 'METEOR',
  'NEBULA', 'PEBBLE', 'PLANET', 'ROCKET', 'SHIELD', 'STREAM', 'THRUST', 'VALLEY',
  'CAPTAIN', 'COMETARY', 'CRATER', 'ECLIPSE', 'FALLOUT', 'FIREFLY', 'GRAVITY',
  'LANTERN', 'OUTPOST', 'PHOTON', 'SIGNALS', 'STARDUST', 'THUNDER', 'WILLOW',
  // 9-13 letter words reserved for Mothership main boss encounters
  'ASTRONOMY', 'BLACKHOLE', 'CATACLYSM', 'CELESTIAL', 'COMMANDER', 'CONSTELLATION',
  'DESTROYER', 'DIMENSION', 'DOMINION', 'DREADNOUGHT', 'HYPERDRIVE', 'INTERSTELLAR',
  'LEVIATHAN', 'METEORITE', 'MOTHERSHIP', 'NIGHTFALL', 'OBLITERATE', 'OVERDRIVE',
  'PLANETARY', 'SENTINELS', 'SINGULARITY', 'STARLIGHT', 'STRATOSPHERE', 'SUPERNOVA',
  'TELEMETRY', 'VANGUARDS',
].filter(word => /^[A-IK-Y]+$/.test(word))

export const ASL_HINTS = {
  A: 'Closed fist, thumb resting upright along the side',
  B: 'Four fingers straight up together, thumb tucked across palm',
  C: 'Curve thumb and fingers into a C shape',
  D: 'Index finger straight up, thumb touches middle fingertip',
  E: 'Curl all fingertips down onto your tucked thumb',
  F: 'Touch thumb and index tips in a circle, other three fingers up',
  G: 'Point index finger sideways, thumb parallel behind it',
  H: 'Index and middle fingers extended sideways together',
  I: 'Closed fist with only your pinky finger straight up',
  K: 'Index and middle up in a V, thumb tucked between them',
  L: 'Index finger up and thumb out in an L shape',
  M: 'Thumb tucked under index, middle, and ring fingers',
  N: 'Thumb tucked under index and middle fingers',
  O: 'Curve all fingertips to meet your thumb in an O',
  P: 'K handshape angled downward',
  Q: 'G handshape angled downward',
  R: 'Cross middle finger behind your index finger',
  S: 'Closed fist with thumb wrapped across the front of fingers',
  T: 'Closed fist with thumb tucked between index and middle',
  U: 'Index and middle fingers held straight up together',
  V: 'Index and middle fingers up and spread in a V',
  W: 'Index, middle, and ring fingers up and spread apart',
  X: 'Index finger bent into a hook, other fingers closed',
  Y: 'Thumb and pinky extended out, middle three fingers folded',
}

export const GAME_MODES = {
  letters: { title: 'Alphabet Patrol', targets: ['A', 'B', 'C', 'K', 'L', 'M', 'R', 'S', 'T', 'V'] },
  words: { title: 'Timed Word Defense', targets: words },
  endless: { title: 'Endless Word Defense', targets: words },
}
export const PACES = {
  relaxed: { label: 'Take it easy', speed: 1.8, spawnEvery: 8, duration: 60, shields: 5, maxTargets: 4 },
  challenge: { label: 'Bring it on', speed: 2.5, spawnEvery: 6, duration: 60, shields: 3, maxTargets: 5 },
}

const lanes = [49, 78, 22, 36, 64]
const spawnY = 4
export const defenseLine = 79
export const tickMs = 250
const countdownSeconds = 3
const feedbackLifetime = 1.8
const bossHoverY = 17
const bossWarningDuration = 2.25
const bossFireDuration = 0.75
const bossBeamHalfWidth = 8.5
const miniBossRamSpeed = 0.5
const miniBossRetreatY = 20
const miniBossRetreatSpeed = 16
const miniBossBulletSpeed = 28
const miniBossBulletHitHalfWidth = 6.5
const pickupFallSpeed = 13
const pickupCatchHalfWidth = 9
const pickupSpawnEvery = 11
const roamBounds = { minX: 16, maxX: 84, minY: 16, maxY: 42 }
const roamCruiseSpeed = 9.5
const spawnAlertDuration = 2.25
const empDuration = 5
const splitDuration = 8

export function isMiniBossWave(wave) {
  return wave > 0 && wave % 10 === 5
}

export function isMainBossWave(wave) {
  return wave > 0 && wave % 10 === 0
}

export function chooseMiniBossVariant(seed) {
  const roll = nextRandom(seed)
  return { variant: roll.value < 0.5 ? 'rammer' : 'laser', seed: roll.seed }
}

export function makeTarget(id, word, y = spawnY, lane = lanes[(id - 1) % lanes.length]) {
  const x = lane + (50 - lane) * 0.45 * (y - spawnY) / (defenseLine - spawnY)
  return { id, word, typed: 0, x, lane, y }
}

function nextRandom(seed) {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return { seed: next, value: next / 2 ** 32 }
}

function pickRoamPoint(seed, currentX = 50, currentY = 24) {
  let workingSeed = seed
  let roamX = currentX
  let roamY = currentY
  for (let attempt = 0; attempt < 4; attempt++) {
    const rx = nextRandom(workingSeed)
    const ry = nextRandom(rx.seed)
    workingSeed = ry.seed
    roamX = roamBounds.minX + rx.value * (roamBounds.maxX - roamBounds.minX)
    roamY = roamBounds.minY + ry.value * (roamBounds.maxY - roamBounds.minY)
    if (Math.hypot(roamX - currentX, roamY - currentY) >= 16) break
  }
  return { roamX, roamY, seed: workingSeed }
}

function chooseLane(targets, nextId) {
  const upper = targets.filter(target => !target.boss && target.y < 42)
  if (!upper.length) return lanes[(nextId - 1) % lanes.length]
  let bestLane = lanes[(nextId - 1) % lanes.length]
  let bestClearance = -1
  for (let i = 0; i < lanes.length; i++) {
    const candidate = lanes[(nextId - 1 + i) % lanes.length]
    const clearance = Math.min(...upper.map(target => Math.abs(target.lane - candidate)))
    if (clearance > bestClearance) {
      bestClearance = clearance
      bestLane = candidate
    }
  }
  return bestLane
}

function shuffleWords(pool, seed) {
  const bag = [...pool]
  for (let index = bag.length - 1; index > 0; index--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const other = seed % (index + 1)
    ;[bag[index], bag[other]] = [bag[other], bag[index]]
  }
  return { bag, seed }
}

function drawWord(state, min, max) {
  const eligible = word => word.length >= min && word.length <= max
  const taken = new Set([...state.targets.map(target => target.word), state.lastWord])
  let { bag, seed } = state
  let index = bag.findIndex(word => eligible(word) && !taken.has(word))
  if (index < 0) {
    ;({ bag, seed } = shuffleWords(GAME_MODES[state.mode].targets, seed))
    index = bag.findIndex(word => eligible(word) && !taken.has(word))
  }
  const word = bag[index]
  return { word, bag: bag.filter((_, i) => i !== index), seed }
}

function chooseSpecialKind(state) {
  if (state.mode === 'letters') return { kind: 'normal', seed: state.seed }
  const roll = nextRandom(state.seed)
  if ((state.wave >= 2 || state.elapsed >= 12) && roll.value < 0.2) {
    return { kind: 'dart', seed: roll.seed }
  }
  return { kind: 'normal', seed: roll.seed }
}

function choosePickupKind(state, seed) {
  if (state.mode === 'letters') return { kind: null, seed }
  const settings = PACES[state.pace]
  const activePickups = state.pickups ?? []
  const candidates = []
  if (state.shields < settings.shields && !activePickups.some(p => p.kind === 'repair')) {
    candidates.push('repair')
  }
  if ((state.empRemaining ?? 0) <= 0 && !activePickups.some(p => p.kind === 'emp')) {
    candidates.push('emp')
  }
  if ((state.splitRemaining ?? 0) <= 0 && !activePickups.some(p => p.kind === 'split')) {
    candidates.push('split')
  }
  if (!candidates.length) return { kind: null, seed }
  const roll = nextRandom(seed)
  const kind = candidates[Math.floor(roll.value * candidates.length)]
  return { kind, seed: roll.seed }
}

function spawn(state, { y, lane, carrier = false, boss = false, kind, deployed = false, miniBossVariant } = {}) {
  let resolvedKind = kind ?? (boss ? 'boss' : carrier ? 'carrier' : 'normal')
  let workingState = state
  if (!boss && !carrier && !deployed && !kind) {
    const picked = chooseSpecialKind(state)
    resolvedKind = picked.kind
    workingState = { ...state, seed: picked.seed }
  }
  const [min, max] = workingState.mode === 'letters' ? [1, 1]
    : boss ? [9, 13]
      : carrier ? [workingState.wave >= 10 || workingState.pace === 'challenge' ? 7 : 6, 8]
        : resolvedKind === 'dart' ? [3, 3]
          : [3, workingState.mode === 'endless' && workingState.wave === 1 ? 3 : 4]
  const drawn = drawWord(workingState, min, max)
  const word = drawn.word
  const bag = drawn.bag
  let seed = drawn.seed
  const chosenLane = boss ? 50 : (lane ?? chooseLane(workingState.targets, workingState.nextId))
  const hp = boss ? 4 : carrier ? 2 : 1
  let resolvedVariant = null
  if (carrier && !boss) {
    if (miniBossVariant) {
      resolvedVariant = miniBossVariant
    } else {
      const picked = chooseMiniBossVariant(seed)
      resolvedVariant = picked.variant
      seed = picked.seed
    }
  }
  const baseTarget = makeTarget(workingState.nextId, word, y, chosenLane)
  let extraMiniBoss = {}
  if (resolvedVariant === 'laser') {
    const roam = pickRoamPoint(seed, baseTarget.x, baseTarget.y)
    seed = roam.seed
    extraMiniBoss = { miniBossVariant: 'laser', roamX: roam.roamX, roamY: roam.roamY, roamClock: 0 }
  } else if (resolvedVariant === 'rammer') {
    extraMiniBoss = { miniBossVariant: 'rammer', ramState: 'chase' }
  }
  const target = {
    ...baseTarget,
    kind: resolvedKind,
    carrier,
    boss,
    hp,
    maxHp: hp,
    scoutsLaunched: 0,
    summonClock: 0,
    laserClock: 0,
    ...extraMiniBoss,
  }
  return {
    ...workingState, bag, seed, lastWord: word,
    targets: [...workingState.targets, target], nextId: workingState.nextId + 1,
    remaining: deployed ? workingState.remaining : Math.max(0, workingState.remaining - 1),
    spawnClock: deployed ? workingState.spawnClock : 0,
    carrierSent: workingState.carrierSent || carrier,
  }
}

export function initialGame({ mode = 'words', pace = 'relaxed' } = {}) {
  return {
    phase: 'ready', mode, pace, targets: [], nextId: 1, elapsed: 0, spawnClock: 0,
    score: 0, combo: 0, bestCombo: 0, shots: 0, hits: 0, cleared: 0, shields: PACES[pace].shields,
    lockedId: null, laser: null, lasers: [], feedback: null, lastLetter: null, wave: 1, remaining: 0,
    bag: [], seed: 0, lastWord: null, countdown: 0, audio: null, carrierSent: false,
    effects: [], impactAt: null, playerX: 50, bossLaser: null,
    enemyBullets: [], pickups: [], pickupClock: 0,
    empRemaining: 0, splitRemaining: 0, lastInputAt: 0, spawnAlert: null, pendingBoss: null,
  }
}

function sound(state, ...cues) {
  return { ...state, audio: { id: (state.audio?.id ?? 0) + 1, cues } }
}

function soundWithMeta(state, meta, ...cues) {
  return { ...state, audio: { id: (state.audio?.id ?? 0) + 1, cues, meta } }
}

function beginFlight(state) {
  const boss = state.mode === 'endless' && isMainBossWave(state.wave)
  const carrier = state.mode === 'endless' && isMiniBossWave(state.wave)
  if (boss || carrier) {
    let miniBossVariant = null
    let nextSeed = state.seed
    if (carrier) {
      const picked = chooseMiniBossVariant(state.seed)
      miniBossVariant = picked.variant
      nextSeed = picked.seed
    }
    const spawnAlert = boss
      ? { kind: 'boss', title: '! DANGER !', subtitle: 'MOTHERSHIP DETECTED', at: state.elapsed }
      : miniBossVariant === 'laser'
        ? { kind: 'miniboss', title: '! WARNING !', subtitle: 'LASER CRUISER INCOMING', at: state.elapsed }
        : { kind: 'miniboss', title: '! WARNING !', subtitle: 'ASSAULT CARRIER INCOMING', at: state.elapsed }
    return sound({
      ...state,
      seed: nextSeed,
      phase: 'playing',
      countdown: 0,
      bossLaser: null,
      spawnAlert,
      pendingBoss: { boss, carrier, miniBossVariant },
      lastInputAt: state.elapsed,
      remaining: boss ? 1 : Math.min(state.remaining || 1, 2),
    }, 'warn')
  }
  const base = {
    ...state,
    phase: 'playing',
    countdown: 0,
    bossLaser: null,
    spawnAlert: null,
    pendingBoss: null,
    lastInputAt: state.elapsed,
  }
  const first = spawn(base, { y: 18, carrier: false, boss: false, kind: 'normal' })
  return sound(first, 'launch')
}

function acceptLetter(state, letter, fromX = state.playerX ?? 50) {
  if (typeof letter !== 'string' || !/^[A-IK-Y]$/i.test(letter)) return state
  letter = letter.toUpperCase()
  const playerX = state.playerX ?? 50
  const eligible = state.targets.filter(target => target.y >= spawnY && target.y < defenseLine)
  const locked = eligible.find(target => target.id === state.lockedId)
  const matching = eligible
    .filter(ship => ship.word[ship.typed] === letter)
    .sort((a, b) => (b.y - a.y) || (Math.abs(a.x - playerX) - Math.abs(b.x - playerX)) || (a.id - b.id))
  const maxHits = (state.splitRemaining ?? 0) > 0 ? 2 : 1
  const hitTargets = matching.slice(0, maxHits)
  const input = { ...state, lastLetter: letter, shots: state.shots + 1, lastInputAt: state.elapsed }
  if (!hitTargets.length) {
    return {
      ...input, combo: 0,
      feedback: { tone: 'miss', text: locked ? 'Wrong letter' : 'No matching ship', targetId: locked?.id, at: state.elapsed },
    }
  }

  const settings = PACES[state.pace]
  let shields = state.shields
  let empRemaining = state.empRemaining ?? 0
  let splitRemaining = state.splitRemaining ?? 0
  let combo = state.combo
  let bestCombo = state.bestCombo
  let totalPoints = 0
  let clearedCount = 0
  let nextTargets = [...state.targets]
  let nextBag = state.bag
  let nextSeed = state.seed
  let nextLastWord = state.lastWord
  let bossLaser = state.bossLaser
  let effects = [...(state.effects ?? [])]
  let feedback = null
  const cues = locked ? ['shot'] : ['lock', 'shot']
  let anyWordDone = false
  let anyCarrierOrBoss = false
  let nextLockedId = state.lockedId

  for (const target of hitTargets) {
    const wordDone = target.typed + 1 === target.word.length
    const remainingHp = wordDone ? (target.hp ?? 1) - 1 : (target.hp ?? 1)
    const destroyed = wordDone && remainingHp <= 0
    if (wordDone) {
      combo += 1
      bestCombo = Math.max(bestCombo, combo)
      anyWordDone = true
    }
    if (target.carrier || target.boss) anyCarrierOrBoss = true
    const overdriveBonus = wordDone && combo >= 5 ? 50 : 0
    const points = (destroyed
      ? (target.boss ? 600 : 100) * Math.min(combo, 5)
      : wordDone ? 250 * Math.min(combo, 5) : 25) + overdriveBonus
    totalPoints += points
    if (destroyed) clearedCount += 1

    if (destroyed) {
      nextTargets = nextTargets.filter(ship => ship.id !== target.id)
      if (target.boss || target.miniBossVariant === 'laser') bossLaser = null
    } else if (wordDone && (target.boss || target.carrier)) {
      const [minLen, maxLen] = target.boss ? [9, 13] : [state.wave >= 10 || state.pace === 'challenge' ? 7 : 6, 8]
      const drawn = drawWord({ ...state, targets: nextTargets, bag: nextBag, seed: nextSeed, lastWord: nextLastWord }, minLen, maxLen)
      nextBag = drawn.bag
      nextSeed = drawn.seed
      nextLastWord = drawn.word
      nextTargets = nextTargets.map(ship => ship.id === target.id
        ? { ...ship, word: drawn.word, typed: 0, hp: remainingHp }
        : ship)
    } else {
      nextTargets = nextTargets.map(ship => ship.id === target.id ? { ...ship, typed: ship.typed + 1 } : ship)
    }

    if (destroyed && target.kind === 'repair') {
      if (shields < settings.shields) {
        shields += 1
        feedback = { tone: 'hit', text: 'Shield restored +1!', at: state.elapsed }
      }
      if (!cues.includes('powerup')) cues.push('powerup')
    } else if (destroyed && target.kind === 'emp') {
      empRemaining = empDuration
      feedback = { tone: 'hit', text: 'EMP active — enemies slowed!', at: state.elapsed }
      if (!cues.includes('emp')) cues.push('emp')
    } else if (destroyed && target.kind === 'split') {
      splitRemaining = splitDuration
      feedback = { tone: 'hit', text: 'Twin Shot active — hit 2 ships!', at: state.elapsed }
      if (!cues.includes('powerup')) cues.push('powerup')
    } else if (destroyed) {
      feedback = { tone: 'hit', text: target.boss ? 'Mothership destroyed!' : target.miniBossVariant === 'laser' ? 'Laser Cruiser destroyed!' : target.carrier ? 'Carrier destroyed!' : target.word + ' cleared', at: state.elapsed }
    } else if (wordDone && target.boss) {
      feedback = { tone: 'hit', text: `Mothership hull ${remainingHp}/${target.maxHp}`, at: state.elapsed }
    } else if (wordDone && target.carrier) {
      feedback = { tone: 'hit', text: `${target.miniBossVariant === 'laser' ? 'Laser Cruiser' : 'Carrier'} hull ${remainingHp}/${target.maxHp}`, at: state.elapsed }
    }

    if (destroyed && target.boss) {
      effects.push(
        { id: `d-${input.shots}-boss`, kind: 'death', x: 50, y: target.y, boss: true, carrier: false, shipKind: 'boss', at: state.elapsed },
        { id: `b-${input.shots}-1`, kind: 'burst', x: 14, y: target.y + 1, carrier: true, boss: true, delay: 0, points: null, combo, at: state.elapsed },
        { id: `b-${input.shots}-2`, kind: 'burst', x: 32, y: target.y - 1, carrier: true, boss: true, delay: 140, points: null, combo, at: state.elapsed },
        { id: `b-${input.shots}-3`, kind: 'burst', x: 50, y: target.y + 2, carrier: true, boss: true, delay: 280, points, combo, at: state.elapsed },
        { id: `b-${input.shots}-4`, kind: 'burst', x: 68, y: target.y - 1, carrier: true, boss: true, delay: 420, points: null, combo, at: state.elapsed },
        { id: `b-${input.shots}-5`, kind: 'burst', x: 86, y: target.y + 1, carrier: true, boss: true, delay: 560, points: null, combo, at: state.elapsed },
      )
    } else if (destroyed) {
      effects.push(
        { id: `d-${input.shots}-${target.id}`, kind: 'death', x: target.x, y: target.y, boss: false, carrier: Boolean(target.carrier), miniBossVariant: target.miniBossVariant ?? null, shipKind: target.kind || 'normal', at: state.elapsed },
        {
          id: `b-${input.shots}-${target.id}`,
          kind: 'burst',
          x: target.x,
          y: target.y,
          carrier: Boolean(target.carrier),
          special: target.kind === 'repair' ? 'repair' : target.kind === 'emp' ? 'emp' : target.kind === 'split' ? 'split' : null,
          points,
          combo,
          at: state.elapsed,
        },
      )
    } else if (wordDone) {
      effects.push({
        id: `b-${input.shots}-${target.id}`,
        kind: 'burst',
        x: target.x,
        y: target.y,
        carrier: Boolean(target.carrier || target.boss),
        points,
        combo,
        at: state.elapsed,
      })
    }
  }

  if (anyWordDone) cues.push('clear')
  const primary = hitTargets[0]
  const primaryDone = primary.typed + 1 === primary.word.length
  nextLockedId = primaryDone ? null : primary.id
  if (nextLockedId && !nextTargets.some(s => s.id === nextLockedId)) nextLockedId = null

  const lasers = hitTargets.map((target, index) => ({
    id: `${input.shots}-${index}`,
    fromX,
    x: target.x,
    y: target.y,
    targetId: target.id,
    overdrive: combo >= 5,
    split: hitTargets.length > 1,
    at: state.elapsed,
  }))

  return soundWithMeta({
    ...input,
    bag: nextBag,
    seed: nextSeed,
    lastWord: nextLastWord,
    targets: nextTargets,
    shields,
    empRemaining,
    splitRemaining,
    lockedId: nextLockedId,
    bossLaser,
    hits: state.hits + 1,
    cleared: state.cleared + clearedCount,
    combo,
    bestCombo,
    score: state.score + totalPoints,
    laser: lasers[0],
    lasers,
    feedback,
    effects,
  }, { step: primary.typed, length: primary.word.length, combo, carrier: anyCarrierOrBoss }, ...cues)
}

function finish(state, ...cues) {
  return sound({ ...state, phase: 'complete', laser: null, lasers: [], bossLaser: null, enemyBullets: [], pickups: [], empRemaining: 0, splitRemaining: 0 }, ...cues, 'end')
}

function advanceFlight(state, incomingPlayerX, incomingDt) {
  const playerX = typeof incomingPlayerX === 'number' && Number.isFinite(incomingPlayerX)
    ? Math.max(12, Math.min(88, incomingPlayerX))
    : (state.playerX ?? 50)
  const settings = PACES[state.pace]
  const dt = typeof incomingDt === 'number' && Number.isFinite(incomingDt) && incomingDt > 0
    ? Math.min(0.25, incomingDt)
    : tickMs / 1000
  const elapsed = state.elapsed + dt
  const endless = state.mode === 'endless'
  if (!endless && elapsed >= settings.duration) return finish({ ...state, playerX, elapsed: settings.duration })
  const level = endless ? state.wave - 1 : Math.floor(elapsed / 20)
  let empRemaining = Math.max(0, (state.empRemaining ?? 0) - dt)
  let splitRemaining = Math.max(0, (state.splitRemaining ?? 0) - dt)
  const empFactor = empRemaining > 0 ? 0.4 : 1
  const speed = Math.min(4.1, settings.speed + level * .28) * empFactor
  const chaseSpeed = Math.min(1.9, 0.9 + level * .08) * empFactor
  const targets = []
  const breached = []
  const ramHits = []
  const newBullets = []
  const extraCues = []
  const extraEffects = []
  let workingSeed = state.seed

  for (const target of state.targets) {
    if (target.boss) {
      const y = target.y < bossHoverY ? Math.min(bossHoverY, target.y + 3.2 * dt) : bossHoverY
      targets.push({
        ...target,
        x: 50,
        y,
        summonClock: (target.summonClock ?? 0) + dt,
        laserClock: (target.laserClock ?? 0) + dt,
      })
      continue
    }

    // Variant 2 mini-boss: continuously roams randomly and fires dodgeable straight-down laser bullets without pausing.
    if (target.carrier && target.miniBossVariant === 'laser') {
      let x = target.x
      let y = target.y
      let roamX = target.roamX ?? target.x
      let roamY = target.roamY ?? Math.max(roamBounds.minY, Math.min(roamBounds.maxY, target.y))
      let roamClock = (target.roamClock ?? 0) + dt
      const dist = Math.hypot(roamX - x, roamY - y)
      if (dist < 1.8 || roamClock >= 3.2) {
        const picked = pickRoamPoint(workingSeed, x, y)
        workingSeed = picked.seed
        roamX = picked.roamX
        roamY = picked.roamY
        roamClock = 0
      }
      const dx = roamX - x
      const dy = roamY - y
      const remainingDist = Math.hypot(dx, dy)
      const step = Math.min(remainingDist, roamCruiseSpeed * empFactor * dt)
      if (remainingDist > 0.001) {
        x = Math.max(roamBounds.minX, Math.min(roamBounds.maxX, x + (dx / remainingDist) * step))
        y = Math.max(roamBounds.minY, Math.min(roamBounds.maxY, y + (dy / remainingDist) * step))
      }
      let laserClock = (target.laserClock ?? 0) + dt
      const fireEvery = state.pace === 'challenge' ? 1.65 : 2.25
      if (laserClock >= fireEvery) {
        laserClock = 0
        newBullets.push({
          id: `eb-${target.id}-${Math.round(elapsed * 1000)}`,
          x,
          y: y + 5,
          speed: state.pace === 'challenge' ? 34 : miniBossBulletSpeed,
        })
        if (!extraCues.includes('bossLaser')) extraCues.push('bossLaser')
      }
      targets.push({
        ...target,
        x,
        y,
        roamX,
        roamY,
        roamClock,
        laserClock,
      })
      continue
    }

    // Variant 1 mini-boss: descends at 0.5 speed, smashes player once without losing HP, backs out, then chases again.
    if (target.carrier) {
      const ramState = target.ramState ?? 'chase'
      if (ramState === 'retreat') {
        const nextY = target.y - miniBossRetreatSpeed * empFactor * dt
        if (nextY <= miniBossRetreatY) {
          targets.push({ ...target, y: miniBossRetreatY, ramState: 'chase' })
        } else {
          targets.push({ ...target, y: nextY, ramState: 'retreat' })
        }
        continue
      }
      const y = target.y + speed * miniBossRamSpeed * dt
      const dx = playerX - target.x
      const desiredRate = Math.min(chaseSpeed * 0.75, Math.abs(dx) * 0.045)
      const stepX = Math.sign(dx) * Math.min(Math.abs(dx), desiredRate * dt)
      const x = Math.max(12, Math.min(88, target.x + stepX))
      if (y >= defenseLine) {
        ramHits.push({ id: target.id, x })
        targets.push({ ...target, x, y: defenseLine - 1, ramState: 'retreat' })
        continue
      }
      targets.push({ ...target, x, y, ramState: 'chase' })
      continue
    }

    // Minor enemies: descend and drift slowly toward the player while avoiding stacking into a straight vertical line.
    const kindSpeed = target.kind === 'dart' ? 1.45 : 1
    const y = target.y + speed * kindSpeed * dt
    if (y >= defenseLine) {
      breached.push(target)
      continue
    }
    const dx = playerX - target.x
    const desiredRate = Math.min(chaseSpeed, Math.abs(dx) * 0.045)
    let vx = Math.sign(dx) * desiredRate
    let hasSeparation = false
    for (const other of state.targets) {
      if (other.id === target.id || other.boss) continue
      if (Math.abs(other.y - target.y) < 30 && Math.abs(other.x - target.x) < 12) {
        const sepDir = target.x === other.x ? (target.id < other.id ? -1 : 1) : Math.sign(target.x - other.x)
        vx += sepDir * 1.1 * empFactor
        hasSeparation = true
      }
    }
    let stepX = vx * dt
    if (!hasSeparation && Math.abs(stepX) > Math.abs(dx)) stepX = dx
    const x = Math.max(10, Math.min(90, target.x + stepX))
    targets.push({ ...target, x, y })
  }

  let lost = breached.length + ramHits.length
  let shields = state.shields
  let bossLaser = state.bossLaser
  let bossFeedback = ramHits.length ? { tone: 'miss', text: 'Carrier smashed shields!', at: elapsed } : null

  // Advance Variant 2 laser bullets straight downward; hit player if not dodged.
  const nextEnemyBullets = []
  for (const bullet of [...(state.enemyBullets ?? []), ...newBullets]) {
    const nextY = bullet.y + (bullet.speed ?? miniBossBulletSpeed) * empFactor * dt
    if (nextY >= defenseLine) {
      if (Math.abs(playerX - bullet.x) <= miniBossBulletHitHalfWidth) {
        lost += 1
        bossFeedback = { tone: 'miss', text: 'Cruiser laser hit!', at: elapsed }
        extraEffects.push({ id: `ebh-${bullet.id}`, kind: 'breach', x: playerX, y: defenseLine, at: elapsed })
      }
      continue
    }
    nextEnemyBullets.push({ ...bullet, y: nextY })
  }

  // Advance falling power-up pickups; catch by moving player ship under them, harmless if missed.
  const nextPickups = []
  let pickupFeedback = null
  for (const pickup of (state.pickups ?? [])) {
    const nextY = pickup.y + pickupFallSpeed * dt
    const inCatchBand = nextY >= defenseLine - 4 && nextY <= defenseLine + 6
    if (inCatchBand && Math.abs(playerX - pickup.x) <= pickupCatchHalfWidth) {
      if (pickup.kind === 'repair') {
        if (shields < settings.shields) {
          shields += 1
          pickupFeedback = { tone: 'hit', text: 'Shield restored +1!', at: elapsed }
        } else {
          pickupFeedback = { tone: 'hit', text: 'Shields full!', at: elapsed }
        }
        if (!extraCues.includes('powerup')) extraCues.push('powerup')
      } else if (pickup.kind === 'emp') {
        empRemaining = empDuration
        pickupFeedback = { tone: 'hit', text: 'EMP active — enemies slowed!', at: elapsed }
        if (!extraCues.includes('emp')) extraCues.push('emp')
      } else if (pickup.kind === 'split') {
        splitRemaining = splitDuration
        pickupFeedback = { tone: 'hit', text: 'Twin Shot active — hit 2 ships!', at: elapsed }
        if (!extraCues.includes('powerup')) extraCues.push('powerup')
      }
      extraEffects.push({
        id: `pk-${pickup.id}`,
        kind: 'burst',
        x: pickup.x,
        y: defenseLine,
        carrier: false,
        special: pickup.kind,
        points: null,
        combo: 1,
        at: elapsed,
      })
      continue
    }
    if (nextY > defenseLine + 6) continue
    nextPickups.push({ ...pickup, y: nextY })
  }

  let pickupClock = (state.pickupClock ?? 0) + dt
  if (state.mode !== 'letters' && pickupClock >= pickupSpawnEvery && nextPickups.length < 2) {
    const picked = choosePickupKind({ ...state, shields, empRemaining, splitRemaining, pickups: nextPickups }, workingSeed)
    workingSeed = picked.seed
    if (picked.kind) {
      const rx = nextRandom(workingSeed)
      workingSeed = rx.seed
      nextPickups.push({
        id: `p-${Math.round(elapsed * 1000)}-${nextPickups.length}`,
        kind: picked.kind,
        x: 18 + rx.value * 64,
        y: 6,
      })
      pickupClock = 0
    }
  }

  const boss = targets.find(target => target.boss)

  if (!boss) {
    bossLaser = null
  } else if (bossLaser) {
    const remainingTime = bossLaser.timer - dt
    const sourceY = boss.y + 6
    if (bossLaser.phase === 'warning' && remainingTime <= 0) {
      const beams = bossLaser.beams ?? [bossLaser.beamX]
      const halfWidth = bossLaser.halfWidth ?? bossBeamHalfWidth
      const hitPlayer = beams.some(bx => Math.abs(playerX - bx) <= halfWidth)
      bossLaser = {
        ...bossLaser,
        phase: 'firing',
        timer: bossFireDuration,
        sourceX: boss.x,
        sourceY,
      }
      extraCues.push('bossLaser')
      if (hitPlayer) {
        lost += 1
        bossFeedback = { tone: 'miss', text: 'Mothership laser hit!', at: elapsed }
        extraEffects.push({ id: `bl-${Math.round(elapsed * 1000)}`, kind: 'breach', x: playerX, y: defenseLine, at: elapsed })
      } else {
        bossFeedback = { tone: 'hit', text: 'Laser dodged!', at: elapsed }
      }
    } else if (bossLaser.phase === 'firing' && remainingTime <= 0) {
      bossLaser = null
    } else {
      bossLaser = { ...bossLaser, timer: remainingTime, sourceX: boss.x, sourceY }
    }
  } else if (boss.y >= bossHoverY && boss.laserClock >= (boss.hp === 1 ? 3.5 : state.pace === 'challenge' ? 4.2 : 5.2)) {
    boss.laserClock = 0
    const primaryBeam = Math.max(16, Math.min(84, playerX))
    const twinBeams = boss.hp === 1 || (boss.hp <= 2 && state.pace === 'challenge')
    const beams = twinBeams
      ? [primaryBeam, primaryBeam > 50 ? Math.max(18, primaryBeam - 30) : Math.min(82, primaryBeam + 30)]
      : [primaryBeam]
    bossLaser = {
      id: `laser-${Math.round(elapsed * 1000)}`,
      sourceId: boss.id,
      ownerKind: 'boss',
      phase: 'warning',
      beamX: primaryBeam,
      beams,
      halfWidth: bossBeamHalfWidth,
      sourceX: boss.x,
      sourceY: boss.y + 6,
      timer: bossWarningDuration,
    }
    extraCues.push('warn')
    bossFeedback = { tone: 'miss', text: twinBeams ? 'Twin laser incoming!' : 'Laser incoming!', at: elapsed }
  }

  const activeFeedback = bossFeedback ?? pickupFeedback ?? (state.feedback && (state.feedback.at == null || elapsed - state.feedback.at < feedbackLifetime) ? state.feedback : null)
  const activeSpawnAlert = state.spawnAlert && elapsed - state.spawnAlert.at < spawnAlertDuration ? state.spawnAlert : null
  const activeEffects = [
    ...(state.effects ?? []).filter(effect => elapsed - effect.at < (effect.boss ? 1.45 : effect.carrier ? 0.9 : 0.75)),
    ...breached.map(ship => ({ id: `i-${ship.id}-${Math.round(elapsed * 1000)}`, kind: 'breach', x: ship.x, y: defenseLine, at: elapsed })),
    ...ramHits.map(hit => ({ id: `r-${hit.id}-${Math.round(elapsed * 1000)}`, kind: 'breach', x: hit.x, y: defenseLine, at: elapsed })),
    ...extraEffects,
  ]

  const activeLasers = (state.lasers ?? []).filter(l => elapsed - l.at < .4)
  let next = {
    ...state, seed: workingSeed, playerX, targets, elapsed, spawnClock: state.spawnClock + dt,
    shields: Math.max(0, shields - lost), combo: lost ? 0 : state.combo,
    lockedId: targets.some(target => target.id === state.lockedId) ? state.lockedId : null,
    laser: state.laser && elapsed - state.laser.at < .4 ? state.laser : null,
    lasers: activeLasers,
    feedback: activeFeedback,
    spawnAlert: activeSpawnAlert,
    effects: activeEffects,
    bossLaser,
    enemyBullets: nextEnemyBullets,
    pickups: nextPickups,
    pickupClock,
    empRemaining,
    splitRemaining,
    impactAt: lost ? elapsed : (state.impactAt !== null && elapsed - state.impactAt < 0.65 ? state.impactAt : null),
  }

  // Wait for the boss/mini-boss warning alert to finish before spawning it into the arena.
  if (state.pendingBoss) {
    if (activeSpawnAlert) return next
    const { boss: isBoss, carrier: isCarrier, miniBossVariant } = state.pendingBoss
    const spawned = spawn({ ...next, pendingBoss: null }, {
      y: isBoss ? 10 : 18,
      carrier: isCarrier,
      boss: isBoss,
      miniBossVariant,
      kind: isBoss ? 'boss' : 'carrier',
    })
    return sound(spawned, 'launch')
  }

  if (!next.shields) return finish(next, 'impact')
  if (lost) {
    const impactText = bossFeedback?.tone === 'miss' ? bossFeedback.text : (lost === 1 ? 'Shield hit' : lost + ' shield hits')
    next = sound({ ...next, feedback: { tone: 'miss', text: impactText, at: elapsed } }, ...(extraCues.length ? [...extraCues, 'impact'] : ['impact']))
  } else if (extraCues.length) {
    next = sound(next, ...extraCues)
  }

  if (endless && !targets.length && !next.remaining && !next.pendingBoss && !next.effects.some(e => e.kind === 'death' && e.boss)) {
    const nextWave = state.wave + 1
    return sound({
      ...next,
      phase: 'countdown',
      wave: nextWave,
      remaining: isMainBossWave(nextWave) ? 1 : isMiniBossWave(nextWave) ? 2 : Math.min(8, nextWave),
      countdown: countdownSeconds,
      laser: null,
      bossLaser: null,
      enemyBullets: [],
      lastLetter: null,
      feedback: null,
      carrierSent: false,
    }, ...(lost ? ['impact', 'countdown'] : ['countdown']))
  }

  const activeMiniBoss = targets.find(target => target.carrier && !target.boss)
  const isSpecialRound = Boolean(boss || activeMiniBoss || (endless && (isMainBossWave(state.wave) || isMiniBossWave(state.wave))))
  const minorCount = targets.filter(target => !target.boss && !target.carrier).length
  const maxMinors = isSpecialRound ? (state.pace === 'challenge' ? 3 : 2) : settings.maxTargets

  // Mothership periodically summons minion scouts from its hangar bays (capped at 1-3 minor enemies in special rounds).
  if (boss && boss.y >= bossHoverY && boss.summonClock >= (state.pace === 'challenge' ? 5.2 : 6.2) && minorCount < maxMinors) {
    const side = boss.scoutsLaunched % 2 === 0 ? -1 : 1
    next = {
      ...next,
      targets: targets.map(target => target.id === boss.id
        ? { ...target, summonClock: 0, scoutsLaunched: target.scoutsLaunched + 1 }
        : target),
    }
    return spawn(next, { y: boss.y + 8, lane: Math.max(14, Math.min(86, boss.x + side * 26)), deployed: true })
  }

  // Variant 1 mini-boss carrier deploys up to 2 flank scouts as it descends (capped at 1-3 minor enemies).
  const carrier = targets.find(target => target.carrier && target.miniBossVariant !== 'laser' && target.ramState !== 'retreat' && target.scoutsLaunched < 2 &&
    target.y >= 27 + target.scoutsLaunched * 11)
  if (carrier && minorCount < maxMinors) {
    const side = carrier.scoutsLaunched === 0 ? -1 : 1
    next = {
      ...next,
      targets: targets.map(target => target.id === carrier.id ? { ...target, scoutsLaunched: target.scoutsLaunched + 1 } : target),
    }
    return spawn(next, { y: carrier.y + 3, lane: Math.max(12, Math.min(88, carrier.x + side * 16)), deployed: true })
  }

  const spawnEvery = endless ? Math.max(3.5, settings.spawnEvery - level * .35) : settings.spawnEvery
  const canSpawnMore = isSpecialRound ? minorCount < maxMinors : targets.length < settings.maxTargets
  if ((!endless || next.remaining > 0) && (!targets.length || (canSpawnMore && next.spawnClock >= spawnEvery))) {
    const sendCarrier = state.mode === 'words' && !next.carrierSent && elapsed >= 20
    return spawn(next, { carrier: sendCarrier })
  }
  return next
}

export function gameReducer(state, action) {
  switch (action.type) {
    case 'CONFIGURE': return initialGame({ ...state, ...action })
    case 'START': return sound({ ...initialGame(state), phase: 'countdown', countdown: countdownSeconds, remaining: 1, seed: action.seed >>> 0, audio: state.audio }, 'countdown')
    case 'PAUSE':
      return ['playing', 'countdown'].includes(state.phase) ? { ...state, phase: 'paused', pausedPhase: state.phase, laser: null } : state
    case 'RESUME': return state.phase === 'paused' ? { ...state, phase: state.pausedPhase } : state
    case 'END': return ['playing', 'countdown', 'paused'].includes(state.phase) ? finish(state) : state
    case 'RESET': return initialGame(state)
    case 'INPUT': return state.phase === 'playing' ? acceptLetter(state, action.letter, action.fromX) : state
    case 'TICK': {
      const dt = typeof action.dt === 'number' && Number.isFinite(action.dt) && action.dt > 0
        ? Math.min(0.25, action.dt)
        : tickMs / 1000
      if (state.phase === 'playing') return advanceFlight(state, action.playerX, dt)
      if (state.phase !== 'countdown') return state
      const playerX = typeof action.playerX === 'number' && Number.isFinite(action.playerX)
        ? Math.max(12, Math.min(88, action.playerX))
        : (state.playerX ?? 50)
      const keepElapsed = state.mode === 'endless' && state.wave > 1
      const elapsed = keepElapsed ? state.elapsed + dt : state.elapsed
      const activeEffects = keepElapsed
        ? (state.effects ?? []).filter(effect => elapsed - effect.at < (effect.boss ? 1.45 : effect.carrier ? 0.9 : 0.75))
        : (state.effects ?? [])
      const activeLasers = keepElapsed ? (state.lasers ?? []).filter(l => elapsed - l.at < .4) : []
      const countdownState = {
        ...state,
        playerX,
        elapsed,
        effects: activeEffects,
        lasers: activeLasers,
        laser: keepElapsed && state.laser && elapsed - state.laser.at < .4 ? state.laser : null,
        impactAt: keepElapsed && state.impactAt !== null && elapsed - state.impactAt < 0.65 ? state.impactAt : null,
      }
      const countdown = state.countdown - dt
      if (countdown <= 0) return beginFlight(countdownState)
      const next = { ...countdownState, countdown }
      return Math.ceil(countdown) < Math.ceil(state.countdown) ? sound(next, 'countdown') : next
    }
    default: return state
  }
}

export const SHIP_SKINS = [
  { id: 'classic', name: 'Classic Blue', minScore: 0, requirement: 'Unlocked' },
  { id: 'emerald', name: 'Emerald Wing', minScore: 2000, requirement: '2,000+ pts' },
  { id: 'gold', name: 'Gold Ace', minScore: 5000, requirement: '5,000+ pts' },
  { id: 'crimson', name: 'Crimson Striker', minScore: 10000, requirement: '10,000+ pts' },
  { id: 'nova', name: 'Nova Sovereign', minScore: 20000, bossUnlock: true, requirement: 'Beat Mothership or 20,000 pts' },
]

function isGuestUser(user) {
  return !user || user.role === 'guest'
}

function storageScope(user) {
  try {
    if (isGuestUser(user)) {
      return {
        store: globalThis.sessionStorage ?? null,
        prefix: `guest:${user?.id || 'anon'}:`,
        legacyFallback: false,
      }
    }
    return {
      store: globalThis.localStorage ?? null,
      prefix: `user:${user.id}:`,
      legacyFallback: true,
    }
  } catch {
    return { store: null, prefix: '', legacyFallback: false }
  }
}

function readScoped(baseKey, user) {
  const { store, prefix, legacyFallback } = storageScope(user)
  if (!store) return null
  try {
    const scoped = store.getItem(`${prefix}${baseKey}`)
    if (scoped !== null) return scoped
    return legacyFallback ? store.getItem(baseKey) : null
  } catch {
    return null
  }
}

function writeScoped(baseKey, value, user) {
  const { store, prefix } = storageScope(user)
  if (!store) return
  try {
    store.setItem(`${prefix}${baseKey}`, String(value))
  } catch { /* Storage is optional. */ }
}

export function readHighestArcadeScore(user) {
  let highest = 0
  for (const mode of Object.keys(GAME_MODES)) {
    for (const pace of Object.keys(PACES)) {
      for (const input of ['camera', 'keyboard']) {
        highest = Math.max(highest, readArcadeBest(mode, pace, input, user))
      }
    }
  }
  return highest
}

export function readMothershipDefeated(user) {
  return readScoped('asignx-arcade-boss-defeated', user) === 'true'
}

export function saveMothershipDefeated(user) {
  writeScoped('asignx-arcade-boss-defeated', 'true', user)
}

export function unlockedShipSkins(highestScore = 0, bossDefeated = false) {
  return SHIP_SKINS.filter(skin =>
    skin.minScore === 0
    || highestScore >= skin.minScore
    || (skin.bossUnlock && bossDefeated),
  ).map(skin => skin.id)
}

export function readSelectedShipSkin(unlocked = ['classic'], user) {
  const saved = readScoped('asignx-arcade-skin', user)
  return saved && unlocked.includes(saved) ? saved : 'classic'
}

export function saveSelectedShipSkin(skinId, user) {
  writeScoped('asignx-arcade-skin', skinId, user)
}

export function readFeaturedShipSkins(unlocked = ['classic'], user) {
  try {
    const raw = JSON.parse(readScoped('asignx-arcade-hall-ships', user) || '[]')
    if (Array.isArray(raw)) {
      const valid = [...new Set(raw)].filter(id => unlocked.includes(id)).slice(0, 5)
      if (valid.length) return valid
    }
  } catch { /* Storage is optional. */ }
  return unlocked.slice(0, 5)
}

export function saveFeaturedShipSkins(ids, unlocked = ['classic'], user) {
  const valid = [...new Set(Array.isArray(ids) ? ids : [])].filter(id => unlocked.includes(id)).slice(0, 5)
  writeScoped('asignx-arcade-hall-ships', JSON.stringify(valid), user)
  return valid
}

export function arcadeAccuracy(state) {
  return state.shots ? Math.round((state.hits / state.shots) * 100) : 0
}
export function arcadeBestKey(mode, pace, input) {
  return input === 'keyboard' ? `asignx-arcade-best-${mode}-${pace}` : `asignx-arcade-best-${mode}-${pace}-camera`
}
export function readArcadeBest(mode, pace, input, user) {
  const n = Number(readScoped(arcadeBestKey(mode, pace, input), user))
  return Number.isFinite(n) && n > 0 ? n : 0
}
export function saveArcadeBest(mode, pace, input, score, user) {
  writeScoped(arcadeBestKey(mode, pace, input), score, user)
}
