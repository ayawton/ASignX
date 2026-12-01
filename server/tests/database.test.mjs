import assert from 'node:assert/strict';
import { before, after, beforeEach, afterEach, test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { build } from 'esbuild';
import express from 'express';
import { createGuestAccess } from '../dist/guests.js';
import { personal } from '../dist/personal.js';
import { admin } from '../dist/admin.js';

// Disposable PostgreSQL engine; never reads .env or connects to the user's database.
const db = new PGlite();
const uid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const u1 = uid(1), u2 = uid(2), c1 = uid(10), c2 = uid(11), l1 = uid(20), l2 = uid(21);
const sign = uid(30), otherSign = uid(31), exercise = uid(40), correct = uid(50), wrong = uid(51);
const enrollment = uid(60), badge = uid(90);
const scalar = async sql => Object.values((await db.query(sql)).rows[0])[0];
const attempt = (option = correct, claimed = false) => `INSERT INTO exercise_attempts
    (enrollment_id,exercise_id,selected_option_id,is_correct) VALUES ('${enrollment}','${exercise}','${option}',${claimed})`;
const complete = () => `UPDATE lesson_progress SET completed_at=now() WHERE enrollment_id='${enrollment}'`;
test('temporary guest sessions grade lessons independently and logout invalidates only that guest', async () => {
    const artwork = { version: 1, border: 'laurel', pattern: 'stars', decoration: 'ribbon', finish: 'deep' };
    await db.query("update achievements set badge_design=$1, tier='mastery', milestone_group='Learning' where code='FIRST_LESSON' or is_secret", [JSON.stringify(artwork)]);
    const sourceProfiles = await scalar('SELECT count(*)::int FROM profiles');
    const sourceAttempts = await scalar('SELECT count(*)::int FROM exercise_attempts');
    const sourceBadges = await scalar('SELECT count(*)::int FROM profile_achievements');
    const catalog = {
        async begin(mode, fn) {
            assert.match(mode, /read only/i);
            return fn(async ([query], ...args) => {
                assert.equal(args.length, 0);
                assert.match(query.trim(), /^SELECT /i);
                return (await db.query(query)).rows;
            });
        },
    };
    const { guests, useGuestSession, close } = createGuestAccess(catalog);
    const app = express();
    app.use(express.json());
    app.use('/guest', guests);
    app.use('/me', useGuestSession, personal);
    app.use('/admin', admin);
    const server = await new Promise(resolve => {
        const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });
    async function request(path, method = 'GET', token, body) {
        const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
            method, headers: {
                ...(token ? { Authorization: 'Bearer ' + token } : {}),
                ...(body ? { 'Content-Type': 'application/json' } : {}),
            }, body: body && JSON.stringify(body),
        });
        const data = response.status === 204 ? null : await response.json();
        return { status: response.status, data };
    }
    try {
        const a = await request('/guest', 'POST'), b = await request('/guest', 'POST');
        assert.equal(a.status, 201);
        assert.equal(b.status, 201);
        assert.notEqual(a.data.user.id, b.data.user.id);
        const first = a.data.token, second = b.data.token;
        assert.equal((await request('/me/profile', 'GET', first)).data.role, 'guest');
        assert.deepEqual((await request('/me/leaderboard', 'GET', first)).data, { guest: true });
        assert.equal((await request('/me/profile', 'PATCH', first, { leaderboard_visible: true })).status, 400, 'Guests cannot publish a persistent ranking profile');
        assert.equal((await request('/me/enrollments', 'POST', first, { course_id: c1 })).status, 200);
        const runId = uid(540);
        assert.equal((await request('/me/lessons/' + l1 + '/start', 'POST', first, { start_id: runId })).status, 200);
        const question = await request('/me/lessons/' + l1, 'GET', first);
        assert.ok(question.data.exercises[0].options.every(option => !('is_correct' in option)));
        assert.equal((await request('/me/practice/start', 'POST', first)).status, 404);
        const discovery = (await request('/me/progress', 'GET', first)).data.badges.find(badge => badge.hidden);
        assert.ok(discovery);
        assert.equal(discovery.name, 'Secret badge');
        assert.equal(discovery.metric, undefined);
        assert.equal(discovery.threshold, undefined);
        assert.equal(discovery.icon, undefined);
        assert.equal(discovery.badge_design, undefined);
        assert.equal(discovery.tier, undefined);
        assert.equal(discovery.milestone_group, undefined);
        const graded = await request('/me/lessons/' + l1 + '/attempt', 'POST', first, {
            run_id: runId, attempt_id: uid(541), exercise_id: exercise, selected_option_id: correct,
        });
        assert.equal(graded.status, 200);
        assert.equal(graded.data.correct, true);
        assert.equal((await request('/me/progress', 'GET', first)).data.xp, 10);
        assert.ok((await request('/me/progress', 'GET', first)).data.achievements.some(badge => badge.name === 'First Lesson'));
        const earnedDesign = (await request('/me/progress', 'GET', first)).data.achievements.find(badge => badge.name === 'First Lesson');
        assert.deepEqual(earnedDesign.badge_design, artwork);
        assert.equal(earnedDesign.tier, 'mastery');
        assert.equal((await request('/me/profile', 'PATCH', first, { avatar: 'initials' })).status, 400);
        assert.equal((await request('/me/profile', 'PATCH', first, { featured_achievements: [uid(999)] })).status, 400);
        const savedHall = await request('/me/profile', 'PATCH', first, { avatar: 'owl', featured_achievements: [earnedDesign.id] });
        assert.equal(savedHall.status, 200);
        assert.equal(savedHall.data.avatar, 'owl');
        assert.deepEqual(savedHall.data.featured_achievements, [earnedDesign.id]);
        const secondProfile = await request('/me/profile', 'GET', second);
        assert.equal(secondProfile.data.avatar, 'wave');
        assert.deepEqual(secondProfile.data.featured_achievements, []);
        const practice = await request('/me/practice/start', 'POST', first);
        assert.equal(practice.status, 200);
        assert.equal(practice.data.hearts.hearts, 3);
        assert.equal(practice.data.round.question.id, exercise);
        assert.equal((await request('/me/practice/start', 'POST', second)).status, 404);
        assert.deepEqual((await request('/me/enrollments', 'GET', second)).data, []);
        assert.equal((await request('/me/progress', 'GET', second)).data.xp, 0);
        assert.equal((await request('/guest/session', 'GET', first)).data.id, a.data.user.id);
        assert.equal((await request('/admin/overview', 'GET', first)).status, 401);
        assert.equal((await request('/guest/session', 'DELETE', first)).status, 204);
        assert.equal((await request('/me/progress', 'GET', first)).status, 401);
        assert.equal((await request('/me/progress', 'GET', second)).status, 200);
        const fresh = await request('/guest', 'POST');
        assert.notEqual(fresh.data.user.id, a.data.user.id);
        assert.equal((await request('/me/progress', 'GET', fresh.data.token)).data.xp, 0);
        assert.deepEqual((await request('/me/progress', 'GET', fresh.data.token)).data.achievements, []);
        assert.equal(await scalar('SELECT count(*)::int FROM profiles'), sourceProfiles);
        assert.equal(await scalar('SELECT count(*)::int FROM exercise_attempts'), sourceAttempts);
        assert.equal(await scalar('SELECT count(*)::int FROM profile_achievements'), sourceBadges);
    } finally {
        await new Promise(resolve => server.close(resolve));
        await close();
    }
});
test('badge designer recipes round-trip through admin writes and preserve old-client edits', async () => {
 globalThis.__badgeSql = Object.assign(async (parts, ...values) =>
  (await db.query(parts.reduce((text, part, i) => text + (i ? `$${i}` : '') + part, ''), values)).rows,
 { json: value => JSON.stringify(value) });
 try {
  const bundle = await build({ entryPoints: ['src/achievementAdmin.ts'], bundle: true, write: false, platform: 'node', format: 'esm', packages: 'external', plugins: [{ name: 'badge-test-db', setup(builder) {
   builder.onResolve({ filter: /^\.\/db\/index\.js$/ }, () => ({ path: 'db', namespace: 'badge-test' }));
   builder.onLoad({ filter: /.*/, namespace: 'badge-test' }, () => ({ contents: 'export const connection = globalThis.__badgeSql' }));
  } }] });
  const source = bundle.outputFiles[0].text.replaceAll('from "express"', `from ${JSON.stringify(import.meta.resolve('express'))}`);
  const { achievementAdmin } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  async function call(method, path, body, id) {
   const res = { code: 200, status(code) { this.code = code; return this; }, json(value) { this.body = value; } };
   const route = achievementAdmin.stack.find(layer => layer.route?.path === path && layer.route.methods[method]);
   await route.route.stack[0].handle({ body, params: { id } }, res); return res;
  }
  const design = { version: 1, border: 'double', pattern: 'rays', decoration: 'stars', finish: 'deep' };
  const details = { name: 'Designed badge', description: 'A standalone challenge', metric: 'total_xp', threshold: 99999, icon: 'lesson', tier: 'mastery', milestone_group: null, badge_design: design };
  const created = await call('post', '/achievements', details);
  assert.equal(created.code, 201);
  const stored = (await db.query('select * from achievements where id=$1', [created.body.id])).rows[0];
  assert.equal(stored.icon, 'xp', 'Designed badges derive the compatible legacy icon from the metric');
  assert.equal(stored.tier, 'mastery'); assert.equal(stored.status, 'draft'); assert.equal(stored.milestone_group, null);
  assert.deepEqual(stored.badge_design, design);
  const invalidFields = await call('post', '/achievements', { ...details, name: ' ', description: '', threshold: 0 });
  assert.equal(invalidFields.code, 400);
  assert.deepEqual(Object.keys(invalidFields.body.fields), ['name', 'description', 'threshold']);
  const legacySoft = await call('patch', '/achievements/:id', { ...details, status: 'draft', badge_design: { ...design, finish: 'soft' } }, created.body.id);
  assert.equal(legacySoft.code, 200);
  assert.equal((await db.query('select badge_design from achievements where id=$1', [created.body.id])).rows[0].badge_design.finish, 'classic');
  await call('patch', '/achievements/:id', { ...details, status: 'draft' }, created.body.id);
  for (const changes of [{ tier: 'legendary' }, { milestone_group: ' ' }, { milestone_group: 'x'.repeat(81) },
   { badge_design: { ...design, version: 2 } }, { badge_design: { ...design, svg: '<script />' } },
   { badge_design: { ...design, border: 'url(https://example.test)' } }, { badge_design: [] }]) {
   assert.equal((await call('patch', '/achievements/:id', { ...details, ...changes, status: 'draft' }, created.body.id)).code, 400);
  }
  const oldClient = { name: 'Updated name', description: details.description, metric: details.metric, threshold: details.threshold, icon: 'xp', status: 'draft' };
  assert.equal((await call('patch', '/achievements/:id', oldClient, created.body.id)).code, 200);
  const preserved = (await db.query('select tier,badge_design from achievements where id=$1', [created.body.id])).rows[0];
  assert.equal(preserved.tier, 'mastery'); assert.deepEqual(preserved.badge_design, design);
 } finally { delete globalThis.__badgeSql; }
});

test('database independently validates badge recipes and preserves earned awards during cosmetic changes', async () => {
 const design = { version: 1, border: 'laurel', pattern: 'diamonds', decoration: 'wings', finish: 'soft' };
 await db.query('update achievements set badge_design=$1, tier=$2, milestone_group=$3 where id=$4', [JSON.stringify(design), 'advanced', 'Learning milestones', badge]);
 await rejects(`update achievements set tier='invented' where id='${badge}'`, /achievements_tier_valid/);
 for (const invalid of [{}, { ...design, border: 'unknown' }, { ...design, decoration: null }, { ...design, version: '1' }, { ...design, extra: true }, []]) {
  await rejects(`update achievements set badge_design='${JSON.stringify(invalid)}'::jsonb where id='${badge}'`, /achievements_badge_design_valid/);
 }
 await rejects(`update achievements set milestone_group=' ' where id='${badge}'`, /achievements_milestone_group_nonblank/);
 await db.exec(attempt());
 await db.exec(`insert into lesson_runs(enrollment_id,lesson_id,completed_at) values ('${enrollment}','${l1}',now())`);
 await db.exec(complete());
 const before = (await db.query('select * from profile_achievements where achievement_id=$1', [badge])).rows;
 await db.query('update achievements set badge_design=$1, tier=$2 where id=$3', [JSON.stringify({ ...design, pattern: 'stars' }), 'mastery', badge]);
 const after = (await db.query('select * from profile_achievements where achievement_id=$1', [badge])).rows;
 assert.ok(before.length); assert.deepEqual(after, before);
});

test('media policies restrict uploads to admins and expose only published linked videos',async()=>{
 await db.exec(`create schema storage;
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(bucket_id text,name text,metadata jsonb);
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon,authenticated;
  grant select,insert,delete on storage.objects to anon,authenticated;
  update profiles set role='admin' where id='${u1}';`);
 await db.exec(await readFile(new URL('../storage/learning-media.sql',import.meta.url),'utf8'));
 const path=`signs/${sign}/${uid(300)}.mp4`;
 await asUser(u2);
 await rejects(`insert into storage.objects values ('learning-media','${path}','{}')`,/row-level security/);
 await db.exec('reset role');await asUser(u1);
 await db.query('insert into storage.objects values ($1,$2,$3)',['learning-media',path,'{}']);
 assert.equal(await scalar('select count(*) from storage.objects'),1);
 await db.exec('reset role');await asUser(u2);
 assert.equal(await scalar('select count(*) from storage.objects'),0,'Unattached media stays private');
 await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); set role anon;`);
 assert.equal(await scalar('select count(*) from storage.objects'),0,'Guests cannot read unattached media');
 await db.exec('reset role');await db.query('update signs set demo_path=$1 where id=$2',[path,sign]);await asUser(u2);
 assert.equal(await scalar('select count(*) from storage.objects'),1);
 await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); set role anon;`);
 assert.equal(await scalar('select count(*) from storage.objects'),1,'Guests can read published demonstrations');
 await db.exec('reset role');await asUser(u1);
 await db.exec('delete from storage.objects');
 assert.equal(await scalar('select count(*) from storage.objects'),1,'Published referenced media cannot be removed');
 await db.exec('reset role');await db.query('update signs set is_published=false where id=$1',[sign]);
 await db.exec(`select set_config('request.jwt.claim.sub','',false);`);
 await db.exec('set role anon');
 assert.equal(await scalar('select count(*) from storage.objects'),0,'Guests cannot read unpublished demonstrations');
 await db.exec('reset role');await asUser(u2);
 assert.equal(await scalar('select count(*) from storage.objects'),0,'Learners cannot read unpublished demonstrations');
 await db.exec('reset role');await asUser(u1);
 assert.equal(await scalar('select count(*) from storage.objects'),1,'Admins can preview unpublished demonstrations');
});
test('hearts, remaining question XP, perfect-run replays and heart practice are idempotent', async () => {
 let queries=0;globalThis.__lessonSql = async (parts,...values) => {queries++;return (await db.query(parts.reduce((s,p,i) => s+(i?`$${i}`:'')+p,''),values)).rows;};
 globalThis.__lessonSql.json=value=>JSON.stringify(value);
 globalThis.__lessonSql.begin = callback => callback(globalThis.__lessonSql);
 try {
  const bundle = await build({entryPoints:['src/personal.ts'],bundle:true,write:false,platform:'node',format:'esm',packages:'external',plugins:[{name:'test-db',setup(builder){
   builder.onResolve({filter:/^\.\/db\/index\.js$/},()=>({path:'db',namespace:'test'}));
   builder.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const connection = Object.assign((...args) => globalThis.__lessonSql(...args), {begin: fn => globalThis.__lessonSql.begin(fn)})'}));
  }}]});
  const source=bundle.outputFiles[0].text.replaceAll('from "express"',`from ${JSON.stringify(import.meta.resolve('express'))}`);
  const {personal}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const handler=personal.stack.find(layer=>layer.route?.path==='/lessons/:id/:action').route.stack[0].handle;
  async function call(action,body={},user=u1){const res={locals:{user:{id:user}},code:200,status(code){this.code=code;return this},json(body){this.body=body}};await handler({params:{id:l1,action},body},res);return res;}
  assert.equal((await call('start',{start_id:uid(200)},u2)).code,404);
  const start=await call('start',{start_id:uid(200)});assert.equal(start.body.hearts.hearts,3);
  assert.equal((await call('attempt',{run_id:uid(200),exercise_id:exercise,selected_option_id:correct,attempt_id:uid(299)},u2)).code,404);
  assert.equal((await call('attempt',{run_id:uid(200),exercise_id:exercise,selected_option_id:uid(999),attempt_id:uid(299)})).code,400);
  const wrongBody={run_id:uid(200),exercise_id:exercise,selected_option_id:wrong,attempt_id:uid(201)};
  const failed=await call('attempt',wrongBody);assert.equal(failed.body.hearts.hearts,2);assert.equal(failed.body.run.xp_earned,0);assert.ok(failed.body.run.completed_at);
  assert.equal((await call('attempt',wrongBody)).body.hearts.hearts,2);assert.equal(await scalar('select count(*) from exercise_attempts'),1);
  assert.equal((await call('attempt',{...wrongBody,attempt_id:uid(209),selected_option_id:correct})).code,409);
  await call('start',{start_id:uid(202)});
  queries=0;const perfect=await call('attempt',{run_id:uid(202),exercise_id:exercise,selected_option_id:correct,attempt_id:uid(203)});assert.equal(perfect.body.run.xp_earned,10);assert.equal(perfect.body.run.perfect,true);assert.ok(queries<=11,`Final-answer query budget exceeded: ${queries}`);
  assert.equal((await call('start',{start_id:uid(204)})).body.run.replay,true);
  const replay=await call('attempt',{run_id:uid(204),exercise_id:exercise,selected_option_id:correct,attempt_id:uid(205)});assert.equal(replay.body.run.xp_earned,2);
  assert.equal(await scalar('select sum(amount) from xp_awards'),12);
  await db.exec(`update learner_hearts set hearts=0,regenerated_at=now() where user_id='${u1}'`);
  assert.equal((await call('start',{start_id:uid(206)})).code,423);
  const game=personal.stack.find(l=>l.handle?.stack?.some(r=>r.route?.path==='/practice/start')).handle;
  async function practice(path,body={}){const res={locals:{user:{id:u1}},code:200,status(code){this.code=code;return this},json(body){this.body=body}};await game.stack.find(l=>l.route?.path===path).route.stack[0].handle({body},res);return res;}
  const round=(await practice('/practice/start')).body.round;let response;
  const retry=await practice('/practice/answer',{round_id:round.id,attempt_id:uid(208),selected_option_id:wrong,question_index:0});
  assert.equal(retry.body.correct,false);assert.equal(retry.body.hearts.hearts,0);assert.equal(retry.body.round.question.question_index,0);
  for(let i=0;i<3;i++)response=await practice('/practice/answer',{round_id:round.id,attempt_id:uid(210+i),selected_option_id:correct,question_index:i});
  assert.equal(response.body.hearts.hearts,1);assert.equal(await scalar('select sum(amount) from xp_awards'),12);
  assert.equal((await practice('/practice/answer',{round_id:round.id,attempt_id:uid(212),selected_option_id:correct,question_index:2})).body.hearts.hearts,1);
  assert.equal(response.body.round.heart_restored,true);
  for(const [caseIndex,{balance,passive}] of [{balance:2,passive:false},{balance:3,passive:false},{balance:2,passive:true}].entries()){
   await db.exec(`update learner_hearts set hearts=${balance},regenerated_at=now() where user_id='${u1}'`);
   const nextStart=await practice('/practice/start');
   assert.equal(nextStart.code,200);
   const nextId=nextStart.body.round.id;
   for(let i=0;i<3;i++){
    if(passive&&i===2)await db.exec(`update learner_hearts set regenerated_at=now()-interval '30 minutes' where user_id='${u1}'`);
    response=await practice('/practice/answer',{round_id:nextId,attempt_id:uid(730+caseIndex*3+i),selected_option_id:correct,question_index:i});
   }
   assert.equal(response.body.hearts.hearts,3);
   assert.equal(response.body.round.heart_restored,balance===2&&!passive);
  }
  await db.exec(`update learner_hearts set hearts=0,regenerated_at=now()-interval '1799 seconds' where user_id='${u1}'`);
  assert.equal((await practice('/hearts')).body.hearts,0);
  await db.exec(`update learner_hearts set regenerated_at=now()-interval '3625 seconds' where user_id='${u1}'`);
  const regenerated=(await practice('/hearts')).body;assert.equal(regenerated.regen_interval_seconds,1800);assert.equal(regenerated.hearts,2);assert.equal(new Date(regenerated.next_heart_at)-new Date(regenerated.server_time),1775000);assert.equal((await practice('/hearts')).body.hearts,2,'Reading twice must retain fractional regeneration time');
  const multi=uid(600),q1=uid(601),q2=uid(602),q3=uid(603);
  await db.exec(`insert into lessons(id,course_id,title,content,sort_order,xp_reward) values ('${multi}','${c1}','Weighted','Study',9,100);
   insert into exercises(id,lesson_id,prompt,sort_order,answer_type) values ('${q1}','${multi}','One',1,'choice'),('${q2}','${multi}','Two',2,'choice'),('${q3}','${multi}','Three',3,'boolean');
   insert into exercise_options(id,exercise_id,option_text,is_correct,sort_order) values ('${uid(611)}','${q1}','Yes',true,1),('${uid(612)}','${q1}','No',false,2),('${uid(613)}','${q2}','Yes',true,1),('${uid(614)}','${q2}','No',false,2),('${uid(615)}','${q3}','True',true,1),('${uid(616)}','${q3}','False',false,2);
   update lessons set is_published=true where id='${multi}';update learner_hearts set hearts=3,regenerated_at=now();`);
  async function weighted(action,body){const res={locals:{user:{id:u1}},code:200,status(code){this.code=code;return this},json(body){this.body=body}};await handler({params:{id:multi,action},body},res);return res;}
  const rounds=[[611,614,615],[611,613,616],[611,613,615],[612,613,615]];
  const expected=[70,30,0,17];
  for(let i=0;i<rounds.length;i++){
   await db.exec(`update learner_hearts set hearts=3,regenerated_at=now() where user_id='${u1}'`);
   const run=uid(630+i);const started=await weighted('start',{start_id:run});assert.equal(started.body.run.replay,i===3);
   let result;for(let j=0;j<3;j++){queries=0;result=await weighted('attempt',{run_id:run,attempt_id:uid(650+i*3+j),exercise_id:[q1,q2,q3][j],selected_option_id:uid(rounds[i][j])});if(j<2)assert.ok(queries<=7,`Intermediate-answer query budget exceeded: ${queries}`);}
   assert.equal(result.body.run.xp_earned,expected[i]);assert.equal(result.body.run.perfect,i===2);
  }
  assert.equal(await scalar(`select sum(amount) from xp_awards where lesson_id='${multi}'`),117);
  await db.exec(`update learner_hearts set hearts=1,regenerated_at=now() where user_id='${u1}'`);
  const paused=uid(700);await weighted('start',{start_id:paused});
  const loss=await weighted('attempt',{run_id:paused,attempt_id:uid(701),exercise_id:q1,selected_option_id:uid(612)});assert.equal(loss.body.hearts.hearts,0);assert.equal(loss.body.run.completed_at,null);
  assert.equal((await weighted('attempt',{run_id:paused,attempt_id:uid(702),exercise_id:q2,selected_option_id:uid(613)})).code,423);
  await db.exec(`update learner_hearts set regenerated_at=now()-interval '1801 seconds' where user_id='${u1}'`);
  assert.equal((await weighted('attempt',{run_id:paused,attempt_id:uid(702),exercise_id:q2,selected_option_id:uid(613)})).code,200);
  await db.exec(`delete from auth.users where id='${u1}'`);assert.equal(await scalar('select count(*) from lesson_runs'),0);assert.equal(await scalar(`select count(*) from learner_hearts where user_id='${u1}'`),0);


 } finally {delete globalThis.__lessonSql}
});
test('attempts keep lesson order and stable randomized choice identities',async()=>{
 globalThis.__orderSql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?`$${i}`:'')+p,''),values)).rows;
 globalThis.__orderSql.begin=callback=>callback(globalThis.__orderSql);
 try{
  const bundle=await build({entryPoints:['src/gamification.ts'],bundle:true,write:false,platform:'node',format:'esm',packages:'external',plugins:[{name:'order-db',setup(b){b.onResolve({filter:/^\.\/db\/index\.js$/},()=>({path:'db',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const connection=Object.assign((...args)=>globalThis.__orderSql(...args),{begin:fn=>globalThis.__orderSql.begin(fn)})'}));}}]});
  const source=bundle.outputFiles[0].text.replaceAll('from "express"',`from ${JSON.stringify(import.meta.resolve('express'))}`);
  const {lessonAction}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  for(const offset of [800,900]){
   const lesson=uid(offset);
   await db.query('insert into lessons(id,course_id,title,content,sort_order) values($1,$2,$3,$4,$5)',[lesson,c1,'Order','Material',offset]);
   for(let i=1;i<=4;i++)await db.query(`insert into exercises(id,lesson_id,prompt,sort_order) values($1,$2,$3,$4);`,[uid(offset+i),lesson,'Question '+i,i]);
   for(let i=1;i<=4;i++)for(let j=1;j<=2;j++)await db.query('insert into exercise_options(exercise_id,option_text,is_correct,sort_order) values($1,$2,$3,$4)',[uid(offset+i),'Choice '+j,j===1,j]);
   await db.query('update lessons set is_published=true where id=$1',[lesson]);
   const start=await lessonAction(u1,lesson,'start',{start_id:uid(offset+10)});
   assert.equal(start.status,200);
   const order=start.body.run.questions.map(q=>q.exercise_id);
   assert.deepEqual([...order].sort(),[1,2,3,4].map(i=>uid(offset+i)));
   assert.deepEqual(order,[1,2,3,4].map(i=>uid(offset+i)));
   for(const question of start.body.run.questions){
    const options=(await db.query('select id from exercise_options where exercise_id=$1 order by md5($2::text || id::text),sort_order,id',[question.exercise_id,start.body.run.id])).rows;
    assert.deepEqual(question.option_ids,options.map(o=>o.id),'Choice order is derived from the attempt and preserves IDs');
   }
   const retry=await lessonAction(u1,lesson,'start',{start_id:uid(offset+10)});
   const resume=await lessonAction(u1,lesson,'start',{start_id:uid(offset+11)});
   assert.deepEqual(retry.body.run.questions,start.body.run.questions);
   assert.deepEqual(resume.body.run.questions,start.body.run.questions);
   assert.equal(resume.body.run.id,start.body.run.id);
  }
  assert.equal(await scalar(`select count(*) from information_schema.columns where table_schema='public' and table_name='lessons' and column_name='exercise_order'`),0);
 }finally{delete globalThis.__orderSql;}
});

test('mixed answer types grade on server, keep keys private and save only trusted camera results',async()=>{
 const originalFetch=globalThis.fetch, token=process.env.RECOGNITION_INTERNAL_TOKEN;
 globalThis.__lessonSql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?`$${i}`:'')+p,''),values)).rows;
 globalThis.__lessonSql.begin=callback=>callback(globalThis.__lessonSql);
 try{
  const lesson=uid(400),boolean=uid(402),camera=uid(403),word=uid(404),watch=uid(405),videos=uid(406);
  await db.exec(`insert into lessons(id,course_id,title,content,sort_order) values ('${lesson}','${c1}','Mixed','Study',2);
   insert into lesson_signs values ('${lesson}','${sign}',1);
   insert into exercises(id,lesson_id,prompt,sort_order,answer_type,sign_id) values ('${boolean}','${lesson}','True?',2,'boolean',null),('${camera}','${lesson}','Sign A',3,'recognition','${sign}');
   insert into exercise_options(id,exercise_id,option_text,is_correct,sort_order) values
   ('${uid(412)}','${boolean}','True',true,1),('${uid(413)}','${boolean}','False',false,2);
   update signs set is_published=true,demo_path='signs/' || id || '/demo.mp4' where id in ('${sign}','${otherSign}');
   insert into exercises(id,lesson_id,prompt,sort_order,answer_type,target_word) values ('${word}','${lesson}','Spell AA',4,'fingerspelling','AA');
   insert into exercises(id,lesson_id,prompt,sort_order,answer_type,sign_id) values ('${watch}','${lesson}','Watch the video',5,'watch_choice','${otherSign}'),('${videos}','${lesson}','Choose a video',6,'video_choice',null);
   insert into exercise_options(id,exercise_id,option_text,is_correct,sort_order,sign_id) values
    ('${uid(415)}','${watch}','A',true,1,null),('${uid(416)}','${watch}','B',false,2,null),
    ('${uid(417)}','${videos}','Do not expose this answer label',true,1,'${sign}'),('${uid(418)}','${videos}','Another hidden label',false,2,'${otherSign}');
   update lessons set is_published=true where id='${lesson}';`);
  const bundle=await build({entryPoints:['src/personal.ts'],bundle:true,write:false,platform:'node',format:'esm',packages:'external',plugins:[{name:'mixed-db',setup(b){b.onResolve({filter:/^\.\/db\/index\.js$/},()=>({path:'db',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const connection=Object.assign((...args)=>globalThis.__lessonSql(...args),{begin:fn=>globalThis.__lessonSql.begin(fn)})'}));}}]});
  const source=bundle.outputFiles[0].text.replaceAll('from "express"',`from ${JSON.stringify(import.meta.resolve('express'))}`);
  const {personal}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const response=(user=u1)=>({locals:{user:{id:user}},code:200,status(code){this.code=code;return this},json(body){this.body=body},end(){},setHeader(){}});
  let runId;
  async function action(action,body,user=u1){body=action==='start'?{start_id:uid(450),...body}:{run_id:runId,...body};const res=response(user);await personal.stack.find(l=>l.route?.path==='/lessons/:id/:action').route.stack[0].handle({params:{id:lesson,action},body},res);if(res.body?.run)runId=res.body.run.id;return res;}
  await action('start',{});
  assert.equal((await action('attempt',{attempt_id:uid(420),exercise_id:boolean,response_text:'True'})).code,400);
  assert.equal((await action('attempt',{attempt_id:uid(422),exercise_id:boolean,selected_option_id:uid(412)})).body.correct,true);
  assert.equal((await action('attempt',{attempt_id:uid(423),exercise_id:camera,selected_option_id:uid(414),correct:true})).code,400);
  assert.equal((await action('complete',{})).code,409);
  const get=response();await personal.stack.find(l=>l.route?.path==='/lessons/:id').route.stack[0].handle({params:{id:lesson}},get);
  assert.deepEqual(get.body.exercises.find(q=>q.answer_type==='recognition').options,[]);assert.ok(!JSON.stringify(get.body).includes('Not recognized'));
  assert.ok(get.body.exercises.find(q=>q.id===watch).video_path);
  assert.equal(get.body.exercises.find(q=>q.id===videos).options[0].option_text,'Video 1');
  assert.ok(!JSON.stringify(get.body).includes('Do not expose this answer label'));
  process.env.RECOGNITION_INTERNAL_TOKEN='internal-test';let detected='B',hands=[{}];
  globalThis.fetch=async(url,options)=>{assert.equal(options.headers['X-Recognition-Key'],'internal-test');if(url.endsWith('/capabilities'))return Response.json({labels:['A','B'],model:'model-test',threshold:.8});if(url.endsWith('/sessions'))return Response.json({session_id:'a'.repeat(43)});if(url.endsWith('/frames'))return Response.json({hands,emissions:detected?[{label:detected,confidence:.95}]:[]});return new Response(null,{status:204});};
  const router=personal.stack.find(l=>l.handle?.stack?.some(r=>r.route?.path==='/lessons/:id/recognition')).handle;
  const create=router.stack.find(l=>l.route?.path==='/lessons/:id/recognition').route.stack[0].handle;
  const denied=response(u2);await create({params:{id:lesson},body:{exercise_id:camera,run_id:runId}},denied);assert.equal(denied.code,404);
  const started=response();await create({params:{id:lesson},body:{exercise_id:camera,run_id:runId}},started);assert.ok(started.body.session_id);
  const sessionMiddleware=router.stack.find(l=>!l.route).handle;
  const stolen=response(u2);await sessionMiddleware({params:{session:started.body.session_id}},stolen,()=>assert.fail('foreign camera session accepted'));assert.equal(stolen.code,404);
  async function frame(){const res=response();await sessionMiddleware({params:{session:started.body.session_id}},res,()=>{});await router.stack.find(l=>l.route?.path==='/lesson-recognition/:session/frames').route.stack.at(-1).handle({body:Buffer.from('test JPEG forwarded to trusted mock'),is:()=>true,get:()=> '1000'},res);return res;}
  assert.equal((await frame()).body.correct,false);detected='A';assert.equal((await frame()).body.correct,true);
  assert.equal(await scalar(`select response_text from exercise_attempts where exercise_id='${camera}' and is_correct`),'A');
  assert.equal((await action('attempt',{attempt_id:uid(424),exercise_id:word,response_text:'AA',recognition_confidence:1})).code,400,'Browser spelling cannot grade itself');
  const wordSession=response();await create({params:{id:lesson},body:{exercise_id:word,run_id:runId}},wordSession);started.body.session_id=wordSession.body.session_id;
  assert.equal((await frame()).body.spelling,'A');
  assert.equal((await frame()).body.spelling,'A','Repeated frames must not fill a repeated letter');
  const submit=async()=>{const res=response();await sessionMiddleware({params:{session:wordSession.body.session_id}},res,()=>{});await router.stack.find(l=>l.route?.path==='/lesson-recognition/:session/submit').route.stack[0].handle({},res);return res;};
  assert.equal((await submit()).code,400);
  detected=null;hands=[];await frame();await frame();detected='A';hands=[{}];
  assert.equal((await frame()).body.complete,true);
  assert.equal(await scalar(`select count(*)::int from exercise_attempts where exercise_id='${word}'`),0,'Capture does not grade before submission');
  assert.equal((await submit()).body.correct,true);
  assert.equal((await submit()).body.correct,true,'Submission retry returns the saved result');
  assert.equal(await scalar(`select count(*)::int from exercise_attempts where exercise_id='${word}'`),1);
  assert.equal((await action('attempt',{attempt_id:uid(425),exercise_id:watch,selected_option_id:uid(415)})).body.correct,true);
  assert.equal((await action('attempt',{attempt_id:uid(426),exercise_id:videos,selected_option_id:uid(417)})).body.correct,true);
  assert.equal((await action('complete',{})).code,200);
 }finally{globalThis.fetch=originalFetch;if(token===undefined)delete process.env.RECOGNITION_INTERNAL_TOKEN;else process.env.RECOGNITION_INTERNAL_TOKEN=token;delete globalThis.__lessonSql;}
});
async function addPractice(time = 'now()') {
    const { rows: [round] } = await db.query(`insert into practice_rounds(user_id,completed_at) values ('${u1}',${time}) returning id`);
    for (let index = 0; index < 3; index++) {
        await db.query('insert into practice_round_questions values ($1,$2,$3)', [round.id,index,exercise]);
        await db.query('insert into practice_submissions(id,round_id,question_index,selected_option_id,is_correct) values (gen_random_uuid(),$1,$2,$3,false)', [round.id,index,correct]);
    }
}
async function rejects(sql, pattern) {
    await db.exec('SAVEPOINT expected_failure');
    await assert.rejects(db.exec(sql), pattern);
    await db.exec('ROLLBACK TO SAVEPOINT expected_failure');
}
async function asUser(user = u1, role = 'authenticated') {
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [user]);
    await db.exec(`SET LOCAL ROLE ${role}`);
}

before(async () => {
    // Only the Supabase-managed prerequisites are stubbed in this local engine.
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
        CREATE SCHEMA auth;
        CREATE TABLE auth.users (id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}', email_confirmed_at timestamptz, is_anonymous boolean NOT NULL DEFAULT false);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
        GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;`);
    for (const folder of (await readdir(new URL('../drizzle/', import.meta.url))).sort()) {
        const path = new URL(`../drizzle/${folder}/migration.sql`, import.meta.url);
        const sql = await readFile(path, 'utf8');
        await db.exec(`BEGIN; ${sql} COMMIT;`);
    }
    await db.exec(`INSERT INTO auth.users(id,raw_user_meta_data,email_confirmed_at) VALUES
        ('${u1}','{"display_name":"Learner one","role":"admin"}',now()),('${u2}','{"display_name":"Learner two"}',now());
        INSERT INTO courses(id,title,is_published) VALUES ('${c1}','Alphabet',true),('${c2}','Draft',false);
        INSERT INTO lessons(id,course_id,title,sort_order) VALUES
            ('${l1}','${c1}','Letter A',1),('${l2}','${c2}','Hidden lesson',1);
        INSERT INTO signs(id,gloss,meaning,is_published) VALUES
            ('${sign}','A','Letter A',true),('${otherSign}','B','Letter B',false);
        INSERT INTO lesson_signs VALUES ('${l1}','${sign}',1);
        INSERT INTO exercises(id,lesson_id,prompt,sort_order) VALUES ('${exercise}','${l1}','Choose A',1);
        INSERT INTO exercise_options(id,exercise_id,option_text,is_correct,sort_order) VALUES
            ('${correct}','${exercise}','A',true,1),('${wrong}','${exercise}','B',false,2);
        UPDATE lessons SET is_published=true WHERE id IN ('${l1}','${l2}');
        INSERT INTO enrollments(id,user_id,course_id) VALUES ('${enrollment}','${u1}','${c1}');
        INSERT INTO lesson_progress(enrollment_id,lesson_id) VALUES ('${enrollment}','${l1}');
        INSERT INTO achievements(id,code,name,description,metric,threshold) VALUES
            ('${badge}','FIRST','First lesson','Complete one lesson','completed_lessons',1);`);
});
after(async () => { await db.close(); });
beforeEach(async () => { await db.exec('BEGIN'); });
afterEach(async () => { await db.exec('ROLLBACK'); });

test('course deletion cascades used content while preserving shared signs, other courses and mixed practice questions', async () => {
 const x2=uid(801),o2=uid(802),mixed=uid(803),only=uid(804);
 await db.exec(`update lessons set is_published=false where id='${l2}';
 insert into exercises(id,lesson_id,prompt,sort_order) values('${x2}','${l2}','Other course',1);
 insert into exercise_options(id,exercise_id,option_text,is_correct,sort_order) values('${o2}','${x2}','Other',true,1),('${uid(805)}','${x2}','Wrong',false,2);
 update lessons set is_published=true where id='${l2}';`);
 await db.exec(attempt());
 await db.exec(`insert into lesson_runs(id,enrollment_id,lesson_id,completed_at) values('${uid(806)}','${enrollment}','${l1}',now());`);
 await db.exec(complete());
 await db.exec(`insert into practice_rounds(id,user_id) values('${mixed}','${u1}');
 insert into practice_rounds(id,user_id,completed_at) values('${only}','${u2}',now());
 insert into practice_round_questions values('${mixed}',0,'${exercise}'),('${mixed}',1,'${x2}'),('${mixed}',2,'${exercise}'),('${only}',0,'${exercise}');
 insert into practice_submissions(id,round_id,question_index,selected_option_id,is_correct) values('${uid(807)}','${mixed}',0,'${correct}',false),('${uid(808)}','${mixed}',1,'${o2}',false);
 delete from courses where id='${c1}';`);
 for(const table of ['enrollments','lesson_progress','exercise_attempts','lesson_runs','lesson_run_questions','xp_awards','lesson_signs']) assert.equal(await scalar(`select count(*) from ${table}`),0,table);
 assert.equal(await scalar('select count(*) from courses'),1);
 assert.equal(await scalar('select count(*) from lessons'),1);
 assert.equal(await scalar('select count(*) from exercises'),1);
 assert.equal(await scalar('select count(*) from signs'),2);
 assert.equal(await scalar('select count(*) from profiles'),2);
 assert.equal(await scalar(`select count(*) from practice_rounds where id='${only}'`),0);
 assert.ok(await scalar(`select invalidated_at from practice_rounds where id='${mixed}'`));
 assert.equal(await scalar('select count(*) from practice_round_questions'),1);
 assert.equal(await scalar('select count(*) from practice_submissions'),1);
 assert.equal(await scalar(`select exercise_id from practice_round_questions where round_id='${mixed}'`),x2);
 assert.equal(await scalar(`select count(*) from profile_achievements where achievement_id='${badge}'`),1,'Course deletion does not revoke other earned awards');
});

test('failed course deletion rolls back all cascading changes', async () => {
 await db.exec(`create function public.fail_test_delete() returns trigger language plpgsql as $$ begin raise exception 'Forced delete failure'; end $$;
 create trigger zz_fail_test_delete after delete on courses for each row execute function public.fail_test_delete();`);
 await rejects(`delete from courses where id='${c1}'`,/Forced delete failure/);
 assert.equal(await scalar(`select count(*) from courses where id='${c1}'`),1);
 assert.equal(await scalar(`select count(*) from lessons where id='${l1}'`),1);
 assert.equal(await scalar(`select count(*) from exercises where id='${exercise}'`),1);
 assert.equal(await scalar(`select count(*) from enrollments where id='${enrollment}'`),1);
});

test('achievement deletion removes earned and featured references but preserves other awards and accounts', async () => {
 await db.exec(attempt());
 await db.exec(`insert into lesson_runs(enrollment_id,lesson_id,completed_at) values('${enrollment}','${l1}',now())`);
 await db.exec(complete());
 await db.exec(`insert into achievements(id,code,name,description,metric,threshold) values('${uid(820)}','OTHER_DELETE_TEST','Other award','Other','completed_lessons',1);
 update profiles set featured_achievements='["${badge}","${uid(820)}"]' where id='${u1}';
 delete from achievements where id='${badge}';`);
 assert.equal(await scalar(`select count(*) from profile_achievements where achievement_id='${badge}'`),0);
 assert.equal(await scalar(`select count(*) from profile_achievements where achievement_id='${uid(820)}'`),1);
 assert.deepEqual(await scalar(`select featured_achievements from profiles where id='${u1}'`),[uid(820)]);
 assert.equal(await scalar('select count(*) from profiles'),2);
});

test('application has 19 RLS-protected tables with a single XP ledger', async () => {
    const { rows } = await db.query("SELECT relname,relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND relkind='r'");
    assert.equal(rows.length, 19);
    assert.ok(rows.every(r => r.relrowsecurity));
    assert.ok(!rows.some(r => ['departments', 'subjects', 'model_versions', 'practice_attempts', 'recognition_sessions', 'recognition_results'].includes(r.relname)));
});
test('already-confirmed signup creates a learner profile and ignores requested admin metadata', async () => {
    assert.equal(await scalar(`SELECT role FROM profiles WHERE id='${u1}'`), 'learner');
});
test('profiles reject invalid timezones', async () => {
    await rejects(`UPDATE profiles SET timezone='Invalid/Zone' WHERE id='${u1}'`, /Invalid IANA timezone/);
});
test('anonymous readers see only published content, including the parent course', async () => {
    await asUser('', 'anon');
    assert.equal(await scalar('SELECT count(*)::int FROM courses'), 1);
    assert.equal(await scalar('SELECT count(*)::int FROM lessons'), 1);
    assert.equal(await scalar('SELECT count(*)::int FROM signs'), 1);
    assert.equal(await scalar('SELECT count(*)::int FROM exercises'), 1);
});
test('learners can read only their own progress and profile', async () => {
    await asUser(u2);
    assert.equal(await scalar('SELECT count(*)::int FROM profiles'), 1);
    assert.equal(await scalar('SELECT count(*)::int FROM enrollments'), 0);
    assert.equal(await scalar('SELECT count(*)::int FROM lesson_progress'), 0);
});
test('owner can edit allowed profile fields but cannot promote their role', async () => {
    await asUser();
    await db.exec(`UPDATE profiles SET display_name='Updated',timezone='Asia/Manila' WHERE id='${u1}'`);
    assert.equal(await scalar(`SELECT display_name FROM profiles WHERE id='${u1}'`), 'Updated');
    await rejects(`UPDATE profiles SET role='admin' WHERE id='${u1}'`, /permission denied/);
});
test('browser cannot read answer keys or write trusted outcomes', async () => {
    await asUser();
    await rejects('SELECT * FROM exercise_options', /permission denied/);
    await rejects(complete(), /permission denied/);
    await rejects('SELECT * FROM practice_submissions', /permission denied/);
});
test('grading uses stored option correctness and verifies course membership', async () => {
    await db.exec(attempt(wrong, true));
    assert.equal(await scalar('SELECT is_correct FROM exercise_attempts'), false);
    await rejects(`INSERT INTO exercise_attempts(enrollment_id,exercise_id,selected_option_id,is_correct)
        VALUES ('${enrollment}','${exercise}','${uid(999)}',true)`, /Option does not belong/);
    await rejects(`INSERT INTO lesson_progress(enrollment_id,lesson_id) VALUES ('${enrollment}','${l2}')`, /does not belong/);
});
test('completion requires a finalized run and preserves its timestamp', async () => {
 await db.exec(attempt());
 await rejects(complete(), /finalized lesson run/);
 await db.exec(`insert into lesson_runs(id,enrollment_id,lesson_id,completed_at) values ('${uid(901)}','${enrollment}','${l1}',now())`);
 await db.exec(complete());
 await rejects(`UPDATE lesson_progress SET completed_at=completed_at+interval '1 second'`, /immutable/);
 await rejects('DELETE FROM lesson_progress', /cannot be deleted/);
});

test('published quiz definitions cannot be silently changed', async () => {
    await rejects(`UPDATE exercise_options SET option_text='Replaced' WHERE id='${correct}'`, /definitions are frozen/);
    await rejects(`UPDATE exercises SET prompt='Replaced' WHERE id='${exercise}'`, /definitions are frozen/);
});
test('publication rejects missing choices or no correct choice', async () => {
    await db.exec(`UPDATE lessons SET is_published=false WHERE id='${l2}';
        INSERT INTO exercises(lesson_id,prompt,sort_order) VALUES ('${l2}','Incomplete question',1);
        UPDATE lessons SET is_published=true WHERE id='${l2}'`);
    await rejects('SET CONSTRAINTS ALL IMMEDIATE', /question configuration is invalid/);
});
test('only one option per exercise can be correct', async () => {
    await db.exec(`UPDATE lessons SET is_published=false WHERE id='${l1}'`);
    await rejects(`UPDATE exercise_options SET is_correct=true WHERE id='${wrong}'`, /duplicate key/);
});
test('achievement awards require eligibility and cannot be duplicated or redefined', async () => {
    await rejects(`INSERT INTO profile_achievements(user_id,achievement_id) VALUES ('${u1}','${badge}')`, /threshold has not been met/);
    await db.exec(attempt()); await db.exec(`insert into lesson_runs(enrollment_id,lesson_id,completed_at) values ('${enrollment}','${l1}',now())`); await db.exec(complete());
    assert.equal(await scalar(`SELECT count(*)::int FROM profile_achievements WHERE user_id='${u1}' AND achievement_id='${badge}'`), 1);
    await rejects(`INSERT INTO profile_achievements(user_id,achievement_id) VALUES ('${u1}','${badge}')`, /duplicate key/);
    await rejects("UPDATE achievements SET threshold=2", /immutable/);
    await db.exec(`UPDATE achievements SET status='retired', name='Retired badge' WHERE id='${badge}'`);
    assert.equal(await scalar(`SELECT count(*)::int FROM profile_achievements WHERE achievement_id='${badge}'`), 1);
    await db.exec(`INSERT INTO achievements(code,name,description,metric,threshold,status)
        VALUES ('BACKFILL','Backfill','Complete a lesson','completed_lessons',1,'draft')`);
    assert.equal(await scalar("SELECT count(*)::int FROM profile_achievements p JOIN achievements a ON a.id=p.achievement_id WHERE a.code='BACKFILL'"), 0);
    await db.exec("UPDATE achievements SET status='published' WHERE code='BACKFILL'");
    assert.equal(await scalar("SELECT count(*)::int FROM profile_achievements p JOIN achievements a ON a.id=p.achievement_id WHERE a.code='BACKFILL'"), 1);
});
test('challenge metrics count different perfect lessons and hide secret catalogs', async () => {
    await db.exec(attempt());
    const run = uid(950);
    await db.exec(`INSERT INTO lesson_runs(id,enrollment_id,lesson_id) VALUES ('${run}','${enrollment}','${l1}')`);
    await db.exec(`UPDATE lesson_runs SET perfect=true, completed_at=now() WHERE id='${run}'`);
    await db.exec(complete());
    assert.equal(await scalar(`SELECT (asignx_private.achievement_metrics('${u1}')->>'perfect_lessons')::int`), 1);
    assert.equal(await scalar(`SELECT (asignx_private.achievement_metrics('${u1}')->>'completed_courses')::int`), 1);
    await db.exec(`INSERT INTO achievements(code,name,description,metric,threshold,status,is_secret)
        VALUES ('SECRET_TEST','Hidden challenge','A secret requirement','perfect_lessons',1,'published',true)`);
    assert.equal(await scalar("SELECT count(*)::int FROM profile_achievements p JOIN achievements a ON a.id=p.achievement_id WHERE a.code='SECRET_TEST'"), 1);
    await asUser(u2);
    assert.equal(await scalar("SELECT count(*)::int FROM achievements WHERE is_secret"), 0);
    await db.exec('reset role');
    await db.exec(`INSERT INTO lesson_runs(enrollment_id,lesson_id,perfect,completed_at) VALUES ('${enrollment}','${l1}',true,now())`);
    assert.equal(await scalar(`SELECT (asignx_private.achievement_metrics('${u1}')->>'perfect_lessons')::int`), 1);
});
test('streak combines local dates, counts a date once and resets after a gap', async () => {
    await addPractice('now()'); await addPractice('now()');
    assert.equal(await scalar(`SELECT asignx_private.current_streak('${u1}')`), 1);
    await addPractice("now()-interval '1 day'");
    await addPractice("now()-interval '3 days'");
    assert.equal(await scalar(`SELECT asignx_private.current_streak('${u1}')`), 2);
    await db.exec('DELETE FROM practice_rounds');
    await addPractice("now()-interval '3 days'");
    assert.equal(await scalar(`SELECT asignx_private.current_streak('${u1}')`), 0);
});
test('account deletion cascades private activity but preserves shared content', async () => {
    await db.exec(attempt()); await db.exec(`insert into lesson_runs(enrollment_id,lesson_id,completed_at) values ('${enrollment}','${l1}',now())`); await db.exec(complete()); await addPractice();
    await db.exec(`DELETE FROM auth.users WHERE id='${u1}'`);
    for (const name of ['enrollments','lesson_progress','exercise_attempts','practice_rounds','practice_round_questions','practice_submissions']) {
        assert.equal(await scalar(`SELECT count(*)::int FROM ${name}`), 0, name);
    }
    assert.equal(await scalar('SELECT count(*)::int FROM courses'), 2);
});

test('legacy replacement guard handles absent tables and refuses populated tables', async () => {
    const migration = await readFile(new URL('../drizzle/20261021161839_asignx_application/migration.sql', import.meta.url), 'utf8');
    const guard = migration.split('--> statement-breakpoint')[0];
    await db.exec(guard);
    await db.exec('CREATE TABLE departments(id integer); INSERT INTO departments VALUES (1)');
    await rejects(guard, /Legacy departments\/subjects contain data/);
    await db.exec('DROP TABLE departments; CREATE TABLE subjects(id integer); INSERT INTO subjects VALUES (1)');
    await rejects(guard, /Legacy departments\/subjects contain data/);
    await db.exec('DELETE FROM subjects');
    await db.exec(guard);
});

test('pending signup creates no profile; verification creates exactly one learner profile', async () => {
    const pending = uid(300);
    await db.exec(`INSERT INTO auth.users(id,raw_user_meta_data) VALUES ('${pending}','{"display_name":"Pending learner","role":"admin"}')`);
    assert.equal(await scalar(`SELECT count(*)::int FROM profiles WHERE id='${pending}'`), 0);
    await rejects(`INSERT INTO profiles(id,display_name) VALUES ('${pending}','Bypass attempt')`, /verified account or anonymous learner/);
    await db.exec(`UPDATE auth.users SET raw_user_meta_data='{"display_name":"Updated pending name","role":"admin"}' WHERE id='${pending}'`);
    assert.equal(await scalar(`SELECT count(*)::int FROM profiles WHERE id='${pending}'`), 0);
    await db.exec(`UPDATE auth.users SET email_confirmed_at=now() WHERE id='${pending}'`);
    const { rows } = await db.query(`SELECT display_name,role FROM profiles WHERE id='${pending}'`);
    assert.deepEqual(rows, [{ display_name: 'Updated pending name', role: 'learner' }]);
    await db.exec(`UPDATE profiles SET display_name='Saved profile name',timezone='Asia/Manila' WHERE id='${pending}'; UPDATE auth.users SET email_confirmed_at=now() WHERE id='${pending}'`);
    assert.equal(await scalar(`SELECT count(*)::int FROM profiles WHERE id='${pending}'`), 1);
    assert.equal(await scalar(`SELECT display_name FROM profiles WHERE id='${pending}'`), 'Saved profile name');
    assert.equal(await scalar(`SELECT timezone FROM profiles WHERE id='${pending}'`), 'Asia/Manila');
});

test('guest profiles are learners and each guest can only see their own enrollment', async () => {
    const guestA = uid(302), guestB = uid(303);
    await db.exec(`INSERT INTO auth.users(id, is_anonymous, raw_user_meta_data) VALUES
        ('${guestA}', true, '{"role":"admin"}'), ('${guestB}', true, '{}');`);
    assert.deepEqual((await db.query(`SELECT display_name, role FROM profiles WHERE id IN ('${guestA}', '${guestB}')`)).rows,
        [{ display_name: 'Guest learner', role: 'learner' }, { display_name: 'Guest learner', role: 'learner' }]);
    await rejects(`UPDATE profiles SET role='admin' WHERE id='${guestA}'`, /verified account or anonymous learner/);
    await db.exec(`INSERT INTO enrollments(user_id, course_id) VALUES ('${guestA}', '${c1}'), ('${guestB}', '${c1}');`);
    await asUser(guestA);
    assert.deepEqual((await db.query('SELECT user_id FROM enrollments')).rows, [{ user_id: guestA }]);
    await db.exec('RESET ROLE');
    await asUser(guestB);
    assert.deepEqual((await db.query('SELECT user_id FROM enrollments')).rows, [{ user_id: guestB }]);
});

test('pending signup can be deleted without ever creating a profile', async () => {
    const pending = uid(301);
    await db.exec(`INSERT INTO auth.users(id) VALUES ('${pending}'); DELETE FROM auth.users WHERE id='${pending}'`);
    assert.equal(await scalar(`SELECT count(*)::int FROM profiles WHERE id='${pending}'`), 0);
});

test('upgrade removes empty pending profiles, preserves confirmed profiles, and refuses to erase activity', async () => {
    const upgradeDb = new PGlite();
    try {
        await upgradeDb.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
            CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb DEFAULT '{}',email_confirmed_at timestamptz, is_anonymous boolean NOT NULL DEFAULT false);
            CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
            GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
            GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;`);
        const folders = (await readdir(new URL('../drizzle/', import.meta.url))).sort();
        for (const folder of folders.filter(name => !name.endsWith('_confirmed_profiles') && name < '20261123203000_guest_profiles')) {
            await upgradeDb.exec(await readFile(new URL(`../drizzle/${folder}/migration.sql`, import.meta.url), 'utf8'));
        }
        const pending = uid(310), confirmed = uid(311), activePending = uid(312);
        await upgradeDb.exec(`INSERT INTO auth.users(id,email_confirmed_at) VALUES ('${pending}',null),('${confirmed}',now());
            UPDATE profiles SET display_name='Keep my profile',role='admin',timezone='Asia/Manila' WHERE id='${confirmed}'`);
        const migration = await readFile(new URL('../drizzle/20261022172738_confirmed_profiles/migration.sql', import.meta.url), 'utf8');
        await upgradeDb.exec(`BEGIN; INSERT INTO auth.users(id) VALUES ('${activePending}');
            INSERT INTO recognition_sessions(user_id) VALUES ('${activePending}'); SAVEPOINT before_migration;`);
        await assert.rejects(upgradeDb.exec(migration), /Unconfirmed profiles have saved activity/);
        await upgradeDb.exec('ROLLBACK TO SAVEPOINT before_migration');
        assert.equal((await upgradeDb.query(`SELECT count(*)::int AS n FROM recognition_sessions WHERE user_id='${activePending}'`)).rows[0].n, 1);
        await upgradeDb.exec('ROLLBACK');
        await upgradeDb.exec(`BEGIN; ${migration} COMMIT;`);
        assert.equal((await upgradeDb.query(`SELECT count(*)::int AS n FROM profiles WHERE id='${pending}'`)).rows[0].n, 0);
        assert.equal((await upgradeDb.query(`SELECT count(*)::int AS n FROM auth.users WHERE id='${pending}'`)).rows[0].n, 1);
        assert.deepEqual((await upgradeDb.query(`SELECT display_name,role,timezone FROM profiles WHERE id='${confirmed}'`)).rows,
            [{ display_name: 'Keep my profile', role: 'admin', timezone: 'Asia/Manila' }]);
        await upgradeDb.exec(`UPDATE auth.users SET email_confirmed_at=now() WHERE id='${pending}'`);
        assert.equal((await upgradeDb.query(`SELECT count(*)::int AS n FROM profiles WHERE id='${pending}'`)).rows[0].n, 1);
    } finally { await upgradeDb.close(); }
});


test('normalized histories enforce run ownership, question membership and award uniqueness',async()=>{
 const run=uid(950);
 await rejects(`insert into lesson_runs(enrollment_id,lesson_id) values ('${enrollment}','${l2}')`,/Run enrollment lesson mismatch/);
 await db.exec(`insert into lesson_runs(id,enrollment_id,lesson_id) values ('${run}','${enrollment}','${l1}')`);
 await db.exec(`update lessons set is_published=false where id='${l2}';insert into exercises(id,lesson_id,prompt,sort_order) values ('${uid(951)}','${l2}','Other',1)`);
 await rejects(`insert into lesson_run_questions(run_id,exercise_id,xp_value,sort_order) values ('${run}','${uid(951)}',10,1)`,/Run question lesson mismatch/);
 await db.exec(attempt());
 await db.exec(`insert into enrollments(id,user_id,course_id) values ('${uid(952)}','${u2}','${c1}');insert into exercise_attempts(id,enrollment_id,exercise_id,selected_option_id,is_correct) values ('${uid(953)}','${uid(952)}','${exercise}','${correct}',false)`);
 await rejects(`insert into lesson_run_questions(run_id,exercise_id,xp_value,sort_order,attempt_id) values ('${run}','${exercise}',10,1,'${uid(953)}')`,/Run answer ownership mismatch/);
 await rejects(`insert into xp_awards(enrollment_id,lesson_id,run_id,source,amount) values ('${enrollment}','${l2}','${run}','replay',10)`,/XP award relationship mismatch/);
 await db.exec(`insert into xp_awards(enrollment_id,lesson_id,run_id,exercise_id,source,amount) values ('${enrollment}','${l1}','${run}','${exercise}','first_question',10)`);
 await rejects(`insert into xp_awards(enrollment_id,lesson_id,exercise_id,source,amount) values ('${enrollment}','${l1}','${exercise}','claim',0)`,/duplicate key/);
 await rejects('update xp_awards set amount=100',/immutable/);
 const round=uid(954);
 await db.exec(`insert into practice_rounds(id,user_id) values ('${round}','${u1}');insert into practice_round_questions values ('${round}',0,'${exercise}')`);
 await rejects(`insert into practice_submissions values ('${uid(955)}','${round}',0,'${uid(999)}',true,now())`,/Practice answer does not belong/);
 await db.exec(`insert into practice_submissions values ('${uid(956)}','${round}',0,'${wrong}',true,now())`);
 assert.equal(await scalar('select is_correct from practice_submissions'),false);
 await asUser(u1);
 for(const table of ['xp_awards','practice_round_questions','practice_submissions'])await rejects(`select * from ${table}`,/permission denied/);
});
