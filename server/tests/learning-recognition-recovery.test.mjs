import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLearningRecognition} from '../dist/learningRecognition.js';
test('fingerspelling survives a temporary outage and expired upstream without duplicating a held letter',async()=>{
 const saved={fetch:globalThis.fetch,url:process.env.RECOGNITION_URL,key:process.env.RECOGNITION_INTERNAL_TOKEN};
 process.env.RECOGNITION_URL='https://recognition.test';process.env.RECOGNITION_INTERNAL_TOKEN='test-only';
 let opens=0,mode='A';
 const upstream=[];
 globalThis.fetch=async(url,options)=>{
  upstream.push({url:String(url),method:options.method});
  if(String(url).endsWith('/capabilities'))return Response.json({labels:['A','B'],model:'fixture',threshold:.8});
  if(String(url).endsWith('/sessions'))return Response.json({session_id:(++opens===1?'a':'b').repeat(43)});
  if(mode==='outage')return Response.json({detail:'temporary'},{status:503});
  if(mode==='expired')return Response.json({detail:'missing'},{status:404});
  return Response.json({hands:mode==='empty'?[]:[{}],emissions:mode==='empty'?[]:[{label:mode,confidence:.95}]});
 };
 try{
  const sql=async()=>[{state:{queue:['question'],version:0},questions:[{id:'question',type:'fingerspelling',target:'AB'}]}];
  const router=createLearningRecognition(sql,true);
  const handler=path=>router.stack.find(layer=>layer.route?.path===path).route.stack.at(-1).handle;
  const guard=router.stack.find(layer=>!layer.route&&layer.handle.toString().includes('sessions.get')).handle;
  const response=()=>({locals:{user:{id:'learner'}},statusCode:200,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}});
  let res=response();await handler('/curriculum-camera')({body:{run_id:'00000000-0000-4000-8000-000000000001'}},res);
  assert.equal(res.statusCode,200);const localId=res.body.session_id;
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
 }finally{globalThis.fetch=saved.fetch;for(const [name,value]of [['RECOGNITION_URL',saved.url],['RECOGNITION_INTERNAL_TOKEN',saved.key]]){if(value===undefined)delete process.env[name];else process.env[name]=value;}}
});
