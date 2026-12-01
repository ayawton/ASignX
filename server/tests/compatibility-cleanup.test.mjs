import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { createGuestDatabase } from '../dist/db/guestDatabase.js';

test('cleanup preserves awards and covers, rejects drift, and supports guest snapshots across rollout', async () => {
 const db = new PGlite();
 const directory = await mkdtemp(join(tmpdir(), 'asignx-guest-cleanup-'));
 const savedTemplate = process.env.ASIGNX_GUEST_TEMPLATE;
 let guest;
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}',
   email_confirmed_at timestamptz, is_anonymous boolean not null default false);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  const root = new URL('../drizzle/', import.meta.url);
  const folders = (await readdir(root)).sort();
  const cleanup = '20261201090000_retire_legacy_compatibility';
  assert.ok(folders.includes(cleanup));
  for (const folder of folders.filter(name => name < cleanup && name !== '20261130164423_retire_legacy_compatibility')) await db.exec(await readFile(new URL(folder + '/migration.sql', root), 'utf8'));
  const oldTemplate = join(directory, 'guest.gz');
  await writeFile(oldTemplate, new Uint8Array(await (await db.dumpDataDir('gzip')).arrayBuffer()));
  await db.exec(`insert into auth.users(id,email_confirmed_at) values ('00000000-0000-4000-8000-000000000001',now());
   set session_replication_role=replica;
   insert into profile_achievements(user_id,achievement_id) select '00000000-0000-4000-8000-000000000001',id from achievements limit 1;
   set session_replication_role=origin;
   insert into courses(title,is_published,cover_text,cover_tone) values ('Preserved',true,'Custom','mint');`);
  const awards = (await db.query('select * from profile_achievements')).rows;
  assert.equal(awards.length, 1);
  const covers = (await db.query('select id,cover_config from courses')).rows;
  const catalog = { begin: async (_mode, callback) => callback(async (parts) => (await db.query(parts.join(''))).rows) };
  guest = await createGuestDatabase(catalog);
  assert.deepEqual((await guest.database.query('select id,cover_config from courses')).rows, covers);
  await guest.database.close(); guest = null;
  const sql = await readFile(new URL(cleanup + '/migration.sql', root), 'utf8');
  await db.exec(`alter table courses disable trigger courses_sync_cover_config; update courses set cover_text='Drift'`);
  await assert.rejects(db.exec(sql), /Cover mirrors differ/);
  await db.exec(`update courses set cover_text='Custom'; alter table courses enable trigger courses_sync_cover_config`);
  await db.exec(sql);
  await db.exec(sql); // Re-running after retirement must not query removed columns.
  assert.deepEqual((await db.query('select * from profile_achievements')).rows, awards);
  assert.deepEqual((await db.query('select id,cover_config from courses')).rows, covers);
  assert.equal((await db.query("select to_regclass('public.user_achievements') as name")).rows[0].name, null);
  assert.equal((await db.query("select count(*)::int as n from information_schema.columns where table_name='courses' and column_name like 'cover_%' and column_name <> 'cover_config'")).rows[0].n, 0);
  guest = await createGuestDatabase(catalog);
  assert.deepEqual((await guest.database.query('select id,cover_config from courses')).rows, covers);
  await guest.database.close(); guest = null;
  process.env.ASIGNX_GUEST_TEMPLATE = oldTemplate;
  guest = await createGuestDatabase(catalog);
  assert.deepEqual((await guest.database.query('select id,cover_config from courses')).rows, covers);
  assert.equal((await guest.database.query('select cover_text from courses')).rows[0].cover_text, 'Custom');
 } finally {
  if (savedTemplate === undefined) delete process.env.ASIGNX_GUEST_TEMPLATE;
  else process.env.ASIGNX_GUEST_TEMPLATE = savedTemplate;
  if (guest) await guest.database.close(); await db.close();
  await rm(directory, { recursive: true, force: true });
 }
});

test('compatibility retirement guards legacy data and preserves JSONB graphics and awards',async()=>{
 const db=new PGlite();
 const migration=await readFile(new URL('../drizzle/20261130164423_retire_legacy_compatibility/migration.sql',import.meta.url),'utf8');
 const apply=()=>db.transaction(tx=>tx.exec(migration));
 try {
  await db.exec(`CREATE TABLE courses(id int primary key,title text,cover_text text default '',
   cover_font text default 'outfit',cover_weight text default '600',cover_size int default 100,
   cover_angle int default -18,cover_density int default 5,cover_style text default 'plain',cover_tone text default 'sky');
   INSERT INTO courses(id,title,cover_text) VALUES(1,'Preserve course','Keep me');
   CREATE TABLE profile_achievements(user_id int,achievement_id int,unlocked_at timestamptz);
   INSERT INTO profile_achievements VALUES(1,2,'2026-11-30T00:00:00Z');
   CREATE TABLE user_achievements(user_id int);`);
  await db.exec(await readFile(new URL('../drizzle/20261130091606_course_cover_config/migration.sql',import.meta.url),'utf8'));
  await assert.rejects(apply,/not a compatibility view/);
  await db.exec('DROP TABLE user_achievements; CREATE VIEW user_achievements AS SELECT * FROM profile_achievements;');
  await db.exec(`ALTER TABLE courses DISABLE TRIGGER courses_sync_cover_config; UPDATE courses SET cover_text='Uncopied';`);
  await assert.rejects(apply,/mirrors differ/);
  await db.exec(`UPDATE courses SET cover_text=cover_config->>'text'; ALTER TABLE courses ENABLE TRIGGER courses_sync_cover_config;`);
  const before=await db.query('SELECT id,title,cover_config FROM courses');
  const awards=await db.query('SELECT * FROM profile_achievements');
  await apply();
  await db.transaction(async tx => tx.exec(await readFile(new URL('../drizzle/20261201090000_retire_legacy_compatibility/migration.sql',import.meta.url),'utf8')));
  assert.deepEqual((await db.query('SELECT id,title,cover_config FROM courses')).rows,before.rows);
  assert.deepEqual((await db.query('SELECT * FROM profile_achievements')).rows,awards.rows);
  assert.equal((await db.query("SELECT to_regclass('public.user_achievements') AS old")).rows[0].old,null);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='courses' AND column_name LIKE 'cover_%'")).rows[0].n,1);
 } finally {await db.close();}
});
