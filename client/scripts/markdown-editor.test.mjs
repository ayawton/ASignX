import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const state={preview:false}
globalThis.__markdownEditorTest=state
const vite=await createServer({cacheDir: "node_modules/.vite-tests/markdown-editor.test", server:{middlewareMode:true},appType:'custom',ssr:{noExternal:['react'],external:['react/jsx-dev-runtime','react/jsx-runtime']},plugins:[{
 name:'markdown-editor-state',enforce:'pre',
 resolveId(source,importer){if(source==='react'&&importer?.replaceAll('\\','/').endsWith('/MarkdownEditor.jsx'))return '\0markdown-state'},
 load(id){if(id==='\0markdown-state')return 'export const useState=()=>[globalThis.__markdownEditorTest.preview,value=>globalThis.__markdownEditorTest.preview=value]'}
}]})
try {
 const {default:Editor}=await vite.ssrLoadModule('/src/components/MarkdownEditor.jsx')
 const {default:Content}=await vite.ssrLoadModule('/src/components/MarkdownContent.jsx')
 function find(node,predicate){if(!node||typeof node!=='object')return;if(predicate(node))return node;for(const child of [node.props?.children].flat(Infinity)){const found=find(child,predicate);if(found)return found}}
 let value='## Practice\n\n**Keep your hand visible.**'
 const render=(extra={})=>Editor({id:'material',label:'Material',value,onChange:e=>value=e.target.value,...extra})
 let tree=render()
 find(tree,n=>n.type==='button'&&n.props.children==='Preview').props.onClick();tree=render()
 assert.equal(find(tree,n=>n.type==='textarea').props.hidden,true)
 assert.equal(find(tree,n=>n.props?.className==='markdown-editor-preview').props.children.props.children,value)
 find(tree,n=>n.type==='button'&&n.props.children==='Write').props.onClick();tree=render()
 assert.equal(find(tree,n=>n.type==='textarea').props.value,value,'Switching modes preserves Markdown source')
 find(tree,n=>n.type==='textarea').props.onChange({target:{value:'Updated'}})
 assert.equal(value,'Updated')
 state.preview=true;tree=render({'aria-invalid':true})
 assert.equal(find(tree,n=>n.type==='textarea').props.hidden,false,'Validation exposes the actual focusable source field')
 const markup=renderToStaticMarkup(createElement(Content,null,'## Practice\n\n**Visible**\n\n<script>alert(1)</script>\n\n[Bad](javascript:alert(1))\n\n![Image](https://example.test/image.png)'))
 assert.ok(markup.includes('<h2>Practice</h2>')&&markup.includes('<strong>Visible</strong>'))
 assert.ok(!markup.includes('<script')&&!markup.includes('javascript:')&&!markup.includes('<img'),'Markdown does not expose unsafe HTML, links or images')
 console.log('PASS Markdown source preservation, Write/Preview, error field visibility and safe learner rendering')
} finally {await vite.close();delete globalThis.__markdownEditorTest}
