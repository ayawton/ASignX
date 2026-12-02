import {drawTinyPreview} from './mediaPreview'
export const MAX_SIGN_IMAGES=20
export async function prepareSignImage(file,signId){
 const extension={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file.type]
 if(!extension||!file.size||file.size>5*1024*1024)throw Error('Choose PNG, JPEG or WebP images up to 5 MB each.')
 const h=new Uint8Array(await file.slice(0,16).arrayBuffer()),ascii=(a,b)=>String.fromCharCode(...h.slice(a,b))
 if(!(extension==='png'&&h[0]===137&&ascii(1,4)==='PNG'||extension==='jpg'&&h[0]===255&&h[1]===216&&h[2]===255||extension==='webp'&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'))throw Error('This image does not match its file type.')
 const bitmap=await createImageBitmap(file);const valid=bitmap.width>0&&bitmap.height>0&&bitmap.width<=10000&&bitmap.height<=10000&&bitmap.width*bitmap.height<=40000000;const preview=valid?drawTinyPreview(bitmap,bitmap.width,bitmap.height):null;bitmap.close()
 if(!valid)throw Error('Use an image no larger than 10,000 pixels per side and 40 megapixels.')
 const id=crypto.randomUUID();return {id,image_path:`signs/${signId}/${id}.${extension}`,label:'',alt_text:'',file,preview,preview_url:URL.createObjectURL(file)}
}
export const imageManifest=rows=>rows.map(({id,image_path,label,alt_text})=>({id,image_path,label:label?.trim()||null,alt_text:alt_text.trim()}))
