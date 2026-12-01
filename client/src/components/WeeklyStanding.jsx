import { Link } from 'react-router-dom'
import useLeaderboard from '../data/useLeaderboard'
import { LeaderboardSkeleton } from './LeaderboardPanel'

export default function WeeklyStanding() {
    const { data, error, retry } = useLeaderboard(1)
    if (!data && !error) return <LeaderboardSkeleton compact />
    const current = data?.current_user
    return <section className="weekly-standing"><h2>Weekly standing</h2>
        {error ? <><p role="alert">Weekly standings are unavailable.</p><button className="text-link" type="button" onClick={retry}>Try again</button></>
            : data?.guest ? <p>Log in to join weekly rankings. Guest progress stays private.</p>
                : <><p className="standing-score">{current?.rank ? `#${current.rank} | ` : ''}{current?.score ?? 0} XP</p><p>{!current?.leaderboard_visible ? 'You are hidden from rankings.' : !current.rank ? 'Complete a lesson to join this week.' : current.xp_to_next_rank !== null ? `${current.xp_to_next_rank} XP to the next higher score.` : 'You have the highest score this week.'}</p></>}
        <Link className="text-link" to="/dashboard/leaderboard">View leaderboard</Link>
    </section>
}
