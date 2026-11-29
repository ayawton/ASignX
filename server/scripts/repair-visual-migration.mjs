import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import pg from 'pg'

const name = '20261128010000_visual_exercises'
const createdAt = Date.UTC(2026, 10, 28, 1)

// This repair is deliberately limited to the manually applied visual-exercise
// migration. Never baseline other migrations merely because a column exists.
export async function repairVisualHistory(client) {
    const { rows: columns } = await client.query(`select table_name,column_name,data_type,character_maximum_length
        from information_schema.columns where table_schema='public'
        and ((table_name='exercise_options' and column_name='sign_id')
        or (table_name='exercises' and column_name='target_word'))`)
    if (!columns.some(c => c.table_name === 'exercise_options' && c.column_name === 'sign_id' && c.data_type === 'uuid') ||
        !columns.some(c => c.table_name === 'exercises' && c.column_name === 'target_word' && c.data_type === 'character varying' && c.character_maximum_length === 20)) {
        throw new Error('Visual migration columns are missing or incompatible. No history was changed.')
    }
    const { rows: constraints } = await client.query(`select c.conname,pg_get_constraintdef(c.oid) as definition
        from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace
        where n.nspname='public' and t.relname in ('exercises','exercise_options')`)
    const definition = key => constraints.find(c => c.conname === key)?.definition || ''
    if (!/FOREIGN KEY \(sign_id\) REFERENCES (?:public\.)?signs\(id\) ON DELETE RESTRICT/.test(definition('exercise_options_sign_id_signs_id_fkey')) ||
        !['fingerspelling','target_word','sign_id'].every(s => definition('exercises_target_word_valid').includes(s)) ||
        !['choice','boolean','recognition','fingerspelling','watch_choice','video_choice'].every(s => definition('exercises_answer_type_valid').includes(`'${s}'`))) {
        throw new Error('Visual migration constraints are missing or incompatible. No history was changed.')
    }
    const { rows: functions } = await client.query(`select p.proname,p.prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname='asignx_private' and p.proname in ('grade_exercise','validate_publication') and p.pronargs=0`)
    if (!functions.some(f => f.proname === 'grade_exercise' && ['fingerspelling','target_word','recognition_confidence'].every(s => f.prosrc.includes(s))) ||
        !functions.some(f => f.proname === 'validate_publication' && ['fingerspelling','video_choice','watch_choice'].every(s => f.prosrc.includes(s)))) {
        throw new Error('Visual migration functions are missing or incompatible. No history was changed.')
    }
    const { rows: journalColumns } = await client.query(`select column_name from information_schema.columns
        where table_schema='drizzle' and table_name='__drizzle_migrations'`)
    if (!['id','hash','created_at','name'].every(key => journalColumns.some(c => c.column_name === key))) {
        throw new Error('Expected the current Drizzle migration journal. No history was changed.')
    }
    const hash = createHash('sha256').update(await readFile(new URL(`../drizzle/${name}/migration.sql`, import.meta.url))).digest('hex')
    await client.query('begin')
    try {
        await client.query('lock table drizzle.__drizzle_migrations in exclusive mode')
        const { rows } = await client.query('select id,name,hash,created_at from drizzle.__drizzle_migrations')
        const named = rows.filter(row => row.name === name)
        if (named.length > 1) throw new Error('Duplicate visual migration names require review. No history was changed.')
        if (named.length) {
            await client.query('commit')
            return 'Visual migration is already recorded; no repair needed.'
        }
        const matches = rows.filter(row => row.hash === hash || Number(row.created_at) === createdAt)
        if (matches.length > 1 || matches.some(row => row.name && row.name !== name)) {
            throw new Error('Ambiguous visual migration history requires review. No history was changed.')
        }
        if (matches.length) {
            await client.query('update drizzle.__drizzle_migrations set name=$1 where id=$2', [name, matches[0].id])
        } else {
            await client.query('insert into drizzle.__drizzle_migrations(hash,created_at,name) values($1,$2,$3)', [hash, createdAt, name])
        }
        await client.query('commit')
        return 'Verified existing visual migration and repaired its journal name. Learner data was unchanged.'
    } catch (error) {
        await client.query('rollback')
        throw error
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.')
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 })
    try {
        await client.connect()
        console.log(await repairVisualHistory(client))
    } catch (error) {
        console.error(error.code ? `Migration history repair failed (${error.code}). No repair was completed.` : error.message)
        process.exitCode = 1
    } finally {
        await client.end()
    }
}
