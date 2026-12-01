import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createGuestTemplate, createGuestDatabase } from '../dist/db/guestDatabase.js';
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('guest catalog loads from JSONB-only production courses into an older guest template', async () => {
    // Disposable schema only: no .env, network, production rows or credentials.
    const source = new PGlite({ loadDataDir: await createGuestTemplate() });
    const legacy = new PGlite({ loadDataDir: await createGuestTemplate() });
    const directory = await mkdtemp(join(tmpdir(),'asignx-guest-cover-'));
    const templatePath = join(directory,'legacy.tar.gz');
    const previousTemplate = process.env.ASIGNX_GUEST_TEMPLATE;
    let guest;
    const tag = database => async (parts, ...values) => {
        const statement = parts.reduce((text, part, index) => text + (index ? `$${index}` : '') + part, '');
        return (await database.query(statement, values)).rows;
    };
    const catalog = Object.assign(tag(source), {
        begin: async (_options, callback) => source.transaction(tx => callback(tag(tx))),
    });
    const cover = {text:'JSONB only',font:'serif',weight:'700',size:120,angle:12,density:3,style:'pattern',tone:'mint'};
    try {
        await legacy.exec(`ALTER TABLE courses
            ADD cover_text text NOT NULL DEFAULT '', ADD cover_font text NOT NULL DEFAULT 'outfit',
            ADD cover_weight text NOT NULL DEFAULT '600', ADD cover_size integer NOT NULL DEFAULT 100,
            ADD cover_angle integer NOT NULL DEFAULT -18, ADD cover_density integer NOT NULL DEFAULT 5,
            ADD cover_style text NOT NULL DEFAULT 'plain', ADD cover_tone text NOT NULL DEFAULT 'sky';`);
        await writeFile(templatePath,new Uint8Array(await (await legacy.dumpDataDir('gzip')).arrayBuffer()));
        process.env.ASIGNX_GUEST_TEMPLATE=templatePath;
        await source.query(`INSERT INTO courses(title,cover_config,is_published) VALUES ('Published JSONB course',$1::jsonb,true)`, [JSON.stringify(cover)]);
        guest = await createGuestDatabase(catalog);
        const {rows:[copied]} = await guest.database.query('SELECT cover_config,cover_text,cover_size FROM courses');
        assert.deepEqual(copied.cover_config,cover);
        assert.equal(copied.cover_text,cover.text);
        assert.equal(copied.cover_size,cover.size);
        assert.equal((await source.query('SELECT count(*)::int AS n FROM profiles')).rows[0].n,0,'Guest setup must not write source learner records');
    } finally {
        await guest?.database.close();
        await source.close();
        await legacy.close();
        if(previousTemplate===undefined)delete process.env.ASIGNX_GUEST_TEMPLATE;
        else process.env.ASIGNX_GUEST_TEMPLATE=previousTemplate;
        await unlink(templatePath).catch(()=>{});
        await rmdir(directory);
    }
});
