import assert from 'node:assert/strict'
import { showSuccessToast, dismissSuccessToast, getSuccessToasts, subscribeSuccessToasts } from '../src/data/successToast.js'
let notifications=0
const unsubscribe=subscribeSuccessToasts(()=>notifications++)
assert.equal(showSuccessToast('  '),undefined)
const saved=showSuccessToast('Lesson saved.')
assert.equal(showSuccessToast(' Lesson saved. '),saved,'Repeated success notifications coalesce')
assert.equal(notifications,1)
unsubscribe()
assert.equal(getSuccessToasts()[0].message,'Lesson saved.','Notifications survive host subscription changes/navigation')
showSuccessToast('Course created.');showSuccessToast('Course published.');showSuccessToast('Course archived.')
assert.equal(getSuccessToasts().length,3,'Keep the notification stack bounded')
assert.ok(!getSuccessToasts().some(item=>item.id===saved),'Oldest notification leaves first')
for(const item of getSuccessToasts())dismissSuccessToast(item.id)
assert.equal(getSuccessToasts().length,0)
console.log('PASS success toast deduplication, navigation persistence, bounded queue and dismissal')

const {createServer}=await import('vite')
const hooks={states:[],refs:[],effects:[],i:0,r:0}
globalThis.__toastTest=hooks
const vite=await createServer({cacheDir:'node_modules/.vite-tests/success-toast',server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'toast-hooks',enforce:'pre',
 resolveId(source,importer){if(source==='react'&&importer?.replaceAll('\\','/').endsWith('/SuccessToastHost.jsx'))return '\0toast-hooks'},
 load(id){if(id==='\0toast-hooks')return `const h=globalThis.__toastTest;export function useState(v){const i=h.i++;if(!(i in h.states))h.states[i]=v;return[h.states[i],v=>h.states[i]=v]}export function useRef(v){const i=h.r++;return h.refs[i]??=( {current:v})}export const useEffect=fn=>h.effects.push(fn);export const useSyncExternalStore=(_subscribe,get)=>get();`}
}]})
const originals={setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,now:Date.now}
let cleanup,now=0,next=0
const timers=new Map()
try{
 const store=await vite.ssrLoadModule('/src/data/successToast.js')
 const {default:Host}=await vite.ssrLoadModule('/src/components/SuccessToastHost.jsx')
 store.showSuccessToast('Timer test.')
 const host=Host();assert.equal(host.props['aria-live'],'polite')
 const child=host.props.children.props.children[0]
 globalThis.setTimeout=(fn,delay)=>{const id=++next;timers.set(id,{fn,delay});return id}
 globalThis.clearTimeout=id=>timers.delete(id)
 Date.now=()=>now
 const render=()=>{cleanup?.();hooks.i=0;hooks.r=0;hooks.effects=[];const tree=child.type(child.props);cleanup=hooks.effects[0]?.();return tree}
 const bar=tree=>tree.props.children.at(-1)
 let tree=render();assert.equal([...timers.values()][0].delay,5000)
 assert.equal(bar(tree).props['aria-hidden'],'true','Countdown is decorative, not repeatedly announced')
 assert.equal(bar(tree).props.children.props.style.animationPlayState,'running')
 assert.equal(tree.props.onMouseEnter,undefined,'Pointer hover does not pause or restart expiration')
 assert.equal(tree.props.onMouseLeave,undefined,'Pointer exit does not reset expiration')
 now=2000;tree.props.onFocus();tree=render();assert.equal(timers.size,0,'Keyboard focus pauses expiration')
 assert.equal(bar(tree).props.children.props.style.animationPlayState,'paused','Keyboard focus also pauses the visible countdown')
 tree.props.onBlur({currentTarget:{contains:()=>false},relatedTarget:null});tree=render();assert.equal([...timers.values()][0].delay,3000)
 const expire=[...timers.values()][0].fn;expire();assert.equal(store.getSuccessToasts().length,0,'Expiration dismisses the item')
 console.log('PASS toast accessibility, five-second timeout, uninterrupted hover, focus pause and remaining-time resume')
}finally{
 cleanup?.();Object.assign(globalThis,{setTimeout:originals.setTimeout,clearTimeout:originals.clearTimeout});Date.now=originals.now
 delete globalThis.__toastTest;await vite.close()
}
