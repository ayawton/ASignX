import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const execute=promisify(execFile);
export type MediaPreview={data:string;width:number;height:number};
/** Original bytes are read only. FFmpeg only sees a local temporary input. */
export async function generateMediaPreview(bytes:Buffer,video:boolean):Promise<MediaPreview>{
 const {default:sharp}=await import('sharp');
 if(!bytes.length||bytes.length>(video?20:5)*1024*1024)throw Error('preview_input_size');
 let image=bytes,folder:string|undefined;
 try{
  if(video){
   const executable=process.env.FFMPEG_PATH||(await import('ffmpeg-static')).default;if(typeof executable!=='string'||!executable)throw Error('ffmpeg_unavailable');
   folder=await mkdtemp(path.join(tmpdir(),'asignx-preview-'));const input=path.join(folder,'input.mp4');await writeFile(input,bytes);
   const result=await execute(executable,['-hide_banner','-loglevel','error','-nostdin','-protocol_whitelist','file,pipe','-threads','1','-filter_threads','1','-f','mov','-i',input,'-map','0:v:0','-vf','thumbnail=12','-frames:v','1','-f','image2pipe','-vcodec','png','pipe:1'],{encoding:'buffer',timeout:20000,maxBuffer:32*1024*1024,windowsHide:true});
   image=Buffer.from(result.stdout);
  }
  const metadata=await sharp(image,{limitInputPixels:40_000_000,failOn:'error'}).metadata();
  if(!['png','jpeg','webp'].includes(metadata.format??''))throw Error('preview_image_type');
  if(!metadata.width||!metadata.height||metadata.width>10000||metadata.height>10000)throw Error('preview_dimensions');
  const swapped=[5,6,7,8].includes(metadata.orientation??1),width=swapped?metadata.height:metadata.width,height=swapped?metadata.width:metadata.height;
  const tiny=await sharp(image,{limitInputPixels:40_000_000,failOn:'error'}).rotate().resize({width:32,height:32,fit:'inside',withoutEnlargement:true}).jpeg({quality:35,mozjpeg:true}).toBuffer();
  const data='data:image/jpeg;base64,'+tiny.toString('base64');if(data.length>4096)throw Error('preview_output_size');
  return {data,width,height};
 }finally{
  if(folder&&path.dirname(path.resolve(folder))===path.resolve(tmpdir())&&path.basename(folder).startsWith('asignx-preview-'))await rm(folder,{recursive:true,force:true,maxRetries:3});
 }
}
