import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
globalThis.__videoPreview={path:'signs/a.mp4',state:0}
const vite=await createServer({cacheDir:'node_modules/.vite-tests/exercise-playback',server:{middlewareMode:true},appType:'custom',plugins:[{
 name:'playback-fixtures',enforce:'pre',transform(code,id){if(id.replaceAll('\\','/').endsWith('/SignVideo.jsx'))return code.replace("from 'react'","from 'virtual:video-hooks'")},resolveId(source,importer){
  if(source==='virtual:video-hooks')return '\0video-hooks'
  const file=importer?.replaceAll('\\','/').split('/').at(-1)
  if(file==='CurriculumAnswer.jsx'&&source==='./SignVideo')return '\0exercise-video'
  if(file==='SignVideo.jsx'&&source==='react')return '\0video-hooks'
 },load(id){
  if(id==='\0exercise-video')return `import{createElement}from'react';export default function Video(p){return createElement('video',{autoPlay:p.autoPlay,loop:p.loop,muted:true,'data-group':p.playbackGroup})}`
  if(id==='\0video-hooks')return `export function useRef(){return{current:null}};export function useEffect(){};export function useState(v){const h=globalThis.__videoPreview;return[h.state++===0?{path:h.path,url:'https://example.test/video.mp4'}:v,()=>{}]}`
 }
}]})
try{
 const {default:Answer}=await vite.ssrLoadModule('/src/components/CurriculumAnswer.jsx')
 for(const type of ['camera','fingerspelling']){
  const html=renderToStaticMarkup(createElement(Answer,{question:{id:'q',type,target:type==='camera'?'A':'BOOK'},runId:'run',onSubmit(){}}))
  assert.equal(html.split('>Check answer</button>').length-1,1,'Camera questions own exactly one submission control')
 }
 const items=[{id:'a',label:'A',videoPath:'a.mp4'},{id:'b',label:'B',videoPath:'b.mp4'}]
 for(const question of [{type:'matching',items,leftIds:['a','b'],rightIds:['a','b']},{type:'sequencing',items,itemIds:['a','b'],videoPath:'prompt.mp4'}]){
  const html=renderToStaticMarkup(createElement(Answer,{question,runId:'run',onChange(){}}))
  const videos=html.match(/<video[^>]*>/g);assert.equal(videos.length,question.type==='matching'?2:3)
  assert.ok(videos.every(v=>v.includes('autoPlay=""')&&v.includes('loop=""')))
  assert.equal(new Set(videos.map(v=>v.match(/data-group="([^"]+)"/)[1])).size,1,'All videos in one question play together')
 }
 const {default:Video}=await vite.ssrLoadModule('/src/components/SignVideo.jsx')
 function find(n){if(n?.type==='video')return n;for(const c of [n?.props?.children].flat(Infinity)){const found=c&&typeof c==='object'&&find(c);if(found)return found}}
 globalThis.__videoPreview.state=0;const paused=find(Video({path:'signs/a.mp4',label:'A'}));assert.equal(paused.props.preload,'auto')
 const frame={duration:10,currentTime:0};paused.props.onLoadedMetadata({currentTarget:frame});assert.equal(frame.currentTime,0.01)
 globalThis.__videoPreview.state=0;const playing=find(Video({path:'signs/a.mp4',label:'A',autoPlay:true,loop:true}));const start={duration:10,currentTime:0};playing.props.onLoadedMetadata({currentTarget:start});assert.equal(start.currentTime,0)
 globalThis.__videoPreview.state=0;const choicePreview=Video({path:'signs/a.mp4',label:'Choice 1',autoPlay:true,loop:true,choiceControls:true})
 assert.equal(find(choicePreview).props.controls,false,'Card selection covers the video; playback has an independent control')
 const choiceHtml=renderToStaticMarkup(choicePreview)
 assert.ok(choiceHtml.includes('aria-label="Play Choice 1"')&&choiceHtml.includes('exercise-video-playback'),'Video choice playback remains keyboard accessible')
 console.log('PASS matching/sequencing autoplay, loop, shared playback groups and a real paused preview frame')
}finally{await vite.close();delete globalThis.__videoPreview}
