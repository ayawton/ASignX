import express, { Router } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { connection } from './db/index.js';
import { learnerConnection } from './db/learnerConnection.js';
const sql = learnerConnection(connection);
import { recognitionRequest, recognitionCapabilities } from './recognitionTransport.js';

import { heartState, recordRunAnswer } from './gamification.js';
export const lessonRecognition=Router();
type Session={run:string;result?:Record<string,any>;user:string;lesson:string;exercise:string;target:string;kind:string;spelling:string;confidence:number;released:boolean;emptyFrames:number;upstream:string;touched:number;created:number;busy:boolean;solved:boolean;attempts:number};
const sessions=new Map<string,Session>();
export async function closeLessonRecognitionForUser(user: string) {
 await Promise.all([...sessions].filter(([, session]) => session.user === user).map(async ([id, session]) => {
  sessions.delete(id);
  await recognitionRequest(`/sessions/${session.upstream}`, { method: 'DELETE' }).catch(() => {});
 }));
}
const validId=(v:unknown)=>typeof v==='string' && /^[0-9a-f-]{36}$/i.test(v);
function prune(){for(const [id,s] of sessions)if(Date.now()-s.touched>60000 || Date.now()-s.created>300000){sessions.delete(id);void recognitionRequest(`/sessions/${s.upstream}`,{method:'DELETE'}).catch(()=>{});}}
lessonRecognition.post('/lessons/:id/recognition',async(req,res)=>{
 prune();
 if(!validId(req.params.id) || !validId(req.body?.exercise_id) || !validId(req.body?.run_id)){res.status(400).json({error:'Choose a sign question.'});return;}
 const user=res.locals.user.id;
 if(sessions.size>=64 || [...sessions.values()].filter(s=>s.user===user).length>=2){res.status(429).json({error:'Stop the other lesson cameras before starting another.'});return;}
 const hearts=await sql.begin(tx=>heartState(tx,user));
 if(!hearts.hearts){res.status(423).json({error:'Restore a heart to resume graded practice.',hearts});return;}
 const [access]=await sql`select x.id,x.answer_type,coalesce(x.target_word,s.gloss) as gloss from lesson_runs r join enrollments e on e.id=r.enrollment_id join lessons l on l.id=r.lesson_id join courses c on c.id=l.course_id join lesson_run_questions q on q.run_id=r.id join exercises x on x.id=q.exercise_id left join signs s on s.id=x.sign_id where r.id=${req.body.run_id} and r.completed_at is null and q.attempt_id is null and q.sort_order=(select min(sort_order) from lesson_run_questions where run_id=r.id and attempt_id is null) and x.id=${req.body.exercise_id} and l.id=${req.params.id as string} and e.user_id=${user} and x.answer_type in ('recognition','fingerspelling') and l.is_published and c.is_published and (x.answer_type='fingerspelling' or (s.is_published and exists(select 1 from lesson_signs where lesson_id=l.id and sign_id=s.id)))`;
 if(!access){res.status(404).json({error:'Start an available lesson before using this sign question.'});return;}
 try{
  const capabilities=await recognitionCapabilities();
  if((access.answer_type==='fingerspelling'?[...access.gloss]:[access.gloss]).some(label=>!capabilities.labels.includes(label))){res.status(409).json({error:'This target is not supported by the current model. Ask an administrator to update the lesson.'});return;}
  const upstream=await recognitionRequest('/sessions',{method:'POST'});
  if(!/^[A-Za-z0-9_-]{43}$/.test(upstream?.session_id))throw new Error('Invalid session');
  const id=randomBytes(32).toString('base64url');
  sessions.set(id,{run:req.body.run_id,user,lesson:req.params.id as string,exercise:access.id,target:access.gloss,kind:access.answer_type,spelling:'',confidence:1,released:true,emptyFrames:0,upstream:upstream.session_id,touched:Date.now(),created:Date.now(),busy:false,solved:false,attempts:0});
  res.json({session_id:id});
 }catch{res.status(503).json({error:'Recognition is unavailable. Start the recognition service and retry.'});}
});
lessonRecognition.use('/lesson-recognition/:session',(req,res,next)=>{
 prune();const session=sessions.get(String(req.params.session));
 if(!session || session.user!==res.locals.user.id){res.status(404).json({error:'Camera session expired. Stop and restart the camera.'});return;}
 session.touched=Date.now();res.locals.lessonSession=session;next();
});
lessonRecognition.post('/lesson-recognition/:session/frames',express.raw({type:'image/jpeg',limit:'256kb'}),async(req,res)=>{
 const session=res.locals.lessonSession as Session;
 if(!req.is('image/jpeg') || !Buffer.isBuffer(req.body) || !req.body.length){res.status(415).json({error:'Send a JPEG camera frame.'});return;}
 if(session.busy){res.status(429).json({error:'Wait for the previous frame.'});return;}
 if(session.solved){res.json(session.result??{correct:true});return;}
 if(session.attempts>=50){res.status(409).json({error:'Stop and restart the camera to try again.'});return;}
 session.busy=true;
 try{
  const data=await recognitionRequest(`/sessions/${session.upstream}/frames`,{method:'POST',headers:{'Content-Type':'image/jpeg','X-Frame-Timestamp':req.get('X-Frame-Timestamp') ?? ''},body:new Uint8Array(req.body)});
  const emissions=Array.isArray(data?.emissions)?data.emissions:[];
  const valid=emissions.filter((e:{label?:unknown;confidence?:unknown})=>typeof e.label==='string' && typeof e.confidence==='number' && Number.isFinite(e.confidence) && e.confidence>=.8 && e.confidence<=1);
  if(session.kind==='fingerspelling'){
   if(Array.isArray(data?.hands)&&data.hands.length===0){session.emptyFrames++;if(session.emptyFrames>=2)session.released=true;}else session.emptyFrames=0;
   const expected=session.target[session.spelling.length];
   const letter=valid.find((e:{label:string})=>e.label===expected)??valid[0];
   const repeated=session.spelling.at(-1)===expected&&!session.released;
   if(letter&&letter.label===expected&&!repeated){session.spelling+=letter.label;session.confidence=Math.min(session.confidence,letter.confidence);session.released=false;}
   res.json({correct:false,spelling:session.spelling,complete:session.spelling===session.target,label:letter?.label??null,release_required:session.target[session.spelling.length]===session.spelling.at(-1)&&!session.released});return;
  }
  const emission=valid.find((e:{label:string})=>e.label===session.target) ?? valid[0];
  if(!emission){res.json({correct:false,waiting:true});return;}
  const saved=await sql.begin(async tx=>{
   await heartState(tx,session.user);
   const [access]=await tx`select e.id as enrollment_id,s.gloss from exercises x join lessons l on l.id=x.lesson_id join courses c on c.id=l.course_id join enrollments e on e.course_id=c.id join signs s on s.id=x.sign_id join lesson_signs ls on ls.lesson_id=l.id and ls.sign_id=s.id where x.id=${session.exercise} and l.id=${session.lesson} and e.user_id=${session.user} and x.answer_type='recognition' and l.is_published and c.is_published and s.is_published for share of l,c,e,x,s`;
   if(!access || access.gloss!==session.target)return {status:409,body:{error:'Sign question unavailable.'}};
   return recordRunAnswer(tx,session.user,session.run,session.exercise,null,randomUUID(),{label:emission.label,confidence:emission.confidence.toFixed(5)});
  });
  if(saved.status!==200){res.status(saved.status).json(saved.body);return;}
  session.attempts++;session.solved=Boolean('correct' in saved.body && saved.body.correct);
  session.result={...saved.body,label:emission.label,confidence:emission.confidence};
  res.json(session.result);

 }catch{res.status(503).json({error:'Recognition could not be saved. Stop and restart the camera to retry.'});}
 finally{session.busy=false;}
});
lessonRecognition.post('/lesson-recognition/:session/submit',async(req,res)=>{
 const session=res.locals.lessonSession as Session;
 if(session.kind!=='fingerspelling'){res.status(400).json({error:'Use the sign answer control.'});return;}
 if(session.solved){res.json(session.result);return;}
 if(session.busy){res.status(409).json({error:'Wait for the current recognition frame.'});return;}
 if(session.spelling!==session.target){res.status(400).json({error:'Finish signing the word before submitting.'});return;}
 session.busy=true;
 try{
  const saved=await sql.begin(async tx=>{
   const [q]=await tx`select x.target_word from exercises x join lessons l on l.id=x.lesson_id join courses c on c.id=l.course_id where x.id=${session.exercise} and x.answer_type='fingerspelling' and l.id=${session.lesson} and l.is_published and c.is_published for share of x,l,c`;
   if(q?.target_word!==session.target)return {status:409,body:{error:'Word question unavailable.'}};
   return recordRunAnswer(tx,session.user,session.run,session.exercise,null,randomUUID(),{label:session.spelling,confidence:session.confidence.toFixed(5)});
  });
  if(saved.status!==200){res.status(saved.status).json(saved.body);return;}
  session.solved=true;session.result=saved.body;res.json(saved.body);
 }finally{session.busy=false;}
});
lessonRecognition.delete('/lesson-recognition/:session',async(req,res)=>{
 const session=res.locals.lessonSession as Session;sessions.delete(String(req.params.session));
 await recognitionRequest(`/sessions/${session.upstream}`,{method:'DELETE'}).catch(()=>{});res.status(204).end();
});
