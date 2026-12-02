import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transitionSignBuckets} from '../scripts/sign-bucket-transition.mjs';
function fixture(){const buckets=new Map([['sign-videos',new Map()],['sign-images',new Map()],['learning-media',new Map([['signs/a.mp4',Buffer.from('recording')]])],['learning-images',new Map()]]),removed=[];
 return {buckets,removed,api:{buckets:async()=>[...buckets.keys()].map(id=>({id})),files:async b=>[...buckets.get(b).keys()],copy:async(a,b,p)=>buckets.get(b).set(p,buckets.get(a).get(p)),download:async(b,p)=>buckets.get(b).get(p),remove:async(b,p)=>{removed.push(p);buckets.get(b).delete(p)},deleteBucket:async b=>{assert.equal(buckets.get(b).size,0);buckets.delete(b)}}};}
test('bucket transition audits without writes then copies/verifies recordings before removing old buckets',async()=>{
 const f=fixture();assert.equal((await transitionSignBuckets(f.api)).readOnly,true);assert.equal(f.buckets.get('sign-videos').size,0);
 await transitionSignBuckets(f.api,{apply:true});assert.equal(f.removed.length,0);assert.equal(f.buckets.get('sign-videos').size,1);
 await transitionSignBuckets(f.api,{apply:true,cleanup:true});assert.deepEqual([...f.buckets.keys()],['sign-videos','sign-images']);
 assert.equal((await transitionSignBuckets(f.api,{apply:true,cleanup:true})).verifiedVideos,0,'safe to rerun');
});
test('mismatched destinations and nonempty retired image buckets cannot trigger source deletion',async()=>{
 const f=fixture();f.buckets.get('sign-videos').set('signs/a.mp4',Buffer.from('different'));
 await assert.rejects(transitionSignBuckets(f.api,{apply:true,cleanup:true}),/differs/);assert.equal(f.removed.length,0);
 f.buckets.get('learning-images').set('keep.png',Buffer.from('keep'));
 await assert.rejects(transitionSignBuckets(f.api,{apply:true,cleanup:true}),/not empty/);assert.equal(f.removed.length,0);
});
