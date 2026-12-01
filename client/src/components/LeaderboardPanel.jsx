import { Link } from 'react-router-dom'
import { Trophy } from 'lucide-react'
import { BadgeArt } from './Achievements'
import { SkeletonBlock, SkeletonGroup, SkeletonText } from './Skeleton'
import ProfileAvatar from './ProfileAvatar'

const number = value => new Intl.NumberFormat().format(value)
export function LeaderboardSkeleton({ compact = false }) {
    return <SkeletonGroup label="Loading weekly standings." className={compact ? 'weekly-standing' : 'leaderboard-list'}>
        {compact ? <SkeletonText lines={3} /> : Array.from({ length: 5 }, (_, index) => <div key={index} className="leaderboard-row"><SkeletonBlock width={24} /><div className="leaderboard-person"><SkeletonBlock width={40} height={40} radius="circle" /><SkeletonText /></div><SkeletonBlock width={60} /></div>)}
    </SkeletonGroup>
}
export function GuestLeaderboard() {
    return <div className="leaderboard-empty"><Trophy size={32} aria-hidden="true" /><h2>Learn together. Keep your progress.</h2><p>Log in to join weekly rankings and keep your learning progress. Guest sessions stay private.</p><div className="leaderboard-actions"><Link className="btn" to="/login?next=%2Fdashboard%2Fleaderboard">Log in</Link><Link className="btn btn-secondary" to="/register?next=%2Fdashboard%2Fleaderboard">Create account</Link></div></div>
}
export function PersonalStanding({ current }) {
    if (!current) return null
    const visible = current.leaderboard_visible
    return <section className="weekly-standing" aria-labelledby="your-standing-title">
        <h2 id="your-standing-title">Your standing</h2>
        <p className="standing-score">{current.rank ? `#${number(current.rank)} | ` : ''}{number(current.score)} XP this week</p>
        {!visible ? <><p>You are hidden from rankings. Your weekly XP stays private.</p><Link className="text-link" to="/dashboard/profile#leaderboard-visibility">Manage visibility</Link></>
            : !current.rank ? <><p>Complete a lesson to join this week.</p><Link className="text-link" to="/dashboard/learn">Continue learning</Link></>
                : current.xp_to_next_rank !== null ? <p>{number(current.xp_to_next_rank)} XP to the next higher score.</p> : <p>You have the highest score this week. Keep learning at your own pace.</p>}
    </section>
}
export function RankingList({ entries }) {
    return <div className="leaderboard-list" role="table" aria-label="Weekly XP rankings">
        <div className="leaderboard-row leaderboard-column-head" role="row"><span role="columnheader">Rank</span><span role="columnheader" className="leaderboard-person">Learner</span><span role="columnheader">Weekly XP</span></div>
        {entries.map((entry, index) => <div key={`${index}-${entry.display_name}`} className={`leaderboard-row${entry.is_current_user ? ' is-you' : ''}`} role="row">
            <span role="cell" className="leaderboard-rank">{number(entry.rank)}</span>
            <span role="cell" className="leaderboard-person"><ProfileAvatar avatar={entry.avatar} /><span className="leaderboard-name">{entry.display_name}{entry.is_current_user && <span className="leaderboard-you">You</span>}</span><span className="leaderboard-badges">{entry.featured_achievements.map(badge => <span key={badge.id} title={badge.name} role="img" aria-label={badge.name}><BadgeArt badge={badge} /></span>)}</span></span>
            <span role="cell" className="leaderboard-score">{number(entry.score)} <span>XP</span></span>
        </div>)}
    </div>
}
