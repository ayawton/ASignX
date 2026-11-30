import { useId } from 'react'
import { BookOpen, ClipboardCheck, Flame, Zap, Target, GraduationCap } from 'lucide-react'
import { badgeCategories, badgeTierRank, normalizeBadgeDesign } from '../data/badge-design'

const icons = {
 completed_lessons: BookOpen,
 successful_practices: ClipboardCheck,
 total_xp: Zap,
 streak_days: Flame,
 perfect_lessons: Target,
 completed_courses: GraduationCap,
}

const STAR_PATH = 'M0-5 1.5-1.5 5 0 1.5 1.5 0 5-1.5 1.5-5 0-1.5-1.5Z'

function polyPath(cx, cy, r, sides, offsetDeg = -90) {
 return Array.from({ length: sides }, (_, i) => {
  const a = ((i * 360) / sides + offsetDeg) * Math.PI / 180
  return `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`
 }).join('') + 'Z'
}

function starPath(cx, cy, rOut, rIn, points, offsetDeg = -90) {
 let d = ''
 for (let i = 0; i < points * 2; i++) {
  const a = ((i * 180) / points + offsetDeg) * Math.PI / 180
  const r = i % 2 === 0 ? rOut : rIn
  d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`
 }
 return d + 'Z'
}

const TIER_GEOMETRY = {
 starter: {
  outer: 'M64 14a48 48 0 1 1 0 96 48 48 0 1 1 0-96Z',
  inner: 'M64 23a39 39 0 1 1 0 78 39 39 0 1 1 0-78Z',
 },
 growing: {
  outer: 'M64 13l40 15v29c0 25-17 44-40 53C41 101 24 82 24 57V28Z',
  inner: 'M64 22l32 12v23c0 20-13 35-32 43C45 92 32 77 32 57V34Z',
 },
 steady: {
  outer: polyPath(64, 64, 49, 5, -90),
  inner: polyPath(64, 64, 39, 5, -90),
 },
 advanced: {
  outer: 'M64 11l44 25v52l-44 25-44-25V36Z',
  inner: 'M64 21l35 20v42l-35 20-35-20V41Z',
 },
 expert: {
  outer: polyPath(64, 62, 49, 8, -67.5),
  inner: polyPath(64, 62, 39, 8, -67.5),
 },
 veteran: {
  outer: polyPath(64, 62, 49, 10, -90),
  inner: polyPath(64, 62, 39, 10, -90),
  rivets: 'vertical',
 },
 elite: {
  outer: starPath(64, 64, 50, 43, 12),
  inner: 'M64 28a36 36 0 1 1 0 72 36 36 0 1 1 0-72Z',
  apexGem: true,
  dy: 2,
 },
 mastery: {
  outer: starPath(64, 64, 51, 44, 16),
  halo: starPath(64, 64, 53, 47, 16, -78.75),
  haloSoft: true,
  inner: 'M64 29a35 35 0 1 1 0 70 35 35 0 1 1 0-70Z',
  cardinals: 'studs',
  dy: 2,
 },
 legend: {
  outer: starPath(64, 67, 48, 39, 8),
  halo: starPath(64, 67, 52, 40, 8, -67.5),
  haloSoft: true,
  inner: 'M64 34a33 33 0 1 1 0 66 33 33 0 1 1 0-66Z',
  crown: 'tiara',
  goldRing: true,
  cardinals: 'small',
  dy: 5,
 },
 grandmaster: {
  outer: starPath(64, 69, 45, 39, 16),
  halo: starPath(64, 69, 54, 42, 12, -90),
  inner: 'M64 36a33 33 0 1 1 0 66 33 33 0 1 1 0-66Z',
  goldRing: true,
  crown: 'sovereign',
  cardinals: 'diamonds',
  dy: 7,
 },
}

export default function BadgeSvg({ badge, showHoloShine = false }) {
 const clip = 'badge-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
 const design = normalizeBadgeDesign(badge.badge_design)
 const palette = badgeCategories[badge.metric] || badgeCategories.completed_lessons
 const Icon = icons[badge.metric] || BookOpen
 const tier = badge.tier || 'starter'
 const tierRank = badgeTierRank(tier)
 const geom = TIER_GEOMETRY[tier] || TIER_GEOMETRY.starter
 const dy = geom.dy || 0

 const isDeep = design.finish === 'deep'
 const isVibrant = tierRank === 8
 const isShiny = tierRank === 9
 const isHolo = tierRank === 10

 const edge = isDeep ? '#18294c' : palette.ink
 const rimFill = isHolo
  ? `url(#${clip}_holo_rim)`
  : isShiny
   ? `url(#${clip}_shiny_rim)`
   : isVibrant
    ? (isDeep ? palette.vibrant : palette.vividRim)
    : (isDeep ? palette.tone : palette.light)
 const dishFill = isHolo
  ? `url(#${clip}_holo_dish)`
  : isDeep
   ? palette.light
   : '#ffffff'
 const decoFill = isHolo
  ? `url(#${clip}_holo_rim)`
  : isShiny
   ? `url(#${clip}_shiny_rim)`
   : isVibrant
    ? (isDeep ? palette.vibrant : palette.vividRim)
    : palette.tone
 const starDecoFill = isHolo
  ? `url(#${clip}_holo_gold)`
  : isShiny
   ? `url(#${clip}_shiny_gold)`
   : isVibrant
    ? '#ffe66d'
    : (isDeep ? '#ffe66d' : palette.ink)
 const patternStroke = isHolo ? `url(#${clip}_holo_halo)` : isShiny ? '#ffffff' : palette.ink
 const patternFill = isHolo ? `url(#${clip}_holo_halo)` : isShiny ? '#ffffff' : palette.ink
 const patternOpacity = isHolo ? '0.42' : isShiny ? '0.45' : isVibrant ? '0.26' : '0.18'
 const haloFill = isHolo
  ? `url(#${clip}_holo_halo)`
  : isShiny
   ? `url(#${clip}_shiny_halo)`
   : isVibrant
    ? palette.vibrant
    : (geom.haloSoft ? palette.tone : '#ffe66d')

 const holoClass = isHolo ? 'badge-holo-foil' : undefined
 const svgClass = `badge-svg${isHolo ? ' is-tier-holo' : isShiny ? ' is-tier-shiny' : isVibrant ? ' is-tier-vibrant' : ''}`

 return <svg className={svgClass} viewBox="0 0 128 144" fill="none" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
  <defs>
   <clipPath id={clip}><path d={geom.outer} /></clipPath>
   {isShiny && <>
    <linearGradient id={`${clip}_shiny_rim`} x1="0" y1="0" x2="1" y2="1">
     <stop offset="0%" stopColor="#ffffff" /><stop offset="30%" stopColor={palette.vividRim} />
     <stop offset="68%" stopColor={palette.vibrant} /><stop offset="100%" stopColor={palette.ink} />
    </linearGradient>
    <linearGradient id={`${clip}_shiny_halo`} x1="1" y1="0" x2="0" y2="1">
     <stop offset="0%" stopColor="#fff8d6" /><stop offset="50%" stopColor={palette.vividRim} /><stop offset="100%" stopColor={palette.vibrant} />
    </linearGradient>
    <linearGradient id={`${clip}_shiny_gold`} x1="0" y1="0" x2="1" y2="1">
     <stop offset="0%" stopColor="#fffbe0" /><stop offset="50%" stopColor="#ffe66d" /><stop offset="100%" stopColor="#d99a00" />
    </linearGradient>
    <linearGradient id={`${clip}_gloss`} x1="0" y1="0" x2="1" y2="0">
     <stop offset="0%" stopColor="#ffffff" stopOpacity="0" /><stop offset="50%" stopColor="#ffffff" stopOpacity="0.88" /><stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
    </linearGradient>
   </>}
   {isHolo && <>
    <linearGradient id={`${clip}_holo_halo`} x1="0" y1="0" x2="1" y2="1">
     <stop offset="0%" stopColor="#ff55d8" /><stop offset="22%" stopColor="#7b61ff" /><stop offset="46%" stopColor="#2ee6ff" />
     <stop offset="70%" stopColor="#4dff9e" /><stop offset="88%" stopColor="#ffe84d" /><stop offset="100%" stopColor="#ff6b6b" />
    </linearGradient>
    <linearGradient id={`${clip}_holo_rim`} x1="1" y1="0" x2="0" y2="1">
     <stop offset="0%" stopColor="#38f0ff" /><stop offset="28%" stopColor="#a66bff" /><stop offset="55%" stopColor="#ff61cf" />
     <stop offset="80%" stopColor="#ffe95c" /><stop offset="100%" stopColor="#48ff9b" />
    </linearGradient>
    <linearGradient id={`${clip}_holo_gold`} x1="0" y1="0" x2="1" y2="1">
     <stop offset="0%" stopColor="#fff58c" /><stop offset="35%" stopColor="#70f5ff" /><stop offset="70%" stopColor="#ff7ae5" /><stop offset="100%" stopColor="#ffe85c" />
    </linearGradient>
    <linearGradient id={`${clip}_holo_dish`} x1="0" y1="0" x2="1" y2="1">
     <stop offset="0%" stopColor="#ffffff" /><stop offset="50%" stopColor="#f3f8ff" /><stop offset="100%" stopColor="#fdf2ff" />
    </linearGradient>
    <linearGradient id={`${clip}_holo_band`} x1="0" y1="0" x2="1" y2="0">
     <stop offset="0%" stopColor="#ffffff" stopOpacity="0" /><stop offset="30%" stopColor="#52f2ff" stopOpacity="0.6" />
     <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="70%" stopColor="#ff6ee6" stopOpacity="0.6" /><stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
    </linearGradient>
   </>}
  </defs>

  {design.decoration === 'ribbon' && <g className={holoClass} fill={decoFill} stroke={edge} strokeWidth="3">
   <path d="M40 96 L31 136 L49 127 L61 137 L64 105 Z" />
   <path d="M88 96 L97 136 L79 127 L67 137 L64 105 Z" />
  </g>}
  {design.decoration === 'wings' && <g className={holoClass} fill={decoFill} stroke={edge} strokeWidth="3">
   <path d="M26 52 L5 36 L8 69 L28 81 Z M102 52 L123 36 L120 69 L100 81 Z" />
   <path d="M10 52 L24 64 M118 52 L104 64" strokeWidth="2.2" />
  </g>}

  {geom.halo && <path className={holoClass} d={geom.halo} fill={haloFill} stroke={edge} strokeWidth={geom.haloSoft && !isVibrant ? '2.6' : '3.2'} />}

  {geom.crown === 'sovereign' && <g className={holoClass} stroke={edge}>
   <path d="M40 28 L35 12 L49 20 L64 7 L79 20 L93 12 L88 28 Z" fill={isHolo ? `url(#${clip}_holo_gold)` : '#ffe66d'} strokeWidth="3.2" />
   <path d="M43 24 H85" strokeWidth="2" />
   <circle cx="35" cy="11" r="2.8" fill={isHolo ? `url(#${clip}_holo_gold)` : '#ffe66d'} strokeWidth="2" />
   <circle cx="64" cy="6" r="3.4" fill={isHolo ? `url(#${clip}_holo_gold)` : '#ffe66d'} strokeWidth="2" />
   <circle cx="93" cy="11" r="2.8" fill={isHolo ? `url(#${clip}_holo_gold)` : '#ffe66d'} strokeWidth="2" />
   <path d="M64 14 L67.2 18.5 L64 23 L60.8 18.5 Z" fill="#ffffff" strokeWidth="1" />
  </g>}
  {geom.crown === 'tiara' && <g stroke={edge}>
   <path d="M46 25 L49 14 L64 19 L79 14 L82 25 Z" fill={isShiny ? `url(#${clip}_shiny_gold)` : '#ffe66d'} strokeWidth="3" />
   <circle cx="64" cy="13" r="2.6" fill="#fff7c2" strokeWidth="2" />
  </g>}

  <path className={holoClass} d={geom.outer} fill={rimFill} stroke={edge} strokeWidth="4.2" />

  {design.pattern !== 'solid' && <g className={holoClass} clipPath={`url(#${clip})`} stroke={patternStroke} opacity={patternOpacity} strokeWidth="2">
   {design.pattern === 'rays' && Array.from({ length: 16 }, (_, i) => <path key={i} d={`M64 ${62 + dy}V6`} transform={`rotate(${i * 22.5} 64 ${62 + dy})`} />)}
   {design.pattern === 'stars' && [0, 1, 2, 3].flatMap(row => [0, 1, 2, 3].map(col => <path key={`${row}-${col}`} d={STAR_PATH} transform={`translate(${20 + col * 29} ${20 + row * 28}) scale(0.85)`} fill={patternFill} stroke="none" />))}
   {design.pattern === 'diamonds' && [0, 1, 2, 3].flatMap(row => [0, 1, 2, 3].map(col => <path key={`${row}-${col}`} d="m0-8 8 8-8 8-8-8Z" transform={`translate(${20 + col * 29} ${20 + row * 28})`} />))}
  </g>}

  {design.border === 'double' && <path d={geom.inner} fill={dishFill} stroke={edge} strokeWidth="1.8" />}
  {design.border === 'dotted' && <path d={geom.inner} fill={dishFill} stroke={edge} strokeWidth="1.8" strokeDasharray="3 3.5" />}
  {design.border === 'single' && <path d={geom.inner} fill={dishFill} stroke="none" />}
  {design.border === 'laurel' && <>
   <path d={geom.inner} fill={dishFill} stroke={edge} strokeWidth="1.6" />
   <g className={holoClass} stroke={edge} strokeWidth="1.8" fill={decoFill}>
    <path d={`M40 ${90 + dy} C22 ${76 + dy} 23 ${48 + dy} 40 ${34 + dy} M88 ${90 + dy} C106 ${76 + dy} 105 ${48 + dy} 88 ${34 + dy}`} fill="none" />
    {[0, 1, 2, 3].map(i => <g key={i} transform={`rotate(${i * 18 - 27} 64 ${62 + dy})`}>
     <ellipse cx="26" cy={62 + dy} rx="4.5" ry="2.2" transform={`rotate(32 26 ${62 + dy})`} />
     <ellipse cx="102" cy={62 + dy} rx="4.5" ry="2.2" transform={`rotate(-32 102 ${62 + dy})`} />
    </g>)}
   </g>
  </>}

  {geom.rivets === 'vertical' && <>
   <circle cx="64" cy="17.5" r="2.4" fill={edge} />
   <circle cx="64" cy="106.5" r="2.4" fill={edge} />
  </>}
  {geom.apexGem && <>
   <path d="M64 13 L68 18.5 L64 24 L60 18.5 Z" fill="#ffe66d" stroke={edge} strokeWidth="1.8" />
   <circle cx="20" cy="64" r="2.4" fill="#ffe66d" stroke={edge} strokeWidth="1.4" />
   <circle cx="108" cy="64" r="2.4" fill="#ffe66d" stroke={edge} strokeWidth="1.4" />
  </>}
  {geom.goldRing && <circle cx="64" cy={62 + dy} r="36.2" fill="none" stroke="#eab308" strokeWidth="2.6" />}
  {geom.cardinals === 'studs' && <g fill="#ffe66d" stroke={edge} strokeWidth="1.5">
   <circle cx="64" cy="19.5" r="3.2" /><circle cx="64" cy="108.5" r="3.2" />
   <circle cx="19.5" cy="64" r="3.2" /><circle cx="108.5" cy="64" r="3.2" />
  </g>}
  {geom.cardinals === 'small' && <g fill="#ffe66d" stroke={edge} strokeWidth="1.5">
   <path d="M64 103 L67 107 L64 111 L61 107 Z" />
   <path d="M19 67 L23 64 L27 67 L23 70 Z" />
   <path d="M101 67 L105 64 L109 67 L105 70 Z" />
  </g>}
  {geom.cardinals === 'diamonds' && <g fill="#ffe66d" stroke={edge} strokeWidth="1.5">
   <path d="M64 23 L67.5 27.5 L64 32 L60.5 27.5 Z" />
   <path d="M64 106 L67.5 110.5 L64 115 L60.5 110.5 Z" />
   <path d="M18 69 L22.5 65.5 L27 69 L22.5 72.5 Z" />
   <path d="M101 69 L105.5 65.5 L110 69 L105.5 72.5 Z" />
  </g>}

  <Icon x="45" y={43 + dy} width="38" height="38" stroke={palette.ink} strokeWidth="2.1" />

  {isShiny && <>
   <g clipPath={`url(#${clip})`}><rect className="badge-shiny-band" x="-40" y="0" width="44" height="144" fill={`url(#${clip}_gloss)`} /></g>
   <path className="badge-glint-star" d={STAR_PATH} transform="translate(96 34) scale(1.25)" fill="#ffffff" stroke={edge} strokeWidth="0.9" />
   <path className="badge-glint-star" d={STAR_PATH} transform="translate(30 96) scale(0.9)" fill="#fff7c2" stroke={edge} strokeWidth="0.8" style={{ animationDelay: '0.8s' }} />
  </>}
  {isHolo && showHoloShine && <>
   <g clipPath={`url(#${clip})`}><rect className="badge-holo-sweep" x="-45" y="0" width="56" height="144" fill={`url(#${clip}_holo_band)`} /></g>
   <path className="badge-glint-star" d={STAR_PATH} transform="translate(98 36) scale(1.4)" fill="#ffffff" stroke={edge} strokeWidth="0.9" />
   <path className="badge-glint-star" d={STAR_PATH} transform="translate(26 98) scale(1.1)" fill="#7ef9ff" stroke={edge} strokeWidth="0.8" style={{ animationDelay: '0.5s' }} />
   <path className="badge-glint-star" d={STAR_PATH} transform="translate(92 108) scale(0.9)" fill="#ff85ec" stroke={edge} strokeWidth="0.8" style={{ animationDelay: '1s' }} />
  </>}

  {design.decoration === 'stars' && <g className={holoClass} fill={starDecoFill} stroke={edge} strokeWidth="1.2">
   <path d={STAR_PATH} transform={`translate(45 ${96 + dy}) scale(1.05)`} />
   <path d={STAR_PATH} transform={`translate(64 ${101 + dy}) scale(1.25)`} />
   <path d={STAR_PATH} transform={`translate(83 ${96 + dy}) scale(1.05)`} />
  </g>}
 </svg>
}
