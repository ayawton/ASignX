import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { repairCompatibilityHistory } from '../scripts/repair-compatibility-migration.mjs'

const cover = { text: 'Keep this graphic', font: 'outfit', weight: '600', size: 100, angle: -18, density: 5, style: 'plain', tone: 'sky' }
const retired = async db => {
    await db.exec(`create schema drizzle;
        create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint,name text);
        create table courses(id int primary key,title text,cover_config jsonb not null);
        create table profile_achievements(user_id int,achievement_id int,unlocked_at timestamptz);
        insert into profile_achievements values(1,2,'2026-11-30T00:00:00Z');`)
    await db.query('insert into courses values(1,$1,$2)', ['Preserve course', JSON.stringify(cover)])
}

test('verified retired schema repairs only its missing journal row and is repeatable', async () => {
    const db = new PGlite()
    try {
        await retired(db)
        await db.exec("insert into drizzle.__drizzle_migrations(hash,created_at,name) values('untouched',1,'earlier_migration')")
        const before = (await db.query('select * from courses')).rows
        const awards = (await db.query('select * from profile_achievements')).rows
        assert.match(await repairCompatibilityHistory(db), /repaired its migration record/)
        assert.match(await repairCompatibilityHistory(db), /already recorded/)
        assert.deepEqual((await db.query('select * from courses')).rows, before)
        assert.deepEqual((await db.query('select * from profile_achievements')).rows, awards)
        const rows = (await db.query('select * from drizzle.__drizzle_migrations order by id')).rows
        assert.equal(rows.length, 2)
        assert.equal(rows[0].hash, 'untouched')
        assert.equal(rows[1].name, '20261130164423_retire_legacy_compatibility')
        assert.equal(rows[1].hash.length, 64)
        assert.equal(Number(rows[1].created_at), Date.UTC(2026, 10, 30, 16, 44, 23))
        await db.query('update drizzle.__drizzle_migrations set name=null where id=$1', [rows[1].id])
        assert.match(await repairCompatibilityHistory(db), /repaired its migration record/)
        assert.equal((await db.query('select count(*)::int as count from drizzle.__drizzle_migrations')).rows[0].count, 2, 'Unnamed canonical records are renamed, not duplicated')
    } finally { await db.close() }
})

test('fresh and unretired databases migrate normally; partial retirement refuses history edits', async () => {
    const db = new PGlite()
    try {
        assert.match(await repairCompatibilityHistory(db), /Fresh database/)
        await db.exec(`create table courses(id int,cover_text text,cover_font text,cover_weight text,cover_size int,
            cover_angle int,cover_density int,cover_style text,cover_tone text)`)
        assert.match(await repairCompatibilityHistory(db), /normal migration/)
        await db.exec('alter table courses drop column cover_text')
        await assert.rejects(repairCompatibilityHistory(db), /Partial cover retirement/)
        assert.equal((await db.query("select to_regclass('drizzle.__drizzle_migrations') as journal")).rows[0].journal, null)
    } finally { await db.close() }
})

test('incomplete effects, invalid covers and ambiguous history are rejected without mutation', async () => {
    const db = new PGlite()
    try {
        await retired(db)
        await db.exec('create view user_achievements as select * from profile_achievements')
        await assert.rejects(repairCompatibilityHistory(db), /incomplete/)
        await db.exec("drop view user_achievements;update courses set cover_config='{}'")
        await assert.rejects(repairCompatibilityHistory(db), /incompatible/)
        await db.query('update courses set cover_config=$1', [JSON.stringify(cover)])
        await db.exec("insert into drizzle.__drizzle_migrations(hash,created_at,name) values('different',1,'20261130164423_retire_legacy_compatibility')")
        const before = (await db.query('select * from drizzle.__drizzle_migrations')).rows
        await assert.rejects(repairCompatibilityHistory(db), /Ambiguous/)
        assert.deepEqual((await db.query('select * from drizzle.__drizzle_migrations')).rows, before)
    } finally { await db.close() }
})
