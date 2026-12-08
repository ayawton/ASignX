import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {placeSequenceTile,shuffleSequenceTiles} from '../src/data/sequencePlacement.js'

const original=['b','o1',null,'o2']
assert.deepEqual(placeSequenceTile(original,'o2',1),['b','o2',null,'o1'])
assert.deepEqual(original,['b','o1',null,'o2'],'placement does not mutate current state')
assert.deepEqual(placeSequenceTile(original,'k',0),['k','o1',null,'o2'],'bank placement releases the displaced tile')
assert.deepEqual(placeSequenceTile(original,'b',2),[null,'o1','b','o2'])
assert.deepEqual(placeSequenceTile(original,'b',0),original)
assert.deepEqual(placeSequenceTile(original,'b',-1),original)
assert.deepEqual([...shuffleSequenceTiles(['b','o1','o2','k'],()=>0)].sort(),['b','k','o1','o2'])
const vite=await createServer({cacheDir:'node_modules/.vite-tests/aligned-sequencing',server:{middlewareMode:true},appType:'custom'})
try{
 const {default:Sequence}=await vite.ssrLoadModule('/src/components/AlignedSequence.jsx')
 const q={id:'q',mode:'signs_to_letters',items:[{id:'a',label:'A'},{id:'b',label:'B'}],itemIds:['a','b'],references:[{id:'r1',label:'Sign 1'},{id:'r2',label:'Sign 2'}]}
 let html=renderToStaticMarkup(createElement(Sequence,{question:q,onChange(){}}))
 assert.match(html,/Letter bank/);assert.equal((html.match(/sequence-empty-slot/g)||[]).length,2)
 assert.match(html,/tabindex="0"/);assert.match(html,/aria-live="polite"/)
 assert.match(html,/data-sequence-tile="a"/)
 html=renderToStaticMarkup(createElement(Sequence,{question:{...q,mode:'letters_to_signs'},disabled:true,onChange(){}}))
 assert.match(html,/Sign bank/);assert.match(html,/disabled=""/)
 const {default:Fields,SequenceModeSelect}=await vite.ssrLoadModule('/src/components/SequenceQuestionFields.jsx')
 const signs=[{gloss:'A',is_published:true,demo_path:'a.mp4',images:[{id:'image-a',image_path:'a.png'}]},{gloss:'B',is_published:true,demo_path:'b.mp4'}]
 const find=(n,p)=>{if(!n||typeof n!=='object')return;if(p(n))return n;for(const c of [n.props?.children].flat(Infinity)){const match=find(c,p);if(match)return match}}
 let question={items:[{id:'a',label:'Sign 1',videoPath:'a.mp4'},{id:'b',label:'Sign 2',videoPath:'b.mp4'}],orderedItemIds:['b','a']}
 const onChange=patch=>{question={...question,...patch}}
 const changeMode=mode=>find(SequenceModeSelect({question,signs,onChange}),n=>typeof n.props?.onChange==='function').props.onChange({target:{value:mode}})
 changeMode('signs_to_letters')
 assert.deepEqual(question.items.map(i=>i.label),['B','A']);assert.deepEqual(question.references.map(i=>i.videoPath),['b.mp4','a.mp4'])
 assert.ok(question.items.every(i=>!i.videoPath));assert.equal(new Set(question.references.map(i=>i.id)).size,2)
 let fields=Fields({question,signs,onChange})
 find(fields,n=>n.props?.value==='b.mp4'&&typeof n.props?.onChange==='function').props.onChange({target:{value:'a.png'}})
 assert.equal(question.references[0].imageId,'image-a');assert.equal(question.items.find(i=>i.id==='b').label,'A')
 changeMode('letters_to_signs');assert.equal(question.items[0].imagePath,'a.png');assert.ok(question.references.every(i=>!i.videoPath&&!i.imagePath))
 changeMode('free_order');assert.equal(question.references,undefined);assert.equal(question.items[0].imagePath,'a.png')
 console.log('PASS aligned sequencing placement, swapping, distinct repeated tiles, accessible empty state and disabled state')
}finally{await vite.close()}
