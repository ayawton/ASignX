import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Trophy } from 'lucide-react'
import useLeaderboard from '../data/useLeaderboard'
import { GuestLeaderboard, LeaderboardSkeleton, PersonalStanding, RankingList } from '../components/LeaderboardPanel'

export default function Leaderboard() {
    const [limit, setLimit] = useState(20)
    const { data, error, refreshing, retry } = useLeaderboard(limit)
    return <section className="studio-section leaderboard-page">
        <header className="leaderboard-heading"><div><h1>Weekly leaderboard</h1><p>A fresh start every Monday at 12:00 AM Philippine time.</p></div>{!data?.guest && <Link className="text-link" to="/dashboard/profile#leaderboard-visibility">Leaderboard visibility</Link>}</header>
        {data?.guest ? <GuestLeaderboard /> : <>
            {error && <div className="leaderboard-notice" role="alert"><p>{error} {data && 'Previously loaded standings are shown below.'}</p><button type="button" className="btn btn-secondary" onClick={retry}>Try again</button></div>}
            {!data ? !error && <LeaderboardSkeleton /> : <>
                <p className="leaderboard-period">Week of {new Date(data.starts_at).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', timeZone: 'Asia/Manila' })} | {data.total_participants} {data.total_participants === 1 ? 'learner' : 'learners'} participating{refreshing && ' | Updating standings'}</p>
                <div className="leaderboard-layout"><div>
                    {data.entries.length ? <RankingList entries={data.entries} /> : <div className="leaderboard-empty"><Trophy size={32} aria-hidden="true" /><h2>A fresh week starts here.</h2><p>No visible learners have earned XP this week yet.</p><Link className="btn" to="/dashboard/learn">Continue learning</Link></div>}
                    {data.entries.length < data.total_participants && limit < 100 && <button className="btn btn-secondary leaderboard-more" type="button" disabled={refreshing} onClick={() => setLimit(value => value + 20)}>Show more learners</button>}
                    <p className="leaderboard-footnote">Equal XP shares a rank. Replay XP counts at its existing reduced rate.{limit >= 100 && data.total_participants > 100 && ' Showing the first 100 learners; your standing is shown separately.'}</p>
                </div><aside><PersonalStanding current={data.current_user} /></aside></div>
            </>}
        </>}
    </section>
}
