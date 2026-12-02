import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { gamification, lessonAction, validUuid, activeRun } from './gamification.js';
import { lessonRecognition } from './lessonRecognition.js';
import { connection } from './db/index.js';
import { guestConnection, learnerConnection } from './db/learnerConnection.js';
import { leaderboard } from './leaderboard.js';
import { createCurriculumReader } from './curriculumRoutes.js';
import {readCurriculumCatalog} from './curriculumCatalog.js';
import {createLearningReader} from './learningRoutes.js';
import {learningSwitch} from './learningSwitch.js';
const sql = learnerConnection(connection);

export const personal = Router();
export async function authenticate(req: Request, res: Response, next: NextFunction) {
    const guest = guestConnection.getStore();
    if (guest) { res.locals.user = { id: guest.id, role: 'guest' }; next(); return; }
    const token = req.headers.authorization?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!token || token.startsWith('guest.')) { res.status(401).json({ error: 'Please log in.' }); return; }
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) { res.status(503).json({ error: 'Account service is not configured.' }); return; }
    const authStarted = performance.now();
    try {
        const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
        if (!response.ok) { res.status(response.status >= 500 ? 503 : 401).json({ error: 'Unable to verify your session. Please log in again.' }); return; }
        const user = await response.json() as { id?: string; email?: string; email_confirmed_at?: string; is_anonymous?: boolean };
        if (!user.id || !user.email_confirmed_at || user.is_anonymous === true) { res.status(401).json({ error: 'Confirm your email before continuing.' }); return; }
        res.locals.authDuration = (performance.now()-authStarted).toFixed(1);
        res.locals.user = user;
        next();
    } catch { res.status(503).json({ error: 'Account service is temporarily unavailable.' }); }
}
personal.use(authenticate);
personal.use(learningSwitch(sql,createLearningReader(sql)));
personal.use(createCurriculumReader(sql,process.env.ASIGNX_CURRICULUM_WRITES==='1'));
personal.use(leaderboard);
personal.use(['/lessons/:id/recognition','/lesson-recognition'],(_req,res,next)=>{
 if(process.env.ASIGNX_CURRICULUM_WRITES==='1'){res.status(409).json({error:'Use the updated curriculum camera controls.'});return;}
 next();
});
personal.use(lessonRecognition);
personal.use(gamification);
const uuid = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
personal.post('/lessons/:id/:action',async(req,res)=>{
 if(!validUuid(req.params.id)){res.status(400).json({error:'Choose a lesson.'});return;}
 const result=await lessonAction(res.locals.user.id,req.params.id,String(req.params.action),req.body??{});
 res.status(result.status).json(result.body);
});
personal.get('/lessons/:id', async (req, res) => {
    const lessonId = req.params.id as string;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(lessonId)) {
        res.status(400).json({ error: 'Choose a valid lesson.' }); return;
    }
    const [lesson] = await sql`select l.id, l.course_id, l.title, l.content, l.xp_reward, c.title as course_title
        from lessons l join courses c on c.id = l.course_id
        join enrollments e on e.course_id = c.id
        where l.id = ${lessonId} and l.is_published and c.is_published and e.user_id = ${res.locals.user.id}`;
    if (!lesson) { res.status(404).json({ error: 'Lesson unavailable. Choose a published lesson from your enrolled courses.' }); return; }
    const [signs, exercises, options, [progress], savedAnswers] = await Promise.all([
        sql`select s.id, s.gloss, s.meaning, s.instructions, s.demo_path
        from lesson_signs ls join signs s on s.id = ls.sign_id
        where ls.lesson_id = ${lessonId} and s.is_published order by ls.sort_order`,
        sql`select x.id, x.prompt, x.sort_order, x.answer_type, (x.sign_id is not null and x.answer_type not in ('recognition','fingerspelling')) as has_video, x.target_word, case when x.answer_type='recognition' then s.gloss end as target_sign, case when x.answer_type not in ('recognition','fingerspelling') and s.is_published then s.demo_path end as video_path from exercises x left join signs s on s.id=x.sign_id where x.lesson_id = ${lessonId} order by x.sort_order`,
        sql`select o.id, o.exercise_id, (o.sign_id is not null) as is_video, case when o.sign_id is not null then 'Video ' || o.sort_order else o.option_text end as option_text, o.sort_order, case when s.is_published then s.demo_path end as video_path
        from exercise_options o join exercises e on e.id = o.exercise_id left join signs s on s.id=o.sign_id
        where e.lesson_id = ${lessonId} order by o.sort_order`,
        sql`select lp.* from lesson_progress lp join enrollments e on e.id=lp.enrollment_id where lp.lesson_id=${lessonId} and e.user_id=${res.locals.user.id}`,
        sql`select distinct on (a.exercise_id) a.exercise_id,a.selected_option_id,a.response_text,a.recognition_confidence,a.is_correct
        from exercise_attempts a join enrollments e on e.id=a.enrollment_id join exercises x on x.id=a.exercise_id
        where x.lesson_id=${lessonId} and e.user_id=${res.locals.user.id}
        order by a.exercise_id,a.is_correct desc,a.attempted_at desc,a.id desc`
    ]);
    const run=await sql.begin(tx=>activeRun(tx,lessonId,res.locals.user.id));
    res.json({ ...lesson, run, signs, progress: progress ?? null, exercises: exercises.map(exercise => {
        const saved = savedAnswers.find(row => row.exercise_id===exercise.id);
        return { ...exercise, solved: saved?.is_correct ?? false, response_text: saved?.response_text ?? null, recognition_confidence: saved?.recognition_confidence ?? null, selected_option_id: ['recognition','fingerspelling'].includes(exercise.answer_type) ? null : saved?.selected_option_id ?? null, options: ['recognition','fingerspelling'].includes(exercise.answer_type) ? [] : options.filter(option => option.exercise_id === exercise.id) };
    }) });
});
personal.get('/courses/:id', async (req, res) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id as string)) {
        res.status(400).json({ error: 'Choose a valid course.' }); return;
    }
    const [course] = await sql`select c.id, c.title, c.description, c.cover_config->>'text' as cover_text, c.cover_config->>'style' as cover_style, c.cover_config->>'tone' as cover_tone, c.cover_config->>'font' as cover_font, c.cover_config->>'weight' as cover_weight, (c.cover_config->>'size')::int as cover_size, (c.cover_config->>'density')::int as cover_density, (c.cover_config->>'angle')::int as cover_angle, e.id as enrollment_id
        from courses c join enrollments e on e.course_id = c.id
        where c.id = ${req.params.id as string} and c.is_published and e.user_id = ${res.locals.user.id}`;
    if (!course) { res.status(404).json({ error: 'Course unavailable. Open a published course you are enrolled in.' }); return; }
    const lessons = await sql`select l.id, l.title, l.sort_order, l.xp_reward, lp.started_at, lp.completed_at,
        (select count(*)::int from exercises x where x.lesson_id=l.id) as question_count,
        (select count(*)::int from exercises x where x.lesson_id=l.id and exists(select 1 from exercise_attempts a where a.exercise_id=x.id and a.enrollment_id=${course.enrollment_id} and a.is_correct)) as solved_count
        from lessons l join courses c on c.id = l.course_id
        left join lesson_progress lp on lp.lesson_id = l.id and lp.enrollment_id = ${course.enrollment_id}
        where l.course_id = ${course.id} and l.is_published and c.is_published order by l.sort_order`;
    const { enrollment_id: _enrollmentId, ...details } = course;
    res.json({ ...details, lessons });
});

const PRESET_AVATARS = new Set(['wave', 'love', 'owl', 'fox', 'star', 'rocket', 'sprout', 'compass']);

async function readProfile(user: { id: string; email?: string }) {
 const [profile] = await sql`select id, display_name, role, timezone, avatar, featured_achievements, coalesce((to_jsonb(profiles)->>'leaderboard_visible')::boolean,false) as leaderboard_visible, created_at from profiles where id = ${user.id}`;
 if (!profile) throw new Error('Your account profile is not ready.');
 return { ...profile, role: guestConnection.getStore() ? 'guest' : profile.role, email: user.email };
}
async function readProgress(userId: string) {
    const [lessons, badges, [activity]] = await Promise.all([
        sql`select lp.lesson_id, l.title, lp.completed_at, lp.perfected_at, (select coalesce(sum(a.amount),0) from xp_awards a where a.enrollment_id=lp.enrollment_id and a.lesson_id=lp.lesson_id)::int as xp_earned from lesson_progress lp join enrollments e on e.id = lp.enrollment_id join lessons l on l.id = lp.lesson_id where e.user_id = ${userId}`,
        sql`select a.id, a.name, a.description, a.metric, a.threshold, a.icon, a.status, a.is_secret, a.hint, a.tier, a.milestone_group, a.badge_design, pa.unlocked_at
            from achievements a left join profile_achievements pa on pa.achievement_id=a.id and pa.user_id=${userId}
            where a.status='published' or pa.unlocked_at is not null
            order by pa.unlocked_at desc nulls last, a.name, a.id`,
        sql`select asignx_private.achievement_metrics(${userId}::uuid) as metrics`
    ]);
 const metrics = activity?.metrics ?? {};
 return { lessons, badges: badges.map(badge => badge.is_secret && !badge.unlocked_at
    ? { id: badge.id, name: 'Secret badge', description: badge.hint || 'Keep learning to discover this badge.', is_secret: true, hidden: true }
    : { ...badge, progress: metrics[badge.metric] ?? 0 }),
    achievements: badges.filter(badge => badge.unlocked_at), streak: metrics.streak_days ?? 0, xp: metrics.total_xp ?? 0 };
}
async function readEnrollments(userId: string) {
 const rows = await sql`select e.id, e.course_id, e.enrolled_at, c.title, c.description, c.cover_config->>'text' as cover_text, c.cover_config->>'style' as cover_style, c.cover_config->>'tone' as cover_tone, c.cover_config->>'font' as cover_font, c.cover_config->>'weight' as cover_weight, (c.cover_config->>'density')::int as cover_density, (c.cover_config->>'angle')::int as cover_angle, (c.cover_config->>'size')::int as cover_size, c.is_published,
 (select count(*)::int from lessons l where l.course_id=c.id and l.is_published) as total_lessons,
 (select count(*)::int from lesson_progress lp join lessons l on l.id=lp.lesson_id where lp.enrollment_id=e.id and lp.started_at is not null and l.course_id=c.id and l.is_published) as started_lessons,
 (select count(*)::int from lesson_progress lp join lessons l on l.id=lp.lesson_id where lp.enrollment_id=e.id and lp.completed_at is not null and l.course_id=c.id and l.is_published) as completed_lessons
 from enrollments e join courses c on c.id = e.course_id where e.user_id = ${userId} order by e.enrolled_at desc`;
 return rows;
}
async function readCourses() { return sql`select id,title,description,cover_config->>'text' as cover_text,(cover_config->>'size')::int as cover_size,(cover_config->>'angle')::int as cover_angle,(cover_config->>'density')::int as cover_density,cover_config->>'weight' as cover_weight,cover_config->>'font' as cover_font,cover_config->>'style' as cover_style,cover_config->>'tone' as cover_tone from courses where is_published order by title`; }


personal.get('/dashboard', async (req,res) => {
 const user = res.locals.user;
 const names = ['profile','progress','enrollments','courses'] as const;
 const started = performance.now();
 const catalog=req.query.curriculum==='1'?readCurriculumCatalog(sql,user.id):null;
 const results = await Promise.allSettled([readProfile(user),readProgress(user.id),
  catalog?catalog.then(rows=>rows.filter(row=>row.enrollment_id)):readEnrollments(user.id),
  catalog?catalog.then(rows=>rows.filter(row=>row.is_published)):readCourses()]);
 const resources: Record<string,unknown> = {}, errors: Record<string,string> = {};
 results.forEach((result,index)=>{ if(result.status==='fulfilled') resources[names[index]!]=result.value; else errors[names[index]!]='Unable to load this section. Try again.'; });
 res.setHeader?.('Server-Timing', `auth;dur=${res.locals.authDuration ?? 0}, data;dur=${(performance.now()-started).toFixed(1)}`);
 res.json({resources,errors});
});
personal.get('/profile', async (_req, res) => {
    const [profile] = await sql`select id, display_name, role, timezone, avatar, featured_achievements, coalesce((to_jsonb(profiles)->>'leaderboard_visible')::boolean,false) as leaderboard_visible, created_at from profiles where id = ${res.locals.user.id}`;
    if (!profile) { res.status(503).json({ error: 'Your account profile is not ready. Contact the project administrator.' }); return; }
    res.json({ ...profile, role: res.locals.user.role === 'guest' ? 'guest' : profile.role, email: res.locals.user.email });
});
personal.patch('/profile', async (req, res) => {
    const body = req.body ?? {};
    const [current] = await sql`select id, display_name, role, timezone, avatar, featured_achievements, coalesce((to_jsonb(profiles)->>'leaderboard_visible')::boolean,false) as leaderboard_visible, created_at from profiles where id = ${res.locals.user.id}`;
    if (!current) { res.status(404).json({ error: 'Profile not found.' }); return; }
    if (body.leaderboard_visible !== undefined && (typeof body.leaderboard_visible !== 'boolean' || guestConnection.getStore() || current.role !== 'learner')) {
        res.status(400).json({ error: 'Leaderboard visibility is available to registered learners only.' }); return;
    }
    const visible = body.leaderboard_visible ?? current.leaderboard_visible;
    const displayName = body.display_name === undefined ? current.display_name : body.display_name;
    const timezone = body.timezone === undefined ? current.timezone : body.timezone;
    const avatar = body.avatar === undefined ? current.avatar : body.avatar;
    const featuredInput = body.featured_achievements === undefined ? current.featured_achievements : body.featured_achievements;
    if (typeof displayName !== 'string' || !displayName.trim() || displayName.trim().length > 100 || typeof timezone !== 'string' || timezone.length > 64) {
        res.status(400).json({ error: 'Enter a name and valid time zone.' }); return;
    }
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { res.status(400).json({ error: 'Choose a valid IANA time zone.' }); return; }
    if (typeof avatar !== 'string' || !PRESET_AVATARS.has(avatar)) {
        res.status(400).json({ error: 'Choose a valid preset avatar.' }); return;
    }
    if (!Array.isArray(featuredInput) || featuredInput.length > 3 || featuredInput.some(id => !uuid(id))) {
        res.status(400).json({ error: 'Choose up to 3 earned badges for your Achievement Hall.' }); return;
    }
    const featured: string[] = [...new Set(featuredInput)];
    if (featured.length) {
        const unlocked = await sql`select achievement_id from profile_achievements where user_id = ${res.locals.user.id}`;
        const owned = new Set(unlocked.map(row => row.achievement_id));
        if (featured.some(id => !owned.has(id))) {
            res.status(400).json({ error: 'Only earned badges can be showcased in your Achievement Hall.' }); return;
        }
    }
    const [profile] = body.leaderboard_visible === undefined ? await sql`update profiles set display_name = ${displayName.trim()}, timezone = ${timezone}, avatar = ${avatar}, featured_achievements = ${sql.json(featured)}::jsonb, updated_at = now() where id = ${res.locals.user.id} returning id, display_name, role, timezone, avatar, featured_achievements, coalesce((to_jsonb(profiles)->>'leaderboard_visible')::boolean,false) as leaderboard_visible, created_at`
        : await sql`update profiles set display_name = ${displayName.trim()}, timezone = ${timezone}, avatar = ${avatar}, leaderboard_visible = ${visible}, featured_achievements = ${sql.json(featured)}::jsonb, updated_at = now() where id = ${res.locals.user.id} returning id, display_name, role, timezone, avatar, featured_achievements, coalesce((to_jsonb(profiles)->>'leaderboard_visible')::boolean,false) as leaderboard_visible, created_at`;
    if (!profile) { res.status(404).json({ error: 'Profile not found.' }); return; }
    res.json({ ...profile, role: res.locals.user.role === 'guest' ? 'guest' : profile.role, email: res.locals.user.email });
});
personal.get('/progress', async (_req, res) => { res.json(await readProgress(res.locals.user.id)); });
personal.get('/enrollments', async (_req, res) => {
    const rows = await sql`select e.id, e.course_id, e.enrolled_at, c.title, c.description, c.cover_config->>'text' as cover_text, c.cover_config->>'style' as cover_style, c.cover_config->>'tone' as cover_tone, c.cover_config->>'font' as cover_font, c.cover_config->>'weight' as cover_weight, (c.cover_config->>'density')::int as cover_density, (c.cover_config->>'angle')::int as cover_angle, (c.cover_config->>'size')::int as cover_size, c.is_published,
 (select count(*)::int from lessons l where l.course_id=c.id and l.is_published) as total_lessons,
 (select count(*)::int from lesson_progress lp join lessons l on l.id=lp.lesson_id where lp.enrollment_id=e.id and lp.started_at is not null and l.course_id=c.id and l.is_published) as started_lessons,
 (select count(*)::int from lesson_progress lp join lessons l on l.id=lp.lesson_id where lp.enrollment_id=e.id and lp.completed_at is not null and l.course_id=c.id and l.is_published) as completed_lessons
 from enrollments e join courses c on c.id = e.course_id where e.user_id = ${res.locals.user.id} order by e.enrolled_at desc`;
    res.json(rows);
});
personal.post('/enrollments', async (req, res) => {
    if (typeof req.body.course_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(req.body.course_id)) { res.status(400).json({ error: 'Choose a published course.' }); return; }
    const rows = await sql`insert into enrollments (user_id, course_id) select ${res.locals.user.id}, id from courses where id = ${req.body.course_id} and is_published on conflict (user_id, course_id) do update set user_id = excluded.user_id returning id, course_id, enrolled_at`;
    if (!rows.length) { res.status(404).json({ error: 'Published course not found.' }); return; }
    res.json(rows[0]);
});


