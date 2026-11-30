import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

test('admin delete routes validate identifiers, use transactions and report missing records', async () => {
 const id='00000000-0000-4000-8000-000000000001';
 let queries=[],transactions=0,exists=true,fail=false;
 const sql=async(parts,...values)=>{
  const query=parts.join('?');queries.push({query,values});
  if(query.includes('delete from')) { if(fail)throw Error('Database unavailable');return exists?[{id}]:[]; }
  return [];
 };
 sql.begin=async fn=>{transactions++;return fn(sql);};
 globalThis.__deleteSql=sql;
 try {
  const result=await build({stdin:{contents:"export {admin} from './src/admin.ts'; export {achievementAdmin} from './src/achievementAdmin.ts'",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm',packages:'external',plugins:[{name:'delete-db',setup(b){
   b.onResolve({filter:/\.\/db\/index\.js$/},()=>({path:'db',namespace:'test'}));
   b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const connection=globalThis.__deleteSql'}));
  }}]});
  const source=result.outputFiles[0].text.replaceAll('from "express"',`from ${JSON.stringify(import.meta.resolve('express'))}`);
  const {admin,achievementAdmin}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  assert.ok(admin.stack.some(layer=>layer.handle?.name==='requireAdmin'),'Delete routes are mounted behind the shared role guard');
  for(const [router,path,table] of [[admin,'/courses/:id','courses'],[achievementAdmin,'/achievements/:id','achievements']]) {
   const handler=router.stack.find(l=>l.route?.path===path&&l.route.methods.delete).route.stack[0].handle;
   const call=async value=>{const res={code:200,status(n){this.code=n;return this;},json(body){this.body=body;}};await handler({params:{id:value}},res);return res;};
   queries=[];assert.equal((await call('all')).code,400);assert.equal(queries.length,0);
   exists=true;const before=transactions;assert.deepEqual((await call(id)).body,{id,deleted:true});assert.equal(transactions,before+1);
   assert.equal(queries.at(-1).query,`delete from ${table} where id=? returning id`);assert.deepEqual(queries.at(-1).values,[id]);
   exists=false;assert.equal((await call(id)).code,404);
   fail=true;await assert.rejects(call(id),/Database unavailable/);fail=false;
  }
 } finally { delete globalThis.__deleteSql; }
});
