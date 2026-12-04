import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import pg from 'pg'

const name = '20261130164423_retire_legacy_compatibility'
const createdAt = Date.UTC(2026, 10, 30, 16, 44, 23)
const mirrors = ['cover_text', 'cover_font', 'cover_weight', 'cover_size', 'cover_angle', 'cover_density', 'cover_style', 'cover_tone']

/** Reconcile only the old retirement whose effects can be verified completely. */
export async function repairCompatibilityHistory(client) {
    await client.query('begin')
    try {
        const { rows: columns } = await client.query(`select column_name,data_type,is_nullable from information_schema.columns
            where table_schema='public' and table_name='courses'`)
        if (!columns.length) {
            await client.query('commit')
            return 'Fresh database: no compatibility repair needed.'
        }
        await client.query('lock table public.courses in access exclusive mode')
        // Recheck under the lock rather than trusting a pre-lock schema observation.
        const { rows: lockedColumns } = await client.query(`select column_name,data_type,is_nullable from information_schema.columns
            where table_schema='public' and table_name='courses'`)
        const count = lockedColumns.filter(column => mirrors.includes(column.column_name)).length
        if (count === 8) {
            await client.query('commit')
            return 'Legacy cover mirrors are present: normal migration will retire them.'
        }
        if (count !== 0) throw Error('Partial cover retirement detected. No history was changed; review the remaining legacy columns.')
        if (!lockedColumns.some(column => column.column_name === 'cover_config' && column.data_type === 'jsonb' && column.is_nullable === 'NO')) {
            throw Error('The canonical non-null JSONB cover column is missing or incompatible. No history was changed.')
        }
        const { rows: [state] } = await client.query(`select
            to_regclass('public.user_achievements') is null as legacy_absent,
            to_regclass('public.profile_achievements') is not null as awards_present,
            not exists(select 1 from pg_trigger where tgrelid='public.courses'::regclass and tgname='courses_sync_cover_config') as trigger_absent,
            to_regprocedure('public.sync_course_cover_config()') is null as function_absent,
            not exists(select 1 from public.courses where (jsonb_typeof(cover_config)='object'
                and cover_config ?& array['text','font','weight','size','angle','density','style','tone']) is not true) as covers_valid`)
        if (!state || !Object.values(state).every(value => value === true)) {
            throw Error('Compatibility retirement is incomplete or canonical cover data is incompatible. No history was changed.')
        }
        const { rows: journal } = await client.query(`select column_name from information_schema.columns
            where table_schema='drizzle' and table_name='__drizzle_migrations'`)
        if (!['id', 'hash', 'created_at', 'name'].every(key => journal.some(column => column.column_name === key))) {
            throw Error('Expected the current Drizzle migration journal. No history was changed.')
        }
        await client.query('lock table drizzle.__drizzle_migrations in exclusive mode')
        const hash = createHash('sha256').update(await readFile(new URL(`../drizzle/${name}/migration.sql`, import.meta.url))).digest('hex')
        const { rows } = await client.query('select id,name,hash,created_at from drizzle.__drizzle_migrations')
        const matching = rows.filter(row => row.name === name || row.hash === hash || Number(row.created_at) === createdAt)
        if (matching.length > 1 || matching.some(row => (row.name && row.name !== name) || row.hash !== hash || Number(row.created_at) !== createdAt)) {
            throw Error('Ambiguous compatibility migration history requires review. No history was changed.')
        }
        if (matching[0]?.name === name) {
            await client.query('commit')
            return 'Compatibility retirement is already recorded; no repair needed.'
        }
        if (matching.length) await client.query('update drizzle.__drizzle_migrations set name=$1 where id=$2', [name, matching[0].id])
        else await client.query('insert into drizzle.__drizzle_migrations(hash,created_at,name) values($1,$2,$3)', [hash, createdAt, name])
        await client.query('commit')
        return 'Verified completed cover retirement and repaired its migration record. Course data and learner awards were unchanged.'
    } catch (error) {
        await client.query('rollback')
        throw error
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is not configured.')
    const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n')
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000,
        ...(process.env.NODE_ENV === 'production' || ca ? { ssl: { rejectUnauthorized: true, ...(ca ? { ca } : {}) } } : {}) })
    try {
        await client.connect()
        console.log(await repairCompatibilityHistory(client))
    } catch (error) {
        console.error(error.code ? `Compatibility history check failed (${error.code}). No repair was completed.` : error.message)
        process.exitCode = 1
    } finally { await client.end() }
}
