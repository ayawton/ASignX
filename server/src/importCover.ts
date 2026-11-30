import { createHash } from 'node:crypto';

// Stable per import ID: preview, save and retries use the same graphic recipe.
export function importCover(seed:string){
 const bytes=createHash('sha256').update(seed).digest();let index=0;
 const pick=<T>(values:T[])=>values[bytes[index++]!%values.length]!;
 return {cover_text:'',cover_style:pick(['plain','pattern','corner','frame','split']),cover_tone:pick(['sky','yellow','pink','mint','lavender','peach','aqua','sand','ink']),cover_font:pick(['outfit','sans','serif','chalk','mono']),cover_weight:pick(['400','600','700']),cover_size:pick([80,100,120,140]),cover_angle:pick([-30,-18,-10,0,10,18,30]),cover_density:pick([1,2,3,4,5])};
}
