import express,{ Router } from 'express';
import { randomBytes } from 'node:crypto';
import type { Sql } from 'postgres';
import { CurriculumEvidence,appendObservedLetter } from './curriculumEvidence.js';
import { recognitionRequest,recognitionCapabilities } from './recognitionTransport.js';
import type { CurriculumQuestion } from './curriculumGrading.js';

export const curriculumEvidence=new CurriculumEvidence();
export async function verifyCurriculumTargets(questions:CurriculumQuestion[]) {
 const cameras=questions.filter(q=>q.type==='camera'||q.type==='fingerspelling');
 if(!cameras.length)return;
 const capabilities=await recognitionCapabilities();
 const missing=new Set<string>();
 for(const q of cameras)if(q.type==='camera'||q.type==='fingerspelling') {
  if(q.type==='fingerspelling'&&!/^[A-IK-Y]{1,20}$/.test(q.target))throw new Error('unsupported_revision');
  for(const label of q.type==='camera'?[q.target]:[...q.target])if(!capabilities.labels.includes(label))missing.add(label);
 }
 if(missing.size)throw new Error(`unsupported_camera_targets:${[...missing].join(', ')}`);
}

export function createLearningRecognition(sql:Sql,enabled:boolean) {
 const router=Router();
 type Session={userId:string;runId:string;questionId:string;version:number;upstream:string;kind:string;
  touched:number;busy:boolean;editVersion:number;needsRelease:boolean;frozen:boolean;word:string;released:boolean;empty:number;label:string|null;confidence:number;observed:number};
 const sessions=new Map<string,Session>();
 function prune(){for(const [id,s]of sessions)if(Date.now()-s.touched>60000){sessions.delete(id);void recognitionRequest(`/sessions/${s.upstream}`,{method:'DELETE'}).catch(()=>{});}}
 router.use('/curriculum-camera',(_req,res,next)=>{if(!enabled){res.status(404).json({error:'Camera submissions are not available yet.'});return;}prune();next();});
 router.post('/curriculum-camera',async(req,res)=>{
  if(typeof req.body?.run_id!=='string'||!/^[0-9a-f-]{36}$/i.test(req.body.run_id)){res.status(400).json({error:'Choose an attempt.'});return;}
  if(sessions.size>=64||[...sessions.values()].filter(s=>s.userId===res.locals.user.id).length>=2){res.status(429).json({error:'Close the other camera first.'});return;}
  const [run]=await sql`select r.state,v.questions from exercise_attempts r join enrollments e on e.id=r.enrollment_id
    join exercises s on s.id=r.exercise_id join lessons l on l.id=s.lesson_id
    join units u on u.id=l.unit_id join courses c on c.id=u.course_id join exercise_revisions v on v.id=r.revision_id
    where r.id=${req.body.run_id} and e.user_id=${res.locals.user.id} and r.completed_at is null
    and e.course_id=c.id and u.course_id=c.id and s.is_published and u.is_published and l.is_published and c.is_published`;
  const question=(run?.questions as CurriculumQuestion[]|undefined)?.find(q=>q.id===run?.state.queue[0]);
  if(!run||run.state.feedback||!question||!['camera','fingerspelling'].includes(question.type)){res.status(409).json({error:'Choose the current camera question.'});return;}
  try {
   await verifyCurriculumTargets([question]);
   const upstream=await recognitionRequest('/sessions',{method:'POST'});
   if(!/^[A-Za-z0-9_-]{43}$/.test(upstream?.session_id))throw new Error('invalid_session');
   const id=randomBytes(32).toString('base64url');
   sessions.set(id,{userId:res.locals.user.id,runId:req.body.run_id,questionId:question.id,version:run.state.version,
    upstream:upstream.session_id,kind:question.type,touched:Date.now(),busy:false,editVersion:0,needsRelease:false,frozen:false,word:'',released:true,empty:0,label:null,confidence:0,observed:0});
   res.json({session_id:id});
  } catch {res.status(503).json({error:'Recognition is unavailable or this target is unsupported.'});}
 });
 router.use('/curriculum-camera/:id',(req,res,next)=>{
  const s=sessions.get(String(req.params.id));
  if(!s||s.userId!==res.locals.user.id){res.status(404).json({error:'Camera session expired.'});return;}
  s.touched=Date.now();res.locals.capture=s;next();
 });
 router.post('/curriculum-camera/:id/frames',express.raw({type:'image/jpeg',limit:'256kb'}),async(req,res)=>{
  const s=res.locals.capture as Session;
  if(!Buffer.isBuffer(req.body)||!req.body.length){res.status(415).json({error:'Send a JPEG frame.'});return;}
  if(s.busy){res.status(429).json({error:'Wait for the previous frame.'});return;}
  s.busy=true;const editVersion=s.editVersion;
  try {
   const data=await recognitionRequest(`/sessions/${s.upstream}/frames`,{method:'POST',headers:{'Content-Type':'image/jpeg','X-Frame-Timestamp':req.get('X-Frame-Timestamp')??''},body:new Uint8Array(req.body)});
   const emission=Array.isArray(data?.emissions)?data.emissions.find((e:any)=>typeof e.label==='string'&&Number.isFinite(e.confidence)&&e.confidence>=0.8&&e.confidence<=1):null;
   if(editVersion!==s.editVersion||s.frozen){res.json({edit_version:s.editVersion,label:s.label,waiting:!s.label,release_required:s.needsRelease});return;}
   if(s.kind==='fingerspelling') {
    s.empty=Array.isArray(data?.hands)&&data.hands.length===0?s.empty+1:0;
    if(s.needsRelease){if(s.empty>=2){s.needsRelease=false;s.released=true;}res.json({edit_version:s.editVersion,label:s.label,waiting:!s.label,release_required:s.needsRelease});return;}
    const observed=appendObservedLetter({word:s.word,released:s.released},emission?.label??null,s.empty>=2);
    s.word=observed.word;s.released=observed.released;s.label=s.word||null;
    if(emission){s.confidence=emission.confidence;s.observed=Date.now();}
   }else if(s.needsRelease){s.empty=Array.isArray(data?.hands)&&data.hands.length===0?s.empty+1:0;if(s.empty>=2)s.needsRelease=false;}else if(emission&&!s.label){s.label=emission.label;s.confidence=emission.confidence;s.observed=Date.now();}
   // Recognition emits stable signs intermittently. Empty frames must not erase
   // a captured candidate before the learner can use the capture control.
   res.json({edit_version:s.editVersion,label:s.label,waiting:!s.label,release_required:s.needsRelease||(s.kind==='fingerspelling'&&!s.released)});
  } catch (error) {
   if([404,410].includes(Number((error as {status?:number}).status))){
    try{
     const replacement=await recognitionRequest('/sessions',{method:'POST'});
     if(!/^[A-Za-z0-9_-]{43}$/.test(replacement?.session_id))throw Error('invalid_session');
     s.upstream=replacement.session_id;
     // Keep verified observations, but a fresh upstream can re-emit a held
     // letter. Require a release before accepting another fingerspelling letter.
     s.released=false;s.empty=0;
    }catch{ /* The bounded client retry can try restoring this session again. */ }
   }
   res.status(503).json({error:'Recognition is reconnecting. Please keep your camera open.'});
  }
  finally{s.busy=false;}
 });
 router.post('/curriculum-camera/:id/edit',(req,res)=>{
  const s=res.locals.capture as Session;
  const operation=req.body?.operation;
  if(!['clear','backspace'].includes(operation)||operation==='backspace'&&s.kind!=='fingerspelling'){
   res.status(400).json({error:'Choose Clear or Backspace for this exercise.'});return;
  }
  // Ignore frames already in flight and require release before accepting more.
  s.editVersion++;s.frozen=false;s.needsRelease=true;s.empty=0;s.released=false;
  s.word=operation==='backspace'?s.word.slice(0,-1):'';
  s.label=s.word||null;
  if(!s.label){s.confidence=0;s.observed=0;}
  res.json({edit_version:s.editVersion,label:s.label,release_required:true});
 });
 router.post('/curriculum-camera/:id/capture',(_req,res)=>{
  const s=res.locals.capture as Session;
  if(!s.label||s.confidence<0.8||Date.now()-s.observed>60000){res.status(409).json({error:'Capture a stable sign first.'});return;}
  const evidenceId=curriculumEvidence.capture(s,s.label,s.confidence);
  s.frozen=true;
  res.json({evidence_id:evidenceId,label:s.label});
 });
 router.delete('/curriculum-camera/:id',async(req,res)=>{
  const s=res.locals.capture as Session;sessions.delete(String(req.params.id));
  await recognitionRequest(`/sessions/${s.upstream}`,{method:'DELETE'}).catch(()=>{});res.status(204).end();
 });
 return router;
}
