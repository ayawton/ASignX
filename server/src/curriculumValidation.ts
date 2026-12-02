import type { CurriculumQuestion } from './curriculumGrading.js';

export function validateCurriculumRevision(questions:CurriculumQuestion[]) {
 const fail=()=>{throw new Error('invalid_revision');};
 if(!Array.isArray(questions)||questions.length<1||questions.length>200)fail();
 const unique=(ids:string[])=>ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=100)&&new Set(ids).size===ids.length;
 if(!unique(questions.map(q=>q?.id)))fail();
 for(const q of questions){
  if(typeof q.prompt!=='string'||!q.prompt.trim()||q.prompt.length>6000||!Number.isSafeInteger(q.xpValue??0)||(q.xpValue??0)<0)fail();
  if(q.type==='multiple_choice'){
   if(!Array.isArray(q.options)||q.options.length<2||q.options.length>20||q.options.some(o=>!o||typeof o!=='object')||!unique(q.options.map(o=>o.id))
    ||!q.options.some(o=>o.id===q.correctOptionId)||q.options.some(o=>typeof o.text!=='string'||!o.text.trim()))fail();
   for(const option of q.options)if(option.imageId||option.imagePath){
    if(typeof option.imageId!=='string'||!/^[0-9a-f-]{36}$/i.test(option.imageId)
      ||typeof option.imagePath!=='string'||!new RegExp(`^images/${option.imageId}\\.(png|jpg|webp)$`).test(option.imagePath)
      ||option.videoPath||option.signId)fail();
   }
  }else if(q.type==='camera'||q.type==='fingerspelling'){
   if(typeof q.target!=='string'||!q.target.trim()||q.target.length>100)fail();
   if(q.type==='fingerspelling'&&!/^[A-IK-Y]{1,20}$/.test(q.target))fail();
  }else if(q.type==='matching'||q.type==='sequencing'){
   if(!Array.isArray(q.items)||q.items.some(i=>!i||typeof i!=='object')||!unique(q.items.map(i=>i.id))||q.items.some(i=>typeof i.label!=='string'||!i.label.trim()))fail();
   const items=q.items!;
   if(q.type==='matching'){
    if(!Array.isArray(q.pairs)||q.pairs.length<2||q.pairs.length>20||q.pairs.some(p=>!p||typeof p!=='object')
      ||!unique(q.pairs.map(p=>p.left))||!unique(q.pairs.map(p=>p.right))
      ||q.pairs.some(p=>!items.some(i=>i.id===p.left)||!items.some(i=>i.id===p.right))
      ||!items.some(i=>i.videoPath))fail();
   }else if(!Array.isArray(q.orderedItemIds)||q.orderedItemIds.length<2||q.orderedItemIds.length>20
      ||!unique(q.orderedItemIds)||q.orderedItemIds.some(id=>!items.some(i=>i.id===id))
      ||!(q.promptVideoPath||q.orderedItemIds.every(id=>items.find(i=>i.id===id)?.videoPath)))fail();
  }else fail();
 }
}
