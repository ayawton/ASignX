import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { coverDefaults, coverConfig } from '../dist/courseCover.js';

test('cover JSONB migration preserves graphics, validates direct writes and bridges rolling deployments', async () => {
 const db = new PGlite();
 try {
  await db.exec(`create table courses(id int primary key,title text,is_published boolean default false,
   cover_text varchar(32) not null default '',cover_font varchar(12) not null default 'outfit',
   cover_weight varchar(3) not null default '600',cover_size int not null default 100,
   cover_angle int not null default -18,cover_density int not null default 5,
   cover_style varchar(12) not null default 'plain',cover_tone varchar(12) not null default 'sky');
   insert into courses(id,title,is_published,cover_text,cover_font,cover_weight,cover_size,cover_angle,cover_density,cover_style,cover_tone)
   values(1,'Existing published course',true,'Aa','chalk','700',140,25,3,'pattern','mint'),(2,'Default',false,'','outfit','600',100,-18,5,'plain','sky');`);
  const before=(await db.query('select * from courses order by id')).rows;
  await db.exec(await readFile(new URL('../drizzle/20261130091606_course_cover_config/migration.sql',import.meta.url),'utf8'));
  const after=(await db.query('select * from courses order by id')).rows;
  for(let i=0;i<before.length;i++) {
   const {cover_config,...legacy}=after[i];
   assert.deepEqual(legacy,before[i],'Backfill preserves all original columns and publication');
   assert.deepEqual(cover_config,coverConfig(before[i]));
  }
  await db.exec("insert into courses(id,title) values(3,'New default')");
  const get=async id=>(await db.query('select * from courses where id=$1',[id])).rows[0];
  assert.deepEqual((await get(3)).cover_config,coverDefaults);
  const custom={...coverDefaults,text:'JSONB',angle:0,size:180,tone:'pink',style:'frame'};
  await db.query('update courses set cover_config=$1::jsonb where id=1',[JSON.stringify(custom)]);
  assert.deepEqual((await get(1)).cover_config,custom);
  assert.equal((await get(1)).cover_text,'JSONB');
  assert.equal((await get(1)).cover_angle,0);
  await db.exec("update courses set cover_tone='yellow',cover_size=80 where id=1");
  assert.deepEqual((await get(1)).cover_config,{...custom,tone:'yellow',size:80});
  await db.query("update courses set cover_config=$1::jsonb,cover_text='Conflicting old write' where id=1",[JSON.stringify(custom)]);
  assert.equal((await get(1)).cover_text,'JSONB','A changed JSONB document takes priority');
  await db.exec("insert into courses(id,title,cover_text,cover_tone) values(4,'Old writer','Legacy','peach')");
  assert.deepEqual((await get(4)).cover_config,{...coverDefaults,text:'Legacy',tone:'peach'});
  for(const invalid of [null,[],{},'text',{...custom,extra:true},{...custom,text:null},{...custom,text:'x'.repeat(33)},
   {...custom,font:'invalid'},{...custom,weight:600},{...custom,style:'invalid'},{...custom,tone:'invalid'},
   {...custom,size:'100'},{...custom,size:59},{...custom,size:181},{...custom,size:100.5},
   {...custom,angle:-46},{...custom,angle:46},{...custom,angle:null},{...custom,density:0},{...custom,density:6},{...custom,density:2.5}]) {
   await assert.rejects(db.query('update courses set cover_config=$1::jsonb where id=1',[JSON.stringify(invalid)]));
   assert.deepEqual((await get(1)).cover_config,custom,'Invalid writes leave the graphic intact');
  }
  await assert.rejects(db.exec("update courses set cover_tone='invalid' where id=1"));
 } finally { await db.close(); }
});
