export function newCurriculumQuestion(type, uuid=()=>crypto.randomUUID()) {
 const base={id:uuid(),type:type==='boolean'?'multiple_choice':type,prompt:'',xpValue:0}
 if(type==='multiple_choice'||type==='boolean'){
  const options=[{id:uuid(),text:type==='boolean'?'True':''},{id:uuid(),text:type==='boolean'?'False':''}]
  return {...base,options,correctOptionId:options[0].id}
 }
 if(type==='camera'||type==='fingerspelling')return {...base,target:''}
 if(type==='matching'){
  const items=Array.from({length:4},(_,index)=>({id:uuid(),label:index<2?`Sign ${index+1}`:''}))
  return {...base,items,pairs:[{left:items[0].id,right:items[2].id},{left:items[1].id,right:items[3].id}]}
 }
 if(type==='sequencing'){
  const items=Array.from({length:3},()=>({id:uuid(),label:''}))
  return {...base,items,orderedItemIds:items.map(i=>i.id)}
 }
 throw new Error('Choose a supported interaction.')
}
export function moveCurriculumItem(items,index,direction){
 const next=index+direction
 if(index<0||index>=items.length||next<0||next>=items.length)return items
 const copy=[...items];[copy[index],copy[next]]=[copy[next],copy[index]];return copy
}
