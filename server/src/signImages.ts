import {Router} from 'express';
import {enqueueMediaPreview} from './previewJobs.js';
import type {Sql} from 'postgres';
import {validUuid} from './gamification.js';
export type SignImage={id:string;image_path:string;label:string|null;alt_text:string};
export function imageManifest(rows:any[]):SignImage[]{return rows.map(({id,image_path,label,alt_text})=>({id,image_path,label:label??null,alt_text}));}
export async function withSignImages(sql:Sql,signs:any[]){
 if(!signs.length)return signs;
 const [schema]=await sql`select to_regclass('public.sign_images') is not null as available`;
 if(!schema?.available)return signs.map(s=>({...s,images:[]}));
 const rows=await sql`select id,sign_id,image_path,label,alt_text,sort_order from sign_images where sign_id=any(${signs.map(s=>s.id)}::uuid[]) order by sort_order`;
 return signs.map(s=>({...s,images:rows.filter(i=>i.sign_id===s.id).map(i=>({...i,preview:s.media_previews?.[i.image_path]??null}))}));
}
export function validateImageManifest(value:unknown,sign:string):SignImage[]{
 if(!Array.isArray(value)||value.length>20)throw Error('Choose at most 20 images.');
 const ids=new Set(),paths=new Set();
 return value.map(i=>{
  if(!i||!validUuid(i.id)||typeof i.image_path!=='string'||!new RegExp(`^signs/${sign}/${i.id}[.](png|jpg|webp)$`).test(i.image_path)||ids.has(i.id)||paths.has(i.image_path)
   ||(i.label!=null&&(typeof i.label!=='string'||i.label.length>100))||typeof i.alt_text!=='string'||!i.alt_text.trim()||i.alt_text.length>500)throw Error('Each image needs a unique upload for this sign, an optional label up to 100 characters and a description up to 500 characters.');
  ids.add(i.id);paths.add(i.image_path);return {id:i.id,image_path:i.image_path,label:i.label?.trim()||null,alt_text:i.alt_text.trim()};
 });
}
/** Mount only after authenticate + requireAdmin. Full manifest writes serialize on the sign. */
export function createSignImageAdmin(sql:Sql){
 const router=Router();
 router.put('/signs/:id/images',async(req,res,next)=>{try{
  const sign=String(req.params.id);if(!validUuid(sign)){res.status(400).json({error:'Choose a valid sign.'});return;}
  let images:SignImage[],expected:SignImage[];try{images=validateImageManifest(req.body?.images,sign);expected=validateImageManifest(req.body?.expected_images,sign);}catch(e){res.status(400).json({error:(e as Error).message});return;}
  const result=await sql.begin(async tx=>{
   const [parent]=await tx`select id from signs where id=${sign} for update`;if(!parent)return {status:404,error:'Sign not found.'};
   const [schema]=await tx`select to_regclass('public.sign_images') is not null as available`;if(!schema?.available)return {status:503,error:'Apply the sign-library image migration before saving images.'};
   const current=await tx`select * from sign_images where sign_id=${sign} order by sort_order`;
   if(JSON.stringify(imageManifest(current))!==JSON.stringify(expected))return {status:409,error:'These images changed in another editor. Reload the sign before saving.'};
   const owned=await tx`select id,sign_id,image_path from sign_images where id=any(${images.map(i=>i.id)}::uuid[])`;
   if(owned.some(i=>i.sign_id!==sign||images.find(n=>n.id===i.id)?.image_path!==i.image_path))return {status:409,error:'Image identifiers cannot be moved or replaced. Upload replacements with a new identifier.'};
   for(const i of images){const [object]=await tx`select metadata from storage.objects where bucket_id='sign-images' and name=${i.image_path}`;
    const mime=i.image_path.endsWith('.png')?'image/png':i.image_path.endsWith('.jpg')?'image/jpeg':'image/webp';
    if(!object||object.metadata?.mimetype!==mime||Number(object.metadata?.size)<=0||!Number.isFinite(Number(object.metadata?.size))||Number(object.metadata?.size)>5242880)return {status:400,error:'Upload a PNG, JPEG or WebP up to 5 MB before saving images.'};
   }
   // Lift existing positions to avoid transient unique collisions while reordering.
   await tx`update sign_images set sort_order=sort_order+1000 where sign_id=${sign}`;
   await tx`delete from sign_images where sign_id=${sign} and not(id=any(${images.map(i=>i.id)}::uuid[]))`;
   for(const [index,i] of images.entries())await tx`insert into sign_images(id,sign_id,image_path,label,alt_text,sort_order)
    values(${i.id},${sign},${i.image_path},${i.label},${i.alt_text},${index+1})
    on conflict(id) do update set label=excluded.label,alt_text=excluded.alt_text,sort_order=excluded.sort_order
    where sign_images.sign_id=excluded.sign_id and sign_images.image_path=excluded.image_path`;
   return {status:200,images:(await tx`select * from sign_images where sign_id=${sign} order by sort_order`),removed_paths:current.filter(i=>!images.some(n=>n.image_path===i.image_path)).map(i=>i.image_path)};
  });if(result.status===200&&result.images)for(const image of result.images)enqueueMediaPreview(sql,sign,image.image_path);res.status(result.status).json(result);
 }catch(e){next(e);}});
 return router;
}
