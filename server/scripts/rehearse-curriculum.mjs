import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../../',import.meta.url)));
import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../server/package.json', import.meta.url));
const postgres = require('postgres');
const root = path.resolve('work/db-cleanup');
const backup = (await fs.readFile(path.join(root, 'latest-backup.txt'), 'utf8')).trim();
if(!backup.startsWith(root+path.sep))throw Error('Recovery copy must be inside work/db-cleanup');
const manifest = JSON.parse(await fs.readFile(path.join(backup, 'manifest.json')));
const bin = path.join(root, 'tools/pgsql/bin');
const data = path.join(backup, `curriculum-restore-${Date.now()}`);
const port = await new Promise(resolve => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const port=s.address().port; s.close(() => resolve(port)); }); });
const run = (exe,args) => spawnSync(path.join(bin,exe+'.exe'),args,{windowsHide:true,encoding:'utf8',maxBuffer:8e6,...(exe==='pg_ctl'?{stdio:'ignore'}:{})});
let started=false, db;
try {
  let result = run('initdb', ['-D',data,'-U','backup_check','-A','trust','--encoding=UTF8','--no-locale']);
  if(result.status!==0)throw Error('initdb failed');
  result=run('pg_ctl',['-D',data,'-l',path.join(backup,'local-restore.log'),'-o',`-h 127.0.0.1 -p ${port}`,'-w','start']);
  if(result.status!==0)throw Error('local server start failed');
  started=true;
  db=postgres({host:'127.0.0.1',port,username:'backup_check',database:'postgres',ssl:false});
  await db.unsafe("SET TIME ZONE 'UTC'");
  await db.unsafe(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid primary key,raw_user_meta_data jsonb,email_confirmed_at timestamptz,is_anonymous boolean);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    DROP SCHEMA public;`);
  for(const row of JSON.parse(await fs.readFile(path.join(backup,'restore-auth-ids.json')))) await db`insert into auth.users(id) values(${row.id})`;
  result=run('pg_restore',['--host','127.0.0.1','--port',String(port),'--username','backup_check','--dbname','postgres','--exit-on-error','--no-owner','--no-privileges',path.join(backup,'application.dump')]);
  if(result.status!==0){await fs.writeFile(path.join(backup,'restore-error.txt'),result.stderr);throw Error('application restore failed');}
  const counts={};
  for(const name of Object.keys(manifest.expectedRows)){const [row]=await db`select count(*)::int as count from ${db(`public.${name}`)}`;counts[name]=row.count;}
  if(JSON.stringify(counts)!==JSON.stringify(manifest.expectedRows))throw Error('restored row counts differ');
  const [hash]=await db`select md5(coalesce(string_agg(row_to_json(a)::text,E'\n' order by user_id,achievement_id),'')) as awards from profile_achievements a`;
  if(hash.awards!==manifest.awardFingerprint)throw Error('restored awards differ');
  const covers=await db`select id,cover_config from courses order by id`;
  if(JSON.stringify(covers)!==JSON.stringify(JSON.parse(await fs.readFile(path.join(backup,'expected-covers.json')))))throw Error('restored covers differ');

  const originalLedger=await db`select coalesce(jsonb_agg(to_jsonb(a)-'curriculum_run_id'-'question_identity' order by id),'[]'::jsonb) as rows from xp_awards a`;
  const originalRuns=await db`select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]'::jsonb) as rows from lesson_runs r`;
  const originalProgress=await db`select coalesce(jsonb_agg(to_jsonb(p) order by enrollment_id,lesson_id),'[]'::jsonb) as rows from lesson_progress p`;
  const originalMetrics=await db`select id,asignx_private.achievement_metrics(id) as metrics from profiles order by id`;
  const originalHearts=await db`select * from learner_hearts order by user_id`;
  const localUrl='postgres://backup_check@127.0.0.1:'+port+'/postgres';
  const localEnv={...process.env,DATABASE_URL:localUrl};
  for(const args of [['scripts/repair-compatibility-migration.mjs'],['node_modules/drizzle-kit/bin.cjs','migrate']]){
    const applied=spawnSync(process.execPath,args,{cwd:path.resolve('server'),env:localEnv,windowsHide:true,encoding:'utf8',maxBuffer:8e6});
    if(applied.status!==0){await fs.writeFile(path.join(root,'curriculum-migration-error.log'),applied.stderr+'\n'+applied.stdout);throw Error('clone migration failed; inspect private local log');}
  }
  const finalLedger=await db`select coalesce(jsonb_agg(to_jsonb(a)-'curriculum_run_id'-'question_identity' order by id),'[]'::jsonb) as rows from learning_archive_20261202.xp_awards a`;
  const finalRuns=await db`select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]'::jsonb) as rows from learning_archive_20261202.lesson_runs r`;
  const finalProgress=await db`select coalesce(jsonb_agg(to_jsonb(p) order by enrollment_id,lesson_id),'[]'::jsonb) as rows from learning_archive_20261202.lesson_progress p`;
  if(JSON.stringify(originalLedger)!==JSON.stringify(finalLedger)||JSON.stringify(originalRuns)!==JSON.stringify(finalRuns)||JSON.stringify(originalProgress)!==JSON.stringify(finalProgress))throw Error('Archived ledger/run/progress record changed');
  const [finalAwards]=await db`select md5(coalesce(string_agg(row_to_json(a)::text,E'\n' order by user_id,achievement_id),'')) as awards from profile_achievements a`;
  const finalCovers=await db`select id,cover_config from courses order by id`;
  if(finalAwards.awards!==hash.awards||JSON.stringify(finalCovers)!==JSON.stringify(covers))throw Error('Earned badges or course artwork changed');
  const [balance]=await db`select (select coalesce(sum(amount),0) from xp_awards)=(select coalesce(sum(amount),0) from learning_archive_20261202.xp_awards) as preserved`;
  if(!balance.preserved)throw Error('XP balance changed');
  const [active]=await db`select (select count(*) from units)+(select count(*) from lessons)+(select count(*) from exercises)+(select count(*) from exercise_attempts) as count`;
  if(Number(active.count)!==0)throw Error('Active hierarchy must start empty');
  const finalMetrics=await db`select id,asignx_private.achievement_metrics(id) as metrics from profiles order by id`;
  for(let i=0;i<originalMetrics.length;i++)for(const key of ['completed_lessons','perfect_lessons','successful_practices','total_xp','streak_days'])if(String(originalMetrics[i].metrics[key])!==String(finalMetrics[i].metrics[key]))throw Error('Historical learning metric changed: '+key);
  if(JSON.stringify(originalHearts)!==JSON.stringify(await db`select * from learner_hearts order by user_id`))throw Error('Heart balances changed');
  const rehearsalResult={historicalMetricsPreserved:true,heartsPreserved:true,scope:'restored local application backup only',migrationPassed:true,oldRecordsArchived:true,activeHierarchyEmpty:true,xpBalancesPreserved:true,originalLedgerRunsAndProgressPreserved:true,earnedBadgesAndCourseArtworkPreserved:true,hostedStorageTested:false};
  await fs.writeFile(path.join(root,'curriculum-rehearsal.json'),JSON.stringify(rehearsalResult,null,2));
  console.log(JSON.stringify(rehearsalResult));

} catch(e){console.error(JSON.stringify({restoreFailed:true,stage:e.message,code:e.code}));process.exitCode=1;}
finally{if(db)await db.end({timeout:2});if(started){const stopped=run('pg_ctl',['-D',data,'-m','fast','-w','stop']);console.log(JSON.stringify({localServerStopped:stopped.status===0}));}}
