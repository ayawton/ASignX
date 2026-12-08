import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';

/** Empty relational schema only. Built without a catalog connection or secrets. */
export async function initializeFinalGuestSchema(database:PGlite){
 await database.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
  create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,is_anonymous boolean default false);
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
 const root=new URL('../../drizzle/',import.meta.url);
 for(const folder of(await readdir(root)).sort())await database.exec(await readFile(new URL(folder+'/migration.sql',root),'utf8'));
}

export async function createFinalGuestTemplate(){
 const database=new PGlite();
 try{await initializeFinalGuestSchema(database);return await database.dumpDataDir('gzip');}
 finally{await database.close();}
}
