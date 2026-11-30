import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { repairVisualHistory } from '../scripts/repair-visual-migration.mjs'

test('visual migration history repair checks schema, preserves data and is repeatable', async () => {
    const db = new PGlite()
    try {
        await db.exec(`create schema asignx_private; create schema drizzle;
            create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint,name text);
            create table signs(id uuid primary key);
            create table exercises(id uuid primary key,answer_type text,sign_id uuid, constraint exercises_answer_type_valid check(answer_type in ('choice','boolean','recognition')));
            create table exercise_options(id uuid,exercise_id uuid,option_text text,is_correct boolean);
            create table learner_data(value text); insert into learner_data values('keep this');`)
        await assert.rejects(() => repairVisualHistory(db), /columns are missing or incompatible/)
        assert.equal((await db.query('select count(*)::int as n from drizzle.__drizzle_migrations')).rows[0].n, 0)
        await db.exec(await readFile(new URL('../drizzle/20261128010000_visual_exercises/migration.sql', import.meta.url), 'utf8'))
        await db.query('insert into drizzle.__drizzle_migrations(hash,created_at) values($1,$2)', ['old-manual-hash', Date.UTC(2026,10,28,1)])
        assert.match(await repairVisualHistory(db), /repaired its journal name/)
        assert.match(await repairVisualHistory(db), /already recorded/)
        assert.equal((await db.query('select count(*)::int as n from drizzle.__drizzle_migrations')).rows[0].n, 1)
        assert.equal((await db.query('select hash from drizzle.__drizzle_migrations')).rows[0].hash, 'old-manual-hash','Existing audit hash is preserved')
        await db.exec('delete from drizzle.__drizzle_migrations')
        assert.match(await repairVisualHistory(db), /repaired its journal name/)
        assert.equal((await db.query('select name from drizzle.__drizzle_migrations')).rows[0].name, '20261128010000_visual_exercises')
        assert.equal((await db.query('select value from learner_data')).rows[0].value,'keep this')
        await db.exec('delete from drizzle.__drizzle_migrations; alter table exercises drop constraint exercises_target_word_valid')
        await assert.rejects(() => repairVisualHistory(db), /constraints are missing or incompatible/)
        assert.equal((await db.query('select count(*)::int as n from drizzle.__drizzle_migrations')).rows[0].n,0)
    } finally { await db.close() }
})
