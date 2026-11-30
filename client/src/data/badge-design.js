export const badgeTiers = {
 starter: 'Starter',
 growing: 'Growing',
 steady: 'Steady',
 advanced: 'Advanced',
 expert: 'Expert',
 veteran: 'Veteran',
 elite: 'Elite',
 mastery: 'Mastery',
 legend: 'Legend',
 grandmaster: 'Grandmaster',
}
export const badgeTierOrder = Object.keys(badgeTiers)
export function badgeTierRank(tier) {
 const index = badgeTierOrder.indexOf(tier || 'starter')
 return index >= 0 ? index + 1 : 1
}
export const badgeShapes = {
 starter: 'Circle',
 growing: 'Shield',
 steady: 'Pentagon',
 advanced: 'Hexagon',
 expert: 'Octagon',
 veteran: 'Decagon',
 elite: '12-Pt Seal',
 mastery: '16-Pt Royal Seal',
 legend: 'Tiara Starburst',
 grandmaster: 'Sovereign Seal',
}
export const designOptions = {
 border: ['single', 'double', 'dotted', 'laurel'],
 pattern: ['solid', 'rays', 'stars', 'diamonds'],
 decoration: ['none', 'ribbon', 'wings', 'stars'],
 finish: ['classic', 'deep'],
}
export const defaultBadgeDesign = { version: 1, border: 'double', pattern: 'solid', decoration: 'none', finish: 'classic' }
export const badgeCategories = {
 completed_lessons: { label: 'Learning', icon: 'Book', ink: '#2962f5', light: '#edf3ff', tone: '#bfd1ff', vibrant: '#5b8cff', vividRim: '#8cb0ff' },
 successful_practices: { label: 'Practice', icon: 'Checklist', ink: '#14716c', light: '#eaf7f4', tone: '#b6ded5', vibrant: '#1fc4b5', vividRim: '#6be3d7' },
 total_xp: { label: 'Experience', icon: 'Lightning', ink: '#8b6513', light: '#fff8df', tone: '#f2d57a', vibrant: '#f5b82e', vividRim: '#ffda66' },
 streak_days: { label: 'Consistency', icon: 'Flame', ink: '#ab4c19', light: '#fff1e8', tone: '#f5c29e', vibrant: '#ff7a33', vividRim: '#ffaa75' },
 perfect_lessons: { label: 'Precision', icon: 'Target', ink: '#254168', light: '#edf2f8', tone: '#bdcce0', vibrant: '#4b7ec9', vividRim: '#87afe8' },
 completed_courses: { label: 'Courses', icon: 'Graduation cap', ink: '#307044', light: '#edf6ee', tone: '#badabb', vibrant: '#32c46a', vividRim: '#76e09e' },
}
export function normalizeBadgeDesign(value) {
 return Object.fromEntries(Object.entries(defaultBadgeDesign).map(([key, fallback]) =>
  [key, key === 'version' ? 1 : designOptions[key].includes(value?.[key]) ? value[key] : fallback]))
}
export function designSignature(badge) {
 if (!badge.badge_design) return null
 return JSON.stringify([badge.metric, badge.tier || 'starter', normalizeBadgeDesign(badge.badge_design)])
}
export function unusedBadgeDesign(badge, catalog, random = Math.random) {
 const used = new Set(catalog.filter(b => b.id !== badge.id).map(designSignature).filter(Boolean))
 used.add(designSignature(badge))
 const choices = []
 for (const border of designOptions.border) for (const pattern of designOptions.pattern)
  for (const decoration of designOptions.decoration) for (const finish of designOptions.finish) {
   const candidate = { version: 1, border, pattern, decoration, finish }
   if (!used.has(designSignature({ ...badge, badge_design: candidate }))) choices.push(candidate)
  }
 return choices.length ? choices[Math.floor(random() * choices.length)] : null
}
// Only an explicit admin action applies this suggestion. Never infer tiers while rendering.
export function suggestedBadgeTier(badge, catalog) {
 if (!badge.milestone_group?.trim()) return null
 const targets = [...new Set([...catalog.filter(b => b.id !== badge.id && b.metric === badge.metric &&
  b.milestone_group === badge.milestone_group.trim()).map(b => b.threshold), Number(badge.threshold)])].sort((a, b) => a - b)
 return badgeTierOrder[Math.min(badgeTierOrder.length - 1, targets.indexOf(Number(badge.threshold)))]
}
