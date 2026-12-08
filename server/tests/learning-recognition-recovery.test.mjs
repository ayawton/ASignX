import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLearningRecognition} from '../dist/learningRecognition.js';
test('fingerspelling survives a temporary outage and expired upstream without duplicating a held letter',async()=>{
 const saved={fetch:globalThis.fetch,url:process.env.RECOGNITION_URL,key:process.env.RECOGNITION_INTERNAL_TOKEN};
 process.env.RECOGNITION_URL='https://recognition.test';process.env.RECOGNITION_INTERNAL_TOKEN='test-only';
 let opens=0,mode='A',finishFrame,kind='fingerspelling';
 const upstream=[];
 globalThis.fetch=async(url,options)=>{
  upstream.push({url:String(url),method:options.method});
  if(String(url).endsWith('/capabilities'))return Response.json({labels:['A','B'],model:'fixture',threshold:.8});
  if(String(url).endsWith('/sessions'))return Response.json({session_id:(++opens===1?'a':'b').repeat(43)});
  if(mode==='delayed')return new Promise(resolve=>{finishFrame=()=>resolve(Response.json({hands:[{}],emissions:[{label:'B',confidence:.95}]}))});
  if(mode==='outage')return Response.json({detail:'temporary'},{status:503});
  if(mode==='expired')return Response.json({detail:'missing'},{status:404});
  return Response.json({hands:mode==='empty'?[]:[{}],emissions:mode==='empty'?[]:[{label:mode,confidence:.95}]});
 };
 try{
  const sql=async()=>[{state:{queue:['question'],version:0},questions:[{id:'question',type:kind,target:kind==='camera'?'A':'AB'}]}];
  const router=createLearningRecognition(sql,true);
  const handler=path=>router.stack.find(layer=>layer.route?.path===path).route.stack.at(-1).handle;
  const guard=router.stack.find(layer=>!layer.route&&layer.handle.toString().includes('sessions.get')).handle;
  const response=()=>({locals:{user:{id:'learner'}},statusCode:200,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}});
  let res=response();await handler('/curriculum-camera')({body:{run_id:'00000000-0000-4000-8000-000000000001'}},res);
  assert.equal(res.statusCode,200);let localId=res.body.session_id;
  const frame=async()=>{
   const res=response(),req={params:{id:localId},body:Buffer.from('jpeg'),get:()=>''};
   guard(req,res,()=>{});await handler('/curriculum-camera/:id/frames')(req,res);return res;
  };
  assert.equal((await frame()).body.label,'A');
  mode='outage';assert.equal((await frame()).statusCode,503);
  mode='A';assert.equal((await frame()).body.label,'A','temporary errors keep observed spelling');
  mode='expired';assert.equal((await frame()).statusCode,503);assert.equal(opens,2);
  mode='A';assert.equal((await frame()).body.label,'A','replacement model cannot duplicate the held letter');
  mode='empty';await frame();await frame();mode='B';assert.equal((await frame()).body.label,'AB');
  assert.ok(upstream.some(call=>call.url.includes('b'.repeat(43))&&call.url.endsWith('/frames')));
  res=response();guard({params:{id:localId}},res,()=>{});handler('/curriculum-camera/:id/capture')({},res);
  assert.equal(res.body.label,'AB');assert.ok(res.body.evidence_id,'recovered spelling still requires trusted capture evidence');
  function edit(operation){const res=response();guard({params:{id:localId}},res,()=>{});handler('/curriculum-camera/:id/edit')({body:{operation}},res);return res;}
  assert.equal(edit('backspace').body.label,'A');
  mode='B';assert.equal((await frame()).body.label,'A','held deleted letter must not reappear');
  mode='empty';await frame();await frame();mode='B';assert.equal((await frame()).body.label,'AB');
  mode='delayed';const pendingFrame=frame();await new Promise(resolve=>setImmediate(resolve));
  const cleared=edit('clear');assert.equal(cleared.body.label,null);finishFrame();
  assert.equal((await pendingFrame).body.label,null,'a frame from before Clear cannot restore letters');
  assert.equal(edit('replace').statusCode,400);
  res=response();guard({params:{id:localId}},res,()=>{});handler('/curriculum-camera/:id/capture')({},res);
  assert.equal(res.statusCode,409,'cleared observations cannot produce evidence');
  const other=response();other.locals.user.id='other';guard({params:{id:localId}},other,()=>assert.fail('must reject another learner'));
  assert.equal(other.statusCode,404);
  mode='B';assert.equal((await frame()).body.label,null);
  mode='empty';await frame();await frame();mode='A';assert.equal((await frame()).body.label,'A');
  kind='camera';res=response();await handler('/curriculum-camera')({body:{run_id:'00000000-0000-4000-8000-000000000002'}},res);
  localId=res.body.session_id;assert.equal((await frame()).body.label,'A');
  assert.equal(edit('backspace').statusCode,400,'single signs do not expose Backspace');
  assert.equal(edit('clear').body.label,null);mode='B';assert.equal((await frame()).body.label,null);
  mode='empty';await frame();await frame();mode='B';assert.equal((await frame()).body.label,'B','Reset permits a new observed sign without answer filtering');
  res=response();guard({params:{id:localId}},res,()=>{});handler('/curriculum-camera/:id/capture')({},res);assert.equal(res.body.label,'B');
  mode='A';assert.equal((await frame()).body.label,'B','Check freezes the evidence snapshot while submission completes');


 }finally{globalThis.fetch=saved.fetch;for(const [name,value]of [['RECOGNITION_URL',saved.url],['RECOGNITION_INTERNAL_TOKEN',saved.key]]){if(value===undefined)delete process.env[name];else process.env[name]=value;}}
});
