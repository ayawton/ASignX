export function placeSequenceTile(slots,id,index){
 if(index<0||index>=slots.length||typeof id!=='string')return slots
 const next=[...slots],from=next.indexOf(id),displaced=next[index]
 next[index]=id
 if(from>=0&&from!==index)next[from]=displaced
 return next
}
export function shuffleSequenceTiles(ids,random=Math.random){
 const next=[...ids]
 for(let i=next.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[next[i],next[j]]=[next[j],next[i]]}
 return next
}
