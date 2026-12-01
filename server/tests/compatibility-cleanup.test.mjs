import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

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
  assert.deepEqual((await db.query('SELECT id,title,cover_config FROM courses')).rows,before.rows);
  assert.deepEqual((await db.query('SELECT * FROM profile_achievements')).rows,awards.rows);
  assert.equal((await db.query("SELECT to_regclass('public.user_achievements') AS old")).rows[0].old,null);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='courses' AND column_name LIKE 'cover_%'")).rows[0].n,1);
 } finally {await db.close();}
});
