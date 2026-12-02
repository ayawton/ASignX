import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

process.env.DATABASE_URL ||= 'postgres://unused:unused@127.0.0.1:1/unused';
const { weeklyRankings, leaderboardWeek, leaderboard } = await import('../dist/leaderboard.js');
const { guestConnection } = await import('../dist/db/learnerConnection.js');
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('Philippine weekly boundaries cross UTC dates, Sunday and year boundaries correctly', () => {
    assert.deepEqual(leaderboardWeek(new Date('2026-12-06T15:59:59.999Z')), { start: new Date('2026-11-29T16:00:00Z'), end: new Date('2026-12-06T16:00:00Z') });
    assert.deepEqual(leaderboardWeek(new Date('2026-12-06T16:00:00Z')), { start: new Date('2026-12-06T16:00:00Z'), end: new Date('2026-12-13T16:00:00Z') });
    assert.equal(leaderboardWeek(new Date('2027-01-01T00:00:00Z')).start.toISOString(), '2026-12-27T16:00:00.000Z');
});

test('real SQL rankings default to visible, share ties and follow source XP deletion', async () => {
    const db = new PGlite();
    const sql = async (parts, ...args) => (await db.query(parts.reduce((text, part, i) => text + (i ? `$${i}` : '') + part, ''), args)).rows;
    const at = new Date('2026-12-01T01:00:00Z');
    try {
        await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
            create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean not null default false);
            create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
        const folders = (await readdir(new URL('../drizzle/', import.meta.url))).filter(folder=>folder<'20261202125609_relational_learning_transition').sort();
        const latest = folders.find(folder => folder.endsWith('_weekly_leaderboard'));
        for (const folder of folders.filter(folder => folder < latest)) await db.exec(await readFile(new URL(`../drizzle/${folder}/migration.sql`, import.meta.url), 'utf8'));
        for (let n = 1; n <= 6; n++) await db.query('insert into auth.users(id,email_confirmed_at,is_anonymous) values($1,now(),$2)', [id(n), n === 6]);
        await db.exec(`insert into courses(id,title,is_published) values('${id(10)}','Alphabet',true);
            insert into lessons(id,course_id,title,sort_order) values('${id(11)}','${id(10)}','A',1);
            update lessons set is_published=true where id='${id(11)}';`);
        for (let n = 1; n <= 6; n++) await db.query('insert into enrollments(id,user_id,course_id) values($1,$2,$3)', [id(20 + n), id(n), id(10)]);
        const award = (n, amount, date = at) => db.query(`insert into xp_awards(enrollment_id,lesson_id,source,amount,awarded_at) values($1,$2,'legacy',$3,$4)`, [id(20 + n), id(11), amount, date]);
        await award(1, 100);
        await db.exec(await readFile(new URL(`../drizzle/${latest}/migration.sql`, import.meta.url), 'utf8'));
        assert.equal((await db.query('select leaderboard_visible from profiles limit 1')).rows[0].leaderboard_visible, false);
        const singleLedger = folders.find(folder => folder.endsWith('_leaderboard_single_ledger'));
        await db.exec(await readFile(new URL(`../drizzle/${singleLedger}/migration.sql`, import.meta.url), 'utf8'));
        assert.ok((await db.query('select leaderboard_visible from profiles where id<>$1', [id(6)])).rows.every(row => row.leaderboard_visible), 'Existing registered learners become visible');
        await db.query('insert into auth.users(id,email_confirmed_at) values($1,now())', [id(7)]);
        assert.equal((await db.query('select leaderboard_visible from profiles where id=$1', [id(7)])).rows[0].leaderboard_visible, true, 'New learners are visible by default');
        await db.exec(`update profiles set leaderboard_visible=false where id='${id(4)}';
            update profiles set role='admin' where id='${id(5)}';`);
        await award(2, 100); await award(3, 40); await award(4, 500); await award(5, 999); await award(6, 999);
        await award(1, 900, new Date('2026-11-29T15:59:59Z'));
        await award(1, 900, new Date('2026-12-06T16:00:00Z'));
        await db.exec(`insert into achievements(id,code,name,description,metric,threshold,status,icon,is_secret) values
            ('${id(80)}','RANK_PUBLIC','Public earned badge','Earned publicly','total_xp',1,'published','xp',false),
            ('${id(81)}','RANK_SECRET','Private secret badge','Secret','total_xp',1,'published','xp',true),
            ('${id(82)}','RANK_UNEARNED','Unearned badge','Not earned','total_xp',100000,'published','xp',false);
            insert into profile_achievements(user_id,achievement_id) values('${id(1)}','${id(80)}'),('${id(1)}','${id(81)}') on conflict do nothing;
            update profiles set featured_achievements='["${id(80)}","${id(81)}","${id(82)}"]'::jsonb where id='${id(1)}';`);
        const board = await weeklyRankings(sql, id(3), 2, at);
        assert.deepEqual(board.entries.map(row => [row.rank, row.score]), [[1, 100], [1, 100]]);
        assert.equal(board.total_participants, 3);
        assert.equal(board.current_user.rank, 3);
        assert.equal(board.current_user.xp_to_next_rank, 60);
        assert.equal(board.current_user.in_entries, false);
        assert.ok(board.entries.every(row => !('id' in row) && !('email' in row)));
        assert.deepEqual(board.entries.find(row => row.featured_achievements.length)?.featured_achievements.map(badge => badge.name), ['Public earned badge'], 'Only earned non-secret featured badges are public');
        const hidden = await weeklyRankings(sql, id(4), 20, at);
        assert.equal(hidden.current_user.score, 500);
        assert.equal(hidden.current_user.rank, null);
        assert.equal(hidden.current_user.xp_to_next_rank, null);
        assert.ok(hidden.entries.every(row => !row.is_current_user));
        assert.equal((await db.query("select to_regclass('public.leaderboard_xp_awards') as ledger")).rows[0].ledger, null, 'Redundant ledger is removed');
        assert.equal((await db.query("select to_regprocedure('asignx_private.record_leaderboard_xp()') as writer")).rows[0].writer, null, 'Copying function is removed');
        await db.exec(`grant usage on schema auth to authenticated;set role authenticated;select set_config('request.jwt.claim.sub','${id(1)}',false);`);
        await assert.rejects(db.query('select enrollment_id from xp_awards'), /permission denied/i, 'Raw XP remains server-owned; public rankings use the safe API projection');
        await assert.rejects(db.query(`insert into xp_awards(enrollment_id,lesson_id,source,amount) values('${id(21)}','${id(11)}','legacy',99999)`), /permission denied/i);
        await db.exec('reset role');
        await assert.rejects(db.query('update xp_awards set amount=10000'), /immutable|updated/i);
        await db.exec(`update courses set is_published=false where id='${id(10)}'`);
        assert.equal((await weeklyRankings(sql, id(3), 20, at)).current_user.score, 40, 'Archiving preserves source XP and ranking');
        await db.exec(`delete from courses where id='${id(10)}'`);
        assert.equal((await db.query('select count(*)::int as count from xp_awards')).rows[0].count, 0);
        assert.equal((await weeklyRankings(sql, id(3), 20, at)).current_user.score, 0, 'Deleting test content removes its weekly ranking XP');
        await db.exec(`delete from auth.users where id='${id(3)}'`);
        assert.equal((await weeklyRankings(sql, id(3), 20, at)).current_user, null, 'Deleted accounts have no standing');
        const empty = await weeklyRankings(sql, id(1), 20, new Date('2027-02-01T00:00:00Z'));
        assert.deepEqual(empty.entries, []); assert.equal(empty.current_user.rank, null);
    } finally { await db.close(); }
});

test('guest route returns a private preview without querying persistent rankings', async () => {
    const handler = leaderboard.stack.find(layer => layer.route?.path === '/leaderboard').route.stack[0].handle;
    const res = { locals: { user: { id: id(6), role: 'guest' } }, json(body) { this.body = body; } };
    await guestConnection.run({ id: id(6), sql: () => { throw Error('Persistent access forbidden'); } }, () => handler({ query: {} }, res));
    assert.deepEqual(res.body, { guest: true });
});
