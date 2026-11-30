import assert from 'node:assert/strict'
import {
  arcadeAccuracy, chooseMiniBossVariant, defenseLine, GAME_MODES, gameReducer, initialGame, makeTarget,
  readHighestArcadeScore, readMothershipDefeated, saveArcadeBest, saveMothershipDefeated, unlockedShipSkins,
} from '../src/data/arcade.js'
import { createRecognitionEngine } from '../src/recognition/recognitionEngine.js'

const tick = game => gameReducer(game, { type: 'TICK' })
function launch(game = initialGame(), seed = 42) {
  game = gameReducer(game, { type: 'START', seed })
  assert.equal(game.phase, 'countdown')
  while (game.phase === 'countdown') game = tick(game)
  return game
}
const start = () => ({ ...launch(), targets: [
  makeTarget(1, 'STAR', 38), makeTarget(2, 'SUN', 22), makeTarget(3, 'HELLO', 17),
], nextId: 4 })
const sign = (game, letter) => gameReducer(game, { type: 'INPUT', letter })

let game = start()
game = sign(game, 'S')
assert.equal(game.lockedId, 1, 'STAR is closer than SUN')
assert.equal(game.targets.find(target => target.id === 1).typed, 1)
game = sign(game, 'U')
assert.equal(game.lockedId, 1, 'A wrong letter preserves the lock')
assert.equal(game.feedback.targetId, 1, 'Only the locked ship receives wrong-letter feedback')
assert.equal(sign(start(), 'X').feedback.targetId, undefined, 'An unmatched letter has no ship to flash')
assert.equal(game.targets.find(target => target.id === 1).typed, 1)
for (const letter of 'TAR') game = sign(game, letter)
assert.equal(game.lockedId, null)
assert.deepEqual(game.targets.map(target => target.word), ['SUN', 'HELLO'])
assert.equal(game.cleared, 1)
assert.equal(game.score, 175)

const entering = { ...start(), targets: [makeTarget(1, 'STAR'), makeTarget(2, 'SUN', 22)] }
assert.equal(sign(entering, 'S').lockedId, 2, 'The closer visible ship wins')
assert.equal(sign({ ...entering, targets: entering.targets.slice(0, 1) }, 'S').lockedId, 1, 'An entering ship can lock')
assert.equal(sign({ ...entering, targets: [makeTarget(1, 'STAR', -12)] }, 'S').lockedId, null)
assert.equal(sign({ ...entering, targets: [makeTarget(1, 'STAR', defenseLine)] }, 'S').lockedId, null)
assert.equal(sign({ ...entering, targets: [] }, 'S').lockedId, null)

const paused = gameReducer(sign(start(), 'S'), { type: 'PAUSE' })
assert.equal(sign(paused, 'T'), paused)
assert.equal(gameReducer(paused, { type: 'TICK' }), paused)
const approaching = { ...start(), lockedId: 1, targets: [{ ...makeTarget(1, 'STAR', defenseLine - .1), typed: 1 }] }
const impact = gameReducer(approaching, { type: 'TICK' })
assert.equal(impact.lockedId, null)
assert.equal(impact.shields, approaching.shields - 1)
assert.ok(!impact.targets.some(target => target.id === 1))

game = start()
for (const letter of 'HELLO') game = sign(game, letter)
assert.equal(game.cleared, 1, 'Repeated letters count as distinct inputs')
const engine = createRecognitionEngine(async () => ['L', .99], null, 15)
const hand = Array.from({ length: 21 }, (_, index) => [index / 100, index / 100, 0])
let time = 0
async function holdSign() {
  const letters = []
  for (let frame = 0; frame < 12; frame++) {
    const result = await engine.process({ Left: hand }, time += 70)
    letters.push(...result.emissions.map(item => item.label))
  }
  return letters
}
assert.deepEqual(await holdSign(), ['L'], 'A held sign produces one input')
for (let frame = 0; frame < 5; frame++) await engine.process({}, time += 70)
assert.deepEqual(await holdSign(), ['L'], 'Releasing and signing again produces a second input')

assert.ok(GAME_MODES.words.targets.length > 80)
assert.equal(new Set(GAME_MODES.words.targets).size, GAME_MODES.words.targets.length)
assert.ok(GAME_MODES.words.targets.every(word => /^[A-IK-Y]+$/.test(word)))
assert.notDeepEqual(launch(initialGame(), 42).bag, launch(initialGame(), 43).bag)

function clearShips(game) {
  for (const ship of game.targets) for (const letter of ship.word) game = sign(game, letter)
  return game
}
let endless = launch(initialGame({ mode: 'endless' }))
const first = endless.targets[0]
const firstStep = tick(endless).targets[0].y - first.y
assert.equal(endless.targets.length, 1)
assert.equal(first.word.length, 3)
const seen = new Set()
for (let frame = 0; frame < 3600 && endless.wave < 12; frame++) {
  if (endless.phase === 'playing' && endless.targets.length) {
    for (const ship of endless.targets) {
      if (!seen.has(ship.word)) seen.add(ship.word)
    }
    if (endless.wave === 2) {
      assert.ok(tick(endless).targets[0].y - endless.targets[0].y > firstStep)
    }
    endless = clearShips(endless)
  }
  endless = tick(endless)
}
assert.equal(endless.wave, 12)
assert.ok([...seen].some(word => word.length >= 9))

function waitForBossSpawn(state) {
  let current = state
  for (let i = 0; i < 20 && current.pendingBoss; i++) current = tick(current)
  return current
}

const carrierAlert = tick({
  ...initialGame({ mode: 'endless' }), phase: 'countdown', countdown: .25, wave: 5, remaining: 1,
})
assert.equal(carrierAlert.targets.length, 0, 'Mini-boss waits for warning alert to finish before spawning')
assert.equal(carrierAlert.spawnAlert?.kind, 'miniboss')
const carrierWave = waitForBossSpawn(carrierAlert)
const carrier = carrierWave.targets[0]
assert.ok(carrier.carrier)
assert.equal(carrier.hp, 2, 'Mini-boss carrier has 2 lives')
assert.match(carrier.word, /^[A-IK-Y]{6,8}$/)
let deployment = carrierWave
for (let frame = 0; frame < 200 && deployment.targets.length < 3; frame++) deployment = tick(deployment)
assert.equal(deployment.targets.length, 3)
assert.equal(deployment.targets[0].scoutsLaunched, 2)
for (const scout of deployment.targets.slice(1)) {
  assert.equal(scout.carrier, false)
  assert.match(scout.word, /^[A-IK-Y]{3,4}$/)
}
assert.notEqual(deployment.targets[1].word, deployment.targets[2].word)
// Clearing first word damages mini-boss to 1 HP; clearing second word destroys it
const damagedCarrier = clearShips(carrierWave)
assert.equal(damagedCarrier.targets.length, 1)
assert.equal(damagedCarrier.targets[0].hp, 1, 'Mini-boss survives first word with 1 HP left')
const destroyedCarrier = clearShips(damagedCarrier)
assert.ok(destroyedCarrier.effects.some(e => e.kind === 'death' && e.carrier), 'Carrier destruction spawns a death animation')
const clearedCarrier = tick(destroyedCarrier)
assert.equal(clearedCarrier.wave, 6)
assert.equal(clearedCarrier.targets.length, 0, 'A destroyed carrier cannot deploy further scouts')
const timedCarrier = tick({ ...launch(), elapsed: 20, targets: [] })
assert.ok(timedCarrier.targets[0].carrier)

assert.equal(tick({ ...launch(initialGame({ mode: 'endless' })), elapsed: 60 }).phase, 'playing')
assert.equal(tick({ ...launch(), elapsed: 59.75 }).phase, 'complete')
const finalImpact = tick({ ...endless, phase: 'playing', shields: 1, targets: [makeTarget(1, 'STAR', defenseLine - .1)] })
assert.equal(finalImpact.phase, 'complete')
assert.deepEqual(finalImpact.audio.cues, ['impact', 'end'])

assert.equal(arcadeAccuracy({ shots: 0, hits: 0 }), 0)
assert.equal(arcadeAccuracy({ shots: 10, hits: 8 }), 80)

let expiring = sign(start(), 'X')
assert.ok(expiring.feedback)
for (let i = 0; i < 8; i++) expiring = tick(expiring)
assert.equal(expiring.feedback, null, 'Feedback auto-clears after its lifetime')

const lowLeft = makeTarget(1, 'STAR', defenseLine - 5, 22)
const lowRight = makeTarget(2, 'SUN', defenseLine - 5, 78)
assert.ok(lowRight.x - lowLeft.x > 25, 'Approaching ships keep readable horizontal separation')

// Enemies chase the player's horizontal position instead of always heading to center
const chaserStart = { ...launch(), targets: [makeTarget(1, 'STAR', 20, 22)] }
const chasedRight = gameReducer(chaserStart, { type: 'TICK', playerX: 80 })
const chasedLeft = gameReducer(chaserStart, { type: 'TICK', playerX: 15 })
assert.ok(chasedRight.targets[0].x > chaserStart.targets[0].x, 'Enemy chases player to the right')
assert.ok(chasedLeft.targets[0].x < chaserStart.targets[0].x, 'Enemy chases player to the left')

// Wave 15 spawns a mini-boss carrier after its warning alert; Wave 10 spawns a 4-HP Mothership after its ! DANGER ! alert
const miniBoss15Alert = tick({ ...initialGame({ mode: 'endless' }), phase: 'countdown', countdown: .25, wave: 15, remaining: 1 })
assert.equal(miniBoss15Alert.spawnAlert?.kind, 'miniboss', 'Mini-boss wave triggers a spawn warning')
assert.equal(miniBoss15Alert.targets.length, 0, 'Mini-boss does not spawn before warning ends')
const miniBoss15 = waitForBossSpawn(miniBoss15Alert)
assert.ok(miniBoss15.targets[0].carrier && !miniBoss15.targets[0].boss, 'Wave 15 spawns a mini-boss carrier after alert')

const bossAlert = tick({ ...initialGame({ mode: 'endless' }), phase: 'countdown', countdown: .25, wave: 10, remaining: 1 })
assert.equal(bossAlert.spawnAlert?.kind, 'boss', 'Mothership wave triggers a ! DANGER ! spawn alert')
assert.equal(bossAlert.targets.length, 0, 'Mothership does not spawn before ! DANGER ! alert ends')
let bossWave = waitForBossSpawn(bossAlert)
assert.ok(bossWave.targets[0].boss && bossWave.targets[0].hp === 4, 'Wave 10 spawns a 4-HP Mothership after alert')
assert.ok(bossWave.targets[0].word.length >= 9, 'Mothership requires longer 9+ letter words')

// Mothership telegraphs a laser warning, fires, and can be dodged or hit
let warned = bossWave
for (let i = 0; i < 60 && !warned.bossLaser; i++) warned = gameReducer(warned, { type: 'TICK', playerX: 50 })
assert.equal(warned.bossLaser?.phase, 'warning', 'Mothership telegraphs its laser before firing')
assert.equal(warned.bossLaser.beamX, 50)

let dodged = warned
for (let i = 0; i < 15 && dodged.bossLaser?.phase === 'warning'; i++) dodged = gameReducer(dodged, { type: 'TICK', playerX: 80 })
assert.equal(dodged.bossLaser?.phase, 'firing')
assert.equal(dodged.shields, warned.shields, 'Moving out of the laser beam avoids damage')

let hitByLaser = warned
for (let i = 0; i < 15 && hitByLaser.bossLaser?.phase === 'warning'; i++) hitByLaser = gameReducer(hitByLaser, { type: 'TICK', playerX: 50 })
assert.equal(hitByLaser.bossLaser?.phase, 'firing')
assert.equal(hitByLaser.shields, warned.shields - 1, 'Staying inside the laser beam damages shields')

// Closest matching enemy gets priority even when another ship is partially typed/locked
const priorityState = {
  ...launch(),
  lockedId: 3,
  targets: [
    makeTarget(1, 'CAT', 55, 30),
    makeTarget(2, 'DOG', 42, 65),
    { ...makeTarget(3, 'TOMCAT', 20, 50), typed: 3 },
  ],
  nextId: 4,
}
const afterC = sign(priorityState, 'C')
assert.equal(afterC.lockedId, 1, 'Closest leading enemy CAT takes priority over further TOMCAT on C')
assert.equal(afterC.targets.find(t => t.id === 1).typed, 1)
assert.equal(afterC.targets.find(t => t.id === 3).typed, 3, 'TOMCAT keeps its partial progress')
const afterD = sign(afterC, 'D')
assert.equal(afterD.lockedId, 2, 'Player can switch to DOG with D without being trapped on one target')
assert.equal(afterD.targets.find(t => t.id === 2).typed, 1)

// Mothership stays stationary at center X=50 once hovered
let hoveredBoss = bossWave
for (let i = 0; i < 20; i++) hoveredBoss = gameReducer(hoveredBoss, { type: 'TICK', playerX: 80 })
assert.equal(hoveredBoss.targets.find(t => t.boss).x, 50, 'Mothership stays stationary at center')

// Power-ups fall down as collectible pickups (not enemies): catching activates them, missing deals zero damage
const repairPickupState = {
  ...start(),
  shields: 3,
  targets: [],
  pickups: [{ id: 'p-rep', kind: 'repair', x: 50, y: defenseLine - 4 }],
}
const afterRepair = gameReducer(repairPickupState, { type: 'TICK', playerX: 50 })
assert.equal(afterRepair.shields, 4, 'Catching a falling Shield Repair pickup restores +1 shield')
assert.equal(afterRepair.pickups.length, 0)

const missedPickupState = {
  ...start(),
  shields: 3,
  targets: [],
  pickups: [{ id: 'p-miss', kind: 'repair', x: 20, y: defenseLine + 4 }],
}
const afterMissedPickup = gameReducer(missedPickupState, { type: 'TICK', playerX: 80 })
assert.equal(afterMissedPickup.shields, 3, 'Missing a falling pickup does not damage shields')
assert.equal(afterMissedPickup.pickups.length, 0)

const empState = {
  ...start(),
  targets: [makeTarget(2, 'STAR', 20, 30)],
  pickups: [{ id: 'p-emp', kind: 'emp', x: 50, y: defenseLine - 4 }],
}
const afterEmp = gameReducer(empState, { type: 'TICK', playerX: 50 })
assert.equal(afterEmp.empRemaining, 5, 'Catching a falling EMP pickup activates 5s slow-mo')
const normalStep = tick({ ...start(), targets: [makeTarget(2, 'STAR', 20, 30)] }).targets[0].y - 20
const slowedStep = tick(afterEmp).targets[0].y - afterEmp.targets[0].y
assert.ok(slowedStep < normalStep * 0.5, 'EMP slows incoming enemies')

// Enraged Mothership (HP 1) fires twin laser beams
let enragedBoss = {
  ...hoveredBoss,
  bossLaser: null,
  targets: hoveredBoss.targets.map(t => t.boss ? { ...t, hp: 1, laserClock: 10 } : t),
}
enragedBoss = gameReducer(enragedBoss, { type: 'TICK', playerX: 50 })
assert.equal(enragedBoss.bossLaser?.beams?.length, 2, 'Enraged Mothership fires twin laser beams')

// Twin Shot (split) falling pickup hits two ships sharing the same next letter simultaneously (DAY + AREA on 'A')
const splitPickup = {
  ...start(),
  targets: [],
  pickups: [{ id: 'p-split', kind: 'split', x: 50, y: defenseLine - 4 }],
}
const withSplit = gameReducer(splitPickup, { type: 'TICK', playerX: 50 })
assert.equal(withSplit.splitRemaining, 8, 'Catching a falling Twin Shot pickup activates 8s dual targeting')

const dualTargets = {
  ...withSplit,
  lockedId: 10,
  targets: [
    { ...makeTarget(10, 'DAY', 48, 35), typed: 1 },
    makeTarget(11, 'AREA', 34, 65),
  ],
}
const afterDualA = sign(dualTargets, 'A')
assert.equal(afterDualA.lasers.length, 2, 'Twin Shot fires two simultaneous lasers')
assert.equal(afterDualA.targets.find(t => t.id === 10).typed, 2, 'DAY advances to Y left')
assert.equal(afterDualA.targets.find(t => t.id === 11).typed, 1, 'AREA advances to REA left')

// Ship skin unlock milestones
assert.deepEqual(unlockedShipSkins(0, false), ['classic'])
assert.deepEqual(unlockedShipSkins(2500, false), ['classic', 'emerald'])
assert.deepEqual(unlockedShipSkins(10500, false), ['classic', 'emerald', 'gold', 'crimson'])
assert.deepEqual(unlockedShipSkins(0, true), ['classic', 'nova'])

// Guest sessions are isolated from signed-in localStorage and from each other
function makeMemoryStore() {
  const map = new Map()
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => { map.set(key, String(val)) },
  }
}
const prevLocal = globalThis.localStorage
const prevSession = globalThis.sessionStorage
globalThis.localStorage = makeMemoryStore()
globalThis.sessionStorage = makeMemoryStore()
try {
  const learner = { id: 'learner-1', role: 'learner' }
  const guestA = { id: 'guest-a', role: 'guest' }
  const guestB = { id: 'guest-b', role: 'guest' }

  // Legacy unscoped learner score + scoped learner score do not leak into guest sessions
  globalThis.localStorage.setItem('asignx-arcade-best-endless-relaxed', '25000')
  globalThis.localStorage.setItem('asignx-arcade-boss-defeated', 'true')
  assert.equal(readHighestArcadeScore(learner), 25000, 'Signed-in learner preserves legacy local score')
  assert.equal(readMothershipDefeated(learner), true, 'Signed-in learner preserves legacy boss defeat')

  assert.equal(readHighestArcadeScore(guestA), 0, 'Guest session starts with 0 score')
  assert.equal(readMothershipDefeated(guestA), false, 'Guest session does not inherit boss defeat')
  assert.deepEqual(unlockedShipSkins(readHighestArcadeScore(guestA), readMothershipDefeated(guestA)), ['classic'])

  // Progress inside guestA stays in guestA only
  saveArcadeBest('words', 'relaxed', 'keyboard', 6000, guestA)
  saveMothershipDefeated(guestA)
  assert.equal(readHighestArcadeScore(guestA), 6000)
  assert.equal(readHighestArcadeScore(guestB), 0, 'New guest session starts fresh with 0 score')
  assert.equal(readMothershipDefeated(guestB), false, 'New guest session starts fresh without boss defeat')
} finally {
  globalThis.localStorage = prevLocal
  globalThis.sessionStorage = prevSession
}

// Smooth variable-dt ticking (60fps animation smoothing)
const smoothBase = start()
const smoothFrame = gameReducer(smoothBase, { type: 'TICK', playerX: 50, dt: 1 / 60 })
assert.ok(Math.abs((smoothFrame.elapsed - smoothBase.elapsed) - 1 / 60) < 1e-6, 'Variable dt advances elapsed smoothly')
const smoothMove = smoothFrame.targets[0].y - smoothBase.targets[0].y
const fullTickMove = tick(smoothBase).targets[0].y - smoothBase.targets[0].y
assert.ok(smoothMove > 0 && smoothMove < fullTickMove * 0.2, '60fps frame moves ship in small smooth increments')

// Slow horizontal tracking avoids collapsing enemies into a straight vertical line
let spreadState = {
  ...launch(),
  targets: [makeTarget(1, 'STAR', 12, 24), makeTarget(2, 'SUN', 20, 76)],
  nextId: 3,
}
for (let i = 0; i < 40; i++) spreadState = gameReducer(spreadState, { type: 'TICK', playerX: 50 })
const spreadA = spreadState.targets.find(t => t.id === 1)
const spreadB = spreadState.targets.find(t => t.id === 2)
assert.ok(spreadA && spreadB)
assert.ok(
  Math.abs(spreadA.x - spreadB.x) > 15,
  'Enemies drift slowly toward the player without collapsing into a straight line',
)

// Special-round difficulty balancing: at most 2 minor enemies (relaxed) or 3 (challenge) alongside bosses
let bossRelaxed = bossWave
let maxMinorsRelaxed = 0
for (let i = 0; i < 160; i++) {
  bossRelaxed = gameReducer({ ...bossRelaxed, shields: 5 }, { type: 'TICK', playerX: 14 })
  const minors = bossRelaxed.targets.filter(t => !t.boss && !t.carrier).length
  maxMinorsRelaxed = Math.max(maxMinorsRelaxed, minors)
}
assert.ok(maxMinorsRelaxed >= 1 && maxMinorsRelaxed <= 2, 'Relaxed special rounds cap minor enemies to 1-2')

let bossChallenge = { ...bossWave, pace: 'challenge', shields: 5 }
let maxMinorsChallenge = 0
for (let i = 0; i < 160; i++) {
  bossChallenge = gameReducer({ ...bossChallenge, shields: 5 }, { type: 'TICK', playerX: 14 })
  const minors = bossChallenge.targets.filter(t => !t.boss && !t.carrier).length
  maxMinorsChallenge = Math.max(maxMinorsChallenge, minors)
}
assert.ok(maxMinorsChallenge >= 1 && maxMinorsChallenge <= 3, 'Challenge special rounds cap minor enemies to 1-3')

// Variant 1 mini-boss (rammer): 0.5 speed, smashes player once without losing HP, backs out, then chases again
assert.equal(carrier.miniBossVariant, 'rammer', 'Wave 5 spawns Variant 1 rammer mini-boss')
const normalDescent = tick({ ...launch(initialGame({ mode: 'endless' })), wave: 5, targets: [makeTarget(99, 'STAR', 20, 50)] }).targets[0].y - 20
const rammerDescent = tick({ ...carrierWave, targets: [{ ...carrier, y: 20, x: 50, ramState: 'chase' }] }).targets[0].y - 20
assert.ok(Math.abs(rammerDescent / normalDescent - 0.5) < 0.01, 'Variant 1 mini-boss moves at 0.5 speed')

let rammerCycle = {
  ...carrierWave,
  shields: 5,
  targets: [{ ...carrier, y: defenseLine - 0.1, x: 50, hp: 2, ramState: 'chase' }],
}
rammerCycle = gameReducer(rammerCycle, { type: 'TICK', playerX: 50 })
assert.equal(rammerCycle.shields, 4, 'Variant 1 mini-boss smashes player shields once on contact')
assert.equal(rammerCycle.targets.length, 1, 'Variant 1 mini-boss stays alive after smashing')
assert.equal(rammerCycle.targets[0].hp, 2, 'Variant 1 mini-boss does not lose HP when smashing')
assert.equal(rammerCycle.targets[0].ramState, 'retreat', 'Variant 1 mini-boss backs out after smashing')

const yRightAfterSmash = rammerCycle.targets[0].y
rammerCycle = gameReducer(rammerCycle, { type: 'TICK', playerX: 50 })
assert.ok(rammerCycle.targets[0].y < yRightAfterSmash, 'Retreating mini-boss moves upward away from player')
assert.equal(rammerCycle.shields, 4, 'Retreating mini-boss does not deal repeated damage')

for (let i = 0; i < 40 && rammerCycle.targets[0].ramState === 'retreat'; i++) {
  rammerCycle = gameReducer(rammerCycle, { type: 'TICK', playerX: 50 })
}
assert.equal(rammerCycle.targets[0].ramState, 'chase', 'Variant 1 mini-boss resumes chasing after backing out')
assert.equal(rammerCycle.targets[0].hp, 2, 'Variant 1 mini-boss keeps full HP through backout cycle')

// Variant 2 mini-boss (laser cruiser): randomly roams playing field (does not chase player) and shoots straight laser from current X
// Find a seed that rolls 'laser' via the 50/50 random chance selector
let laserSeed = 1
while (chooseMiniBossVariant(laserSeed).variant !== 'laser') laserSeed++
const laserAlert = tick({ ...initialGame({ mode: 'endless' }), seed: laserSeed, phase: 'countdown', countdown: .25, wave: 5, remaining: 1 })
assert.equal(laserAlert.spawnAlert?.subtitle, 'LASER CRUISER INCOMING')
const laserWave = waitForBossSpawn(laserAlert)
const laserMiniBoss = laserWave.targets[0]
assert.equal(laserMiniBoss.miniBossVariant, 'laser', '50/50 chance can spawn Variant 2 laser mini-boss on mini-boss waves')

// Verify 50/50 distribution across 200 seeds produces a balanced mix of rammer and laser variants
let laserCount = 0
for (let s = 1; s <= 200; s++) {
  if (chooseMiniBossVariant(s * 9973).variant === 'laser') laserCount++
}
assert.ok(laserCount > 70 && laserCount < 130, `Expected ~50/50 mini-boss split across 200 seeds, got ${laserCount}/200 laser`)

let roamLeftPlayer = laserWave
let roamRightPlayer = laserWave
for (let i = 0; i < 12; i++) {
  roamLeftPlayer = gameReducer(roamLeftPlayer, { type: 'TICK', playerX: 12 })
  roamRightPlayer = gameReducer(roamRightPlayer, { type: 'TICK', playerX: 88 })
}
assert.equal(
  roamLeftPlayer.targets[0].x,
  roamRightPlayer.targets[0].x,
  'Variant 2 laser mini-boss moves randomly and does not chase playerX',
)
assert.notEqual(roamLeftPlayer.targets[0].x, laserMiniBoss.x, 'Variant 2 laser mini-boss actively roams the playing field')

let cruiserFired = laserWave
for (let i = 0; i < 20 && !cruiserFired.enemyBullets.length; i++) {
  cruiserFired = gameReducer(cruiserFired, { type: 'TICK', playerX: 88 })
}
assert.equal(cruiserFired.bossLaser, null, 'Variant 2 mini-boss uses laser bullets, not the Mothership warning beam')
assert.equal(cruiserFired.enemyBullets.length, 1, 'Variant 2 mini-boss fires a straight-down laser bullet')
const firedBullet = cruiserFired.enemyBullets[0]
const cruiserAfterFire = cruiserFired.targets.find(t => t.miniBossVariant === 'laser')
const cruiserNextTick = gameReducer(cruiserFired, { type: 'TICK', playerX: 88 })
const cruiserMoved = cruiserNextTick.targets.find(t => t.miniBossVariant === 'laser')
assert.ok(
  cruiserMoved.x !== cruiserAfterFire.x || cruiserMoved.y !== cruiserAfterFire.y,
  'Variant 2 mini-boss keeps roaming without pausing when firing laser bullets',
)
assert.equal(cruiserNextTick.enemyBullets[0].x, firedBullet.x, 'Laser bullet travels straight down at fixed X')
assert.ok(cruiserNextTick.enemyBullets[0].y > firedBullet.y, 'Laser bullet falls downward toward player')

let bulletHit = { ...cruiserFired, shields: 5, targets: [], enemyBullets: [{ ...firedBullet, y: defenseLine - 1 }] }
bulletHit = gameReducer(bulletHit, { type: 'TICK', playerX: firedBullet.x })
assert.equal(bulletHit.shields, 4, 'Standing in a Variant 2 laser bullet damages shields')
assert.equal(bulletHit.enemyBullets.length, 0)

let bulletDodge = { ...cruiserFired, shields: 5, targets: [], enemyBullets: [{ ...firedBullet, y: defenseLine - 1 }] }
const safeX = firedBullet.x > 50 ? 15 : 85
bulletDodge = gameReducer(bulletDodge, { type: 'TICK', playerX: safeX })
assert.equal(bulletDodge.shields, 5, 'Dodging a Variant 2 laser bullet avoids damage')
assert.equal(bulletDodge.enemyBullets.length, 0)

// Wave countdown keeps player position and lingering visual effects running in the background
const waveCountdown = {
  ...initialGame({ mode: 'endless' }),
  phase: 'countdown',
  wave: 2,
  countdown: 3,
  elapsed: 10,
  playerX: 50,
  effects: [{ id: 'b-wave', kind: 'burst', x: 50, y: 40, at: 9.8 }],
}
let afterCountdownTick = gameReducer(waveCountdown, { type: 'TICK', playerX: 72, dt: 0.25 })
assert.equal(afterCountdownTick.playerX, 72, 'Player can keep moving during wave countdown')
assert.equal(afterCountdownTick.elapsed, 10.25, 'Background animations advance during endless wave countdown')
for (let i = 0; i < 4; i++) afterCountdownTick = gameReducer(afterCountdownTick, { type: 'TICK', playerX: 72, dt: 0.25 })
assert.equal(afterCountdownTick.effects.length, 0, 'Burst effects finish and clear during wave countdown')

console.log('PASS Arcade targeting, repeated letters, shuffled vocabulary, chasing, mini-bosses, Mothership, power-ups, and ship skins')
