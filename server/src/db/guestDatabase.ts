import { PGlite } from '@electric-sql/pglite';
import type { Sql } from 'postgres';
import { readFile, readdir } from 'node:fs/promises';
import {createFinalGuestDatabase} from './finalGuestDatabase.js';

type Query = Pick<PGlite, 'query'>;
function tag(query: Query) {
    return async (parts: TemplateStringsArray, ...args: unknown[]) => {
        const statement = parts.reduce((sql, part, i) => sql + (i ? '$' + i : '') + part, '');
        return (await query.query(statement, args)).rows;
    };
}

async function initializeGuestSchema(database: PGlite) {
    await database.exec(`
        CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
        CREATE SCHEMA auth;
        CREATE TABLE auth.users (
            id uuid PRIMARY KEY, raw_user_meta_data jsonb DEFAULT '{}',
            email_confirmed_at timestamptz, is_anonymous boolean NOT NULL DEFAULT false
        );
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    `);
    const root = new URL('../../drizzle/', import.meta.url);
    for (const folder of (await readdir(root)).filter(folder=>folder<'20261202125609_relational_learning_transition').sort()) {
        await database.exec(await readFile(new URL(folder + '/migration.sql', root), 'utf8'));
    }
}

export async function createGuestTemplate() {
    const database = new PGlite();
    try {
        await initializeGuestSchema(database);
        return await database.dumpDataDir('gzip');
    } finally {
        await database.close();
    }
}

export async function createGuestDatabase(catalog: Sql) {
    const final=await catalog.begin('isolation level repeatable read read only',async tx=>{
        const [row]=await tx`SELECT to_regclass('public.exercise_questions') is not null as present`;return Boolean(row?.present);
    });
    if(final)return createFinalGuestDatabase(catalog);
    const templatePath = process.env.ASIGNX_GUEST_TEMPLATE;
    const template = templatePath ? new Blob([await readFile(templatePath)]) : undefined;
    const database = new PGlite(template ? { loadDataDir: template } : {});
    try {
        if (!template) await initializeGuestSchema(database);
        else {
            // Upgrade this additive feature in bundled pre-leaderboard templates.
            // No persistent learner data is copied into the isolated guest store.
            const { rows: [schema] } = await database.query<{ present: boolean }>(`select exists(
                select 1 from information_schema.columns where table_schema='public'
                and table_name='profiles' and column_name='leaderboard_visible') as present`);
            if (!schema?.present) await database.exec(await readFile(new URL('../../drizzle/20261201091244_weekly_leaderboard/migration.sql', import.meta.url), 'utf8'));
            const { rows: [legacy] } = await database.query<{ present: boolean }>(`select to_regclass('public.leaderboard_xp_awards') is not null as present`);
            if (legacy?.present) await database.exec(await readFile(new URL('../../drizzle/20261201102126_leaderboard_single_ledger/migration.sql', import.meta.url), 'utf8'));
            const { rows: [curriculum] } = await database.query<{ present: boolean }>(`select
                to_regclass('public.units') is not null or to_regclass('public.curriculum_units') is not null as present`);
            if (!curriculum?.present) await database.exec(await readFile(new URL('../../drizzle/20261201151330_bent_praxagora/migration.sql', import.meta.url), 'utf8'));
            const { rows: [rewards] } = await database.query<{ present: boolean }>(`select exists(select 1 from information_schema.columns
                where table_schema='public' and table_name='xp_awards' and column_name='curriculum_run_id') as present`);
            if (!rewards?.present) await database.exec(await readFile(new URL('../../drizzle/20261201152526_red_living_tribunal/migration.sql', import.meta.url), 'utf8'));
            const { rows: [unlocks] } = await database.query<{ present: boolean }>(`select to_regclass('public.curriculum_unlocks') is not null as present`);
            if (!unlocks?.present) await database.exec(await readFile(new URL('../../drizzle/20261201153513_magenta_photon/migration.sql', import.meta.url), 'utf8'));
            const {rows:[mapping]}=await database.query<{present:boolean}>(`select to_regclass('public.curriculum_lessons') is not null as present`);
            if(!mapping?.present)await database.exec(await readFile(new URL('../../drizzle/20261202081509_familiar_william_stryker/migration.sql',import.meta.url),'utf8'));
            const {rows:[images]}=await database.query<{present:boolean}>(`select to_regclass('public.curriculum_images') is not null as present`);
            if(!images?.present)await database.exec(await readFile(new URL('../../drizzle/20261202092135_reflective_vengeance/migration.sql',import.meta.url),'utf8'));
            const {rows:[units]}=await database.query<{present:boolean}>(`select to_regclass('public.units') is not null as present`);
            if(!units?.present)await database.exec(await readFile(new URL('../../drizzle/20261202115009_rename_curriculum_units/migration.sql',import.meta.url),'utf8'));
        }
        const snapshot = await catalog.begin('isolation level repeatable read read only', async tx => {
            // Old source deployments may not have applied the shadow migration yet.
            const [curriculum] = await tx`SELECT to_regclass('public.units') is not null as present,
                to_regclass('public.curriculum_lessons') is not null as mapping,
                to_regclass('public.curriculum_images') is not null as images`;
            return ({
            // Older guest templates still contain the legacy NOT NULL columns.
            // Derive their snapshot values from JSONB so the production columns
            // can be retired without breaking isolated guest-store creation.
            courses: await tx`SELECT id,title,description,cover_config,is_published,created_at,
                cover_config->>'text' AS cover_text, cover_config->>'font' AS cover_font,
                cover_config->>'weight' AS cover_weight, cover_config->>'style' AS cover_style,
                cover_config->>'tone' AS cover_tone, (cover_config->>'size')::int AS cover_size,
                (cover_config->>'angle')::int AS cover_angle, (cover_config->>'density')::int AS cover_density
                FROM courses WHERE is_published`,
            signs: await tx`SELECT * FROM signs WHERE is_published`,
            lessons: await tx`SELECT l.* FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.is_published AND c.is_published`,
            lesson_signs: await tx`SELECT ls.* FROM lesson_signs ls JOIN lessons l ON l.id=ls.lesson_id
                JOIN courses c ON c.id=l.course_id JOIN signs s ON s.id=ls.sign_id WHERE l.is_published AND c.is_published AND s.is_published`,
            exercises: await tx`SELECT x.* FROM exercises x JOIN lessons l ON l.id=x.lesson_id
                JOIN courses c ON c.id=l.course_id WHERE l.is_published AND c.is_published`,
            exercise_options: await tx`SELECT o.* FROM exercise_options o JOIN exercises x ON x.id=o.exercise_id
                JOIN lessons l ON l.id=x.lesson_id JOIN courses c ON c.id=l.course_id WHERE l.is_published AND c.is_published`,
            achievements: await tx`SELECT * FROM achievements WHERE status='published'`,
            ...(curriculum?.present ? {
                curriculum_images: curriculum?.images ? await tx`SELECT i.* FROM curriculum_images i JOIN signs s ON s.id=i.sign_id WHERE i.published AND s.is_published` : [],
                units: await tx`SELECT u.* FROM units u JOIN courses c ON c.id=u.course_id WHERE u.published AND c.is_published`,
                curriculum_lessons: curriculum?.mapping ? await tx`SELECT m.* FROM curriculum_lessons m JOIN units u ON u.id=m.unit_id
                    JOIN lessons l ON l.id=m.lesson_id JOIN courses c ON c.id=l.course_id
                    WHERE u.published AND l.is_published AND c.is_published AND u.course_id=c.id` : [],
                curriculum_sessions: await tx`SELECT s.* FROM curriculum_sessions s JOIN units u ON u.id=s.unit_id
                    JOIN lessons l ON l.id=s.lesson_id JOIN courses c ON c.id=l.course_id
                    WHERE s.published AND u.published AND l.is_published AND c.is_published AND u.course_id=c.id`,
                curriculum_revisions: await tx`SELECT v.* FROM curriculum_revisions v JOIN curriculum_sessions s ON s.id=v.session_id
                    JOIN units u ON u.id=s.unit_id JOIN lessons l ON l.id=s.lesson_id JOIN courses c ON c.id=l.course_id
                    WHERE s.published AND u.published AND l.is_published AND c.is_published AND u.course_id=c.id`,
            } : {}),
        }); });
        await database.transaction(async tx => {
            // The catalog already passed publication checks in the source transaction.
            // Load its graph as a snapshot, then restore all triggers before learner traffic.
            await tx.exec('SET LOCAL session_replication_role = replica');
            await tx.exec('DELETE FROM public.achievements');
            for (const [table, rows] of Object.entries(snapshot)) {
                // Older bundled guest templates still contain the cover mirrors.
                // Populate them from JSONB even after the live database retires them.
                const records = table === 'courses' ? rows.map(row => {
                    const cover = row.cover_config as Record<string, unknown>;
                    return { ...row, ...Object.fromEntries(Object.entries(cover).map(([key, value]) => ['cover_' + key, value])) };
                }) : rows;
                await tx.query(`INSERT INTO public.${table} SELECT * FROM jsonb_populate_recordset(NULL::public.${table}, $1::jsonb)`,
                    [JSON.stringify(records)]);
            }
        });
        const sql = Object.assign(tag(database), {
            json: (value: unknown) => JSON.stringify(value),
            begin: (callback: (tx: ReturnType<typeof tag>) => Promise<unknown>) =>
                database.transaction(tx => callback(tag(tx))),
        }) as unknown as Sql;
        return { database, sql };
    } catch (error) {
        await database.close();
        throw error;
    }
}
