import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const state = { data: null, error: '', refreshing: false, retry() {} }
globalThis.__leaderboardTest = state
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests/leaderboard', envPrefix: 'LEADERBOARD_TEST_', server: { middlewareMode: true }, appType: 'custom', plugins: [{
    name: 'leaderboard-state', enforce: 'pre',
    resolveId(source, importer) {
        if (importer?.replaceAll('\\', '/').endsWith('/Leaderboard.jsx') && source === '../data/useLeaderboard') return '\0leaderboard-state'
    },
    load(id) { if (id === '\0leaderboard-state') return 'export default ()=>globalThis.__leaderboardTest' },
}] })
try {
    const { default: Page } = await vite.ssrLoadModule('/src/pages/Leaderboard.jsx')
    const { default: Visibility } = await vite.ssrLoadModule('/src/components/LeaderboardVisibility.jsx')
    const visibility = renderToStaticMarkup(h(Visibility, { profile: { leaderboard_visible: true }, busy: false, onSave() {} }))
    assert.match(visibility, /checked=""/, 'Default-visible profiles have a checked visibility control')
    assert.match(visibility, /visible by default/)
    const render = () => renderToStaticMarkup(h(MemoryRouter, null, h(Page)))
    let html = render()
    assert.match(html, /aria-busy="true"/)
    assert.match(html, /leaderboard-row/)
    state.data = { guest: true }; html = render()
    assert.match(html, /Guest sessions stay private/)
    assert.match(html, /\/login\?next=/)
    assert.ok(!html.includes('Weekly XP rankings'))
    state.data = { starts_at: '2026-11-29T16:00:00Z', entries: [], total_participants: 0, current_user: { score: 0, leaderboard_visible: true, rank: null } }
    html = render(); assert.match(html, /A fresh week starts here/); assert.match(html, /Complete a lesson to join this week/)
    const entry = { rank: 3, display_name: '<script>alert(1)</script>', avatar: 'owl', score: 240, is_current_user: true, featured_achievements: [] }
    state.data = { ...state.data, entries: [entry], total_participants: 25, current_user: { score: 240, leaderboard_visible: true, rank: 3, xp_to_next_rank: 40 } }
    html = render()
    assert.match(html, /is-you/); assert.match(html, /40 XP to the next higher score/)
    assert.match(html, /Show more learners/)
    assert.ok(!html.includes('<script>'), 'Names are escaped')
    state.data.current_user = { score: 240, leaderboard_visible: false, rank: null }
    html = render(); assert.match(html, /Your weekly XP stays private/); assert.match(html, /Manage visibility/)
    state.error = 'We could not load the leaderboard.'
    html = render(); assert.match(html, /Previously loaded standings/); assert.match(html, /Try again/)
    state.data = null
    html = render(); assert.match(html, /role="alert"/); assert.ok(!html.includes('aria-busy="true"'))
    console.log('PASS leaderboard loading, guest, empty, private standing, ranking, stale/error and escaped names')
} finally { await vite.close(); delete globalThis.__leaderboardTest }
