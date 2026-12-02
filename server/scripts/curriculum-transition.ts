import {connection} from '../src/db/index.js';
const args=process.argv.slice(2);
try{
 if(args.length!==1||args[0]!=='--check')throw Error('The compatibility backfill is retired. Use --check only; existing learning records are archived by the relational transition.');
 const [schema]=await connection`select to_regclass('public.exercise_questions') is not null as final_schema`;
 if(!schema?.final_schema)throw Error('The relational learning migration has not been applied.');
 const [counts]=await connection`select (select count(*)::int from units) as units,(select count(*)::int from lessons) as lessons,(select count(*)::int from exercises) as exercises,(select count(*)::int from exercise_questions) as questions,(select count(*)::int from exercise_attempts) as attempts,(select coalesce(sum(amount),0)::bigint from xp_awards) as xp`;
 console.log(JSON.stringify({readOnly:true,...counts},null,2));
}catch(error){console.error(error instanceof Error?error.message:'Learning inventory failed');process.exitCode=1;}finally{await connection.end({timeout:2});}
