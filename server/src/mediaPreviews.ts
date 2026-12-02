import {Router} from 'express';
import type {Sql} from 'postgres';
export function validMediaPreview(p:any){return !!p&&typeof p.data==='string'&&p.data.length<=4096&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.data)&&Number.isInteger(p.width)&&Number.isInteger(p.height)&&p.width>0&&p.height>0&&p.width<=10000&&p.height<=10000;}
export function createMediaPreviewReader(sql:Sql){const router=Router();router.get('/media-preview',async(req,res,next)=>{try{
 const path=String(req.query.path??''),bucket=String(req.query.bucket??'');
 const owner=/^signs\/([0-9a-f-]{36})\//.exec(path)?.[1];
 if(!owner||path.length>300||!['sign-videos','sign-images'].includes(bucket)){res.status(400).json({error:'Invalid media reference.'});return;}
 const [row]=await sql`select to_jsonb(s)->'media_previews'->${path} as preview from signs s where id=${owner}
  and (exists(select 1 from profiles p where p.id=${res.locals.user.id} and p.role='admin')
  or public.asignx_sign_media_readable(${path},${bucket==='sign-videos'?'learning-media':bucket}))`;
 res.json({preview:validMediaPreview(row?.preview)?row!.preview:null});
 }catch(e){next(e);}});return router;}
export function createMediaPreviewAdmin(sql:Sql){const router=Router();router.put('/signs/:id/media-preview',async(req,res,next)=>{try{
 const id=String(req.params.id),{path,preview}=req.body??{};
 if(!/^[0-9a-f-]{36}$/.test(id)||typeof path!=='string'||!new RegExp(`^signs/${id}/[0-9a-f-]{36}[.](mp4|png|jpg|webp)$`).test(path)||!validMediaPreview(preview)){res.status(400).json({error:'Invalid media preview.'});return;}
 const bucket=path.endsWith('.mp4')?'sign-videos':'sign-images';
 const [object]=await sql`select name from storage.objects where bucket_id=${bucket} and name=${path}`;
 if(!object){res.status(400).json({error:'Upload the media before its preview.'});return;}
 const [saved]=await sql`update signs set media_previews=jsonb_set(media_previews,array[${path}]::text[],${JSON.stringify({data:preview.data,width:preview.width,height:preview.height})}::text::jsonb,true) where id=${id} returning id`;
 res.status(saved?200:404).json(saved??{error:'Sign not found.'});
 }catch(e){next(e);}});return router;}
