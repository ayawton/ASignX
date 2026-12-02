import type {Sql} from 'postgres';
import type {Router,RequestHandler} from 'express';
/** Automatic cutover by schema presence; never routes a final schema to legacy
 * learning writers. Guest connections are checked inside their isolated store. */
export function learningSwitch(sql:Sql,router:Router):RequestHandler{
 return async(req,res,next)=>{
  try{const [schema]=await sql`select to_regclass('public.exercise_questions') is not null as present`;
   if(schema?.present){router(req,res,next);return;}next();
  }catch(error){next(error);}
 };
}
