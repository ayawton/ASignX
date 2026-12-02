import {createHash} from 'node:crypto';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
/** Storage API only: immutable paths are preserved, including saved revision references. */
export async function transitionSignBuckets(api,{apply=false,cleanup=false}={}){
 if(cleanup&&!apply)throw Error('Cleanup requires --apply.');
 const buckets=await api.buckets(),has=name=>buckets.some(b=>b.id===name);
 if(!has('sign-videos'))throw Error('Apply the sign_video_bucket migration first.');
 const old=has('learning-media')?await api.files('learning-media'):[],images=has('learning-images')?await api.files('learning-images'):[];
 if(cleanup&&images.length)throw Error('learning-images is not empty; preserve its contents before cleanup.');
 const target=new Set(await api.files('sign-videos'));
 if(!apply)return {readOnly:true,legacyVideos:old.length,newVideos:target.size,legacyImages:images.length};
 // Verify every source/destination pair before removing any source. Existing
 // destination collisions must match byte-for-byte; never overwrite a recording.
 for(const path of old){
  if(!target.has(path))await api.copy('learning-media','sign-videos',path);
  const [source,destination]=await Promise.all([api.download('learning-media',path),api.download('sign-videos',path)]);
  if(digest(source)!==digest(destination))throw Error('A destination differs from its source. No source videos have been removed.');
 }
 if(cleanup){
  const current=has('learning-media')?await api.files('learning-media'):[];
  if(JSON.stringify([...current].sort())!==JSON.stringify([...old].sort()))throw Error('The legacy bucket changed. Stop legacy uploads and rerun before cleanup.');
  for(const path of old)await api.remove('learning-media',path);
  if(has('learning-media')){if((await api.files('learning-media')).length)throw Error('Legacy videos remain; the bucket was retained.');await api.deleteBucket('learning-media');}
  if(has('learning-images')){if((await api.files('learning-images')).length)throw Error('Legacy images appeared; the bucket was retained.');await api.deleteBucket('learning-images');}
 }
 return {verifiedVideos:old.length,cleanup,activeBuckets:['sign-videos','sign-images']};
}
