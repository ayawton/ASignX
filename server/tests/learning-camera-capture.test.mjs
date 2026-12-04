import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createLearningRecognition,curriculumEvidence} from '../dist/learningRecognition.js';
import {courseCoverage} from '../dist/learningViews.js';

test('stable camera emissions survive empty frames and remain private scoped evidence',async()=>{
 const previous={url:process.env.RECOGNITION_URL,key:process.env.RECOGNITION_INTERNAL_TOKEN};
 let frames=0;
 const upstream=express();upstream.use(express.raw({type:'image/jpeg'}));
 upstream.get('/capabilities',(_q,r)=>r.json({labels:['A','B'],model:'fixture',threshold:.8}));
 upstream.post('/sessions',(_q,r)=>r.json({session_id:'a'.repeat(43)}));
 upstream.post('/sessions/:id/frames',(_q,r)=>r.json({emissions:frames++===0?[{label:'A',confidence:.95}]:[],hands:[]}));
 upstream.delete('/sessions/:id',(_q,r)=>r.status(204).end());
 const listen=app=>new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
 const service=await listen(upstream);process.env.RECOGNITION_URL=`http://127.0.0.1:${service.address().port}`;process.env.RECOGNITION_INTERNAL_TOKEN='fixture-only';
 const sql=async()=>[{state:{queue:['question'],version:4},questions:[{id:'question',type:'camera',target:'B'}]}];
 const app=express();app.use(express.json());app.use((_q,r,n)=>{r.locals.user={id:'guest-fixture'};n()});app.use(createLearningRecognition(sql,true));
 const server=await listen(app),base=`http://127.0.0.1:${server.address().port}/curriculum-camera`;
 try{
  const response=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({run_id:'00000000-0000-4000-8000-000000000001'})});assert.equal(response.status,200);
  const session=await response.json();
  for(let i=0;i<6;i++){const r=await fetch(`${base}/${session.session_id}/frames`,{method:'POST',headers:{'Content-Type':'image/jpeg'},body:Buffer.from([1,2,3])});assert.equal(r.status,200);assert.equal((await r.json()).label,'A');}
  const capture=await fetch(`${base}/${session.session_id}/capture`,{method:'POST'});assert.equal(capture.status,200);const result=await capture.json();assert.equal(result.label,'A');
  const scope={userId:'guest-fixture',runId:'00000000-0000-4000-8000-000000000001',questionId:'question',version:4};
  assert.equal(curriculumEvidence.grade(result.evidence_id,scope,'B'),false,'a captured sign is not automatically a correct answer');
  assert.throws(()=>curriculumEvidence.grade(result.evidence_id,{...scope,userId:'other'},'A'),/invalid_evidence/);
  await fetch(`${base}/${session.session_id}`,{method:'DELETE'});
 }finally{curriculumEvidence.clearUser('guest-fixture');for(const [name,key]of [['RECOGNITION_URL','url'],['RECOGNITION_INTERNAL_TOKEN','key']]){if(previous[key]===undefined)delete process.env[name];else process.env[name]=previous[key]}await Promise.all([new Promise(r=>server.close(r)),new Promise(r=>service.close(r))])}
});

test('course path availability respects prior lessons and permanent exercise unlocks',()=>{
 const row=(lesson,exercise,completed=false,unlocked=false)=>({course_id:'course',unit_id:'unit',unit_title:'First signs',lesson_id:lesson,lesson_title:lesson,id:exercise,title:exercise,is_required:true,completed,unlocked});
 const path=courseCoverage([row('first','a'),row('second','b'),row('third','c',false,true)],'course');
 assert.deepEqual(path.units[0].lessons.map(l=>l.available),[true,false,true]);
 const next=courseCoverage([row('first','a',true),row('second','b'),row('third','c')],'course');
 assert.deepEqual(next.units[0].lessons.map(l=>l.available),[true,true,false]);
 assert.equal(next.completed_lessons,1);assert.equal(courseCoverage([],'course').total_lessons,0);
});
