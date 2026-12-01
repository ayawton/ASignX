import { Router } from 'express';
import type { Sql } from 'postgres';
import { connection } from './db/index.js';
import { guestConnection } from './db/learnerConnection.js';

/** Monday midnight in Asia/Manila, represented as UTC instants; end is exclusive. */
export function leaderboardWeek(now = new Date()) {
    const local = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const monday = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - (local.getUTCDay() + 6) % 7);
    const start = new Date(monday - 8 * 60 * 60 * 1000);
    return { start, end: new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000) };
}

export async function weeklyRankings(sql: Sql, userId: string, limit: number, now = new Date()) {
    const { start, end } = leaderboardWeek(now);
    // A single statement gives the visible list and private standing one consistent snapshot.
    const [result] = await sql`
        with totals as (
            select e.user_id,sum(a.amount)::bigint as score from xp_awards a
            join enrollments e on e.id=a.enrollment_id
            where a.awarded_at >= ${start} and a.awarded_at < ${end} group by e.user_id
        ), candidates as (
            select p.id,p.display_name,p.avatar,p.featured_achievements,p.leaderboard_visible,
                coalesce(t.score,0) as score
            from profiles p join auth.users u on u.id=p.id left join totals t on t.user_id=p.id
            where p.role='learner' and not u.is_anonymous
        ), ranked as (
            select *,rank() over(order by score desc)::int as rank
            from candidates where leaderboard_visible and score>0
        ), page as (
            select * from ranked order by score desc,lower(display_name),id limit ${limit}
        )
        select jsonb_build_object(
            'entries',coalesce((select jsonb_agg(jsonb_build_object(
                'rank',r.rank,'display_name',r.display_name,'avatar',r.avatar,'score',r.score,
                'is_current_user',r.id=${userId}::uuid,
                'featured_achievements',coalesce((select jsonb_agg(jsonb_build_object(
                    'id',a.id,'name',a.name,'icon',a.icon,'metric',a.metric,'tier',a.tier,'badge_design',a.badge_design
                ) order by f.position)
                from jsonb_array_elements_text(r.featured_achievements) with ordinality f(id,position)
                join profile_achievements pa on pa.user_id=r.id and pa.achievement_id::text=f.id
                join achievements a on a.id=pa.achievement_id
                where a.status in ('published','retired') and not a.is_secret),'[]'::jsonb)
            ) order by r.score desc,lower(r.display_name),r.id) from page r),'[]'::jsonb),
            'total_participants',(select count(*)::int from ranked),
            'current_user',(select jsonb_build_object('score',c.score,'leaderboard_visible',c.leaderboard_visible,
                'rank',(select rank from ranked where id=c.id),
                'xp_to_next_rank',case when c.leaderboard_visible and c.score>0 then
                    (select min(score)-c.score from ranked where score>c.score) else null end,
                'in_entries',exists(select 1 from page where id=c.id)) from candidates c where c.id=${userId}::uuid)
        ) as board`;
    return { ...result?.board, period: 'week', starts_at: start.toISOString(), resets_at: end.toISOString(), timezone: 'Asia/Manila' };
}

export const leaderboard = Router();
leaderboard.get('/leaderboard', async (req, res) => {
    // Never read the persistent leaderboard from an isolated guest context.
    if (guestConnection.getStore() || res.locals.user.role === 'guest') {
        res.json({ guest: true }); return;
    }
    const raw = req.query.limit ?? '20';
    if (typeof raw !== 'string' || !/^[1-9]\d{0,2}$/.test(raw) || Number(raw) > 100) {
        res.status(400).json({ error: 'Choose a leaderboard limit from 1 to 100.' }); return;
    }
    const [profile] = await connection`select role from profiles where id=${res.locals.user.id}`;
    if (!profile || profile.role !== 'learner') {
        res.status(403).json({ error: 'Leaderboards are available in learner workspaces.' }); return;
    }
    res.json(await weeklyRankings(connection, res.locals.user.id, Number(raw)));
});
