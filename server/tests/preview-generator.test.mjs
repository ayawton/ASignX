import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import ffmpeg from 'ffmpeg-static';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {generateMediaPreview} from '../dist/previewGenerator.js';
import {createPreviewQueue} from '../dist/previewJobs.js';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('Sharp generates tiny previews, preserves orientation and never changes source bytes',async()=>{
 const bytes=await sharp({create:{width:160,height:90,channels:3,background:'#2962f5'}}).jpeg().toBuffer(),original=Buffer.from(bytes);
 const p=await generateMediaPreview(bytes,false),tiny=Buffer.from(p.data.split(',')[1],'base64'),metadata=await sharp(tiny).metadata();
 assert.equal(p.width,160);assert.equal(p.height,90);assert.equal(metadata.width,32);assert.equal(metadata.height,18);assert.ok(p.data.length<4096);assert.deepEqual(bytes,original);
 const rotated=await sharp(bytes).withMetadata({orientation:6}).toBuffer(),r=await generateMediaPreview(rotated,false);assert.equal(r.width,90);assert.equal(r.height,160);
 await assert.rejects(generateMediaPreview(Buffer.from('invalid'),false));await assert.rejects(generateMediaPreview(Buffer.alloc(5*1024*1024+1),false),/size/);
});
test('FFmpeg extracts an actual MP4 frame and Sharp produces a compatible preview',async()=>{
 const folder=await mkdtemp(path.join(tmpdir(),'asignx-generator-test-'));
 try{const file=path.join(folder,'clip.mp4');await promisify(execFile)(ffmpeg,['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=96x64:r=10','-t','0.5','-c:v','mpeg4','-threads','1',file],{windowsHide:true,timeout:20000});
 const bytes=await readFile(file),original=Buffer.from(bytes),p=await generateMediaPreview(bytes,true);assert.equal(p.width,96);assert.equal(p.height,64);assert.ok(p.data.startsWith('data:image/jpeg;base64,'));assert.ok(p.data.length<4096);assert.deepEqual(bytes,original);
 await assert.rejects(generateMediaPreview(Buffer.from('not an mp4'),true));
 }finally{assert.equal(path.dirname(path.resolve(folder)),path.resolve(tmpdir()));await rm(folder,{recursive:true,force:true,maxRetries:3})}
});
test('background preview queue limits concurrency, deduplicates paths, retries and releases completed jobs',async()=>{
 let active=0,maximum=0;const seen=[];
 const enqueue=createPreviewQueue(async job=>{active++;maximum=Math.max(maximum,active);seen.push(job.path);await wait(10);active--},2);
 enqueue({},'sign','a');enqueue({},'sign','a');for(const p of ['b','c','d'])enqueue({},'sign',p);await wait(100);
 assert.equal(maximum,2);assert.equal(seen.filter(p=>p==='a').length,1);enqueue({},'sign','a');await wait(30);assert.equal(seen.filter(p=>p==='a').length,2);
 let attempts=0;const retry=createPreviewQueue(async()=>{if(++attempts<2)throw Error('temporary')},1,1);retry({},'sign','retry');await wait(40);assert.equal(attempts,2);retry({},'sign','retry');await wait(20);assert.equal(attempts,3);
 const full=createPreviewQueue(async()=>{},0);for(let i=0;i<200;i++)assert.equal(full({},'sign',String(i)),true);assert.equal(full({},'sign','overflow'),false);
});
