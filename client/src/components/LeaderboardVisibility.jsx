import { useState } from 'react'

export default function LeaderboardVisibility({ profile, busy, onSave }) {
    const [visible, setVisible] = useState(Boolean(profile.leaderboard_visible))
    async function save(event) {
        event.preventDefault()
        const saved = await onSave({ leaderboard_visible: visible }, 'Leaderboard visibility updated.')
        if (saved) window.dispatchEvent(new Event('asignx:leaderboard-visibility'))
    }
    return <section id="leaderboard-visibility" className="profile-panel leaderboard-visibility" aria-labelledby="leaderboard-visibility-heading">
        <h2 id="leaderboard-visibility-heading">Leaderboard visibility</h2>
        <form onSubmit={save} aria-busy={busy}>
            <label className="leaderboard-visibility-label"><input type="checkbox" checked={visible} disabled={busy} onChange={event => setVisible(event.target.checked)} aria-describedby="leaderboard-privacy-description" />Show me on leaderboards</label>
            <p id="leaderboard-privacy-description">Show my name, avatar and featured badges to other learners. When hidden, I can still view rankings and see my weekly XP privately.</p>
            <p>Learners are visible by default. You can hide yourself at any time without changing your XP or learning progress.</p>
            <button className="btn" type="submit" disabled={busy || visible === Boolean(profile.leaderboard_visible)}>{busy ? 'Saving visibility' : 'Save visibility'}</button>
        </form>
    </section>
}
