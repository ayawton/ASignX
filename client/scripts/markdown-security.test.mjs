import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite=await createServer({cacheDir:'node_modules/.vite-tests/markdown-security',server:{middlewareMode:true},appType:'custom'})
try {
 const {default:Content}=await vite.ssrLoadModule('/src/components/MarkdownContent.jsx')
 const {safeMarkdownUrl}=await vite.ssrLoadModule('/src/data/markdownPolicy.js')
 const render=(text,variant='document')=>renderToStaticMarkup(h(Content,{variant},text))
 const payloads=[
  '<script>alert(document.cookie)</script>', '<img src=x onerror=alert(1)>', '<iframe src="https://example.test"></iframe>',
  '<svg onload=alert(1)><a href="javascript:alert(1)">X</a></svg>', '<style>body{display:none}</style>',
  '<form action="https://example.test"><input autofocus onfocus=alert(1)></form>',
  '[Click](javascript:alert%281%29)', '[Click](jav&#x61;script:alert%281%29)', '[Click](vbscript:msgbox%281%29)',
  '[Click](data:text/html;base64,PHNjcmlwdD4=)', '[Click](file:///etc/passwd)',
  '![Tracker](https://example.test/track)', '[Click](//example.test)', '<a style="color:red" onclick="alert(1)">X</a>',
 ]
 for(const variant of ['document','prompt','inline'])for(const payload of payloads){
  const markup=render(payload,variant)
  assert.ok(!/<(?:script|style|img|iframe|svg|form|input|object|embed|video|audio)\b/i.test(markup),`${variant}: active/embedded element escaped allowlist`)
  assert.ok(!/\s(?:on\w+|style|src|srcdoc)\s*=/i.test(markup),`${variant}: attacker attributes rendered`)
  assert.ok(!/href="(?:javascript:|vbscript:|data:|file:|\/\/)/i.test(markup),`${variant}: unsafe link rendered`)
 }
 for(const url of ['javascript:alert(1)','data:text/html,x','file:///x','//example.test','https://good.test\\@evil.test','java\nscript:alert(1)','irc:test'])assert.equal(safeMarkdownUrl(url),undefined)
 for(const url of ['https://example.test/path','http://example.test','mailto:teacher@example.test','/learn/courses','#practice'])assert.equal(safeMarkdownUrl(url),url)
 assert.ok(render('## Lesson\n\n**Clear** and *comfortable*.\n\n- Watch\n- Practise\n\n[Reference](https://example.test)').includes('<h2>Lesson</h2>'))
 const prompt=render('**Observe** carefully.\n\n- Check fingers\n- Choose one\n\n[Leave](https://example.test)','prompt')
 assert.ok(prompt.includes('<strong>Observe</strong>')&&prompt.includes('<ul>')&&!prompt.includes('<a'))
 const inline=render('**A** and *B* [link](https://example.test)\n\n# Heading','inline')
 assert.ok(inline.startsWith('<span')&&inline.includes('<strong>A</strong>')&&inline.includes('<em>B</em>'))
 assert.ok(!/<(?:a|p|h[1-6]|ul|ol)\b/.test(inline),'Answer labels must contain only phrasing content and no nested links')
 const {default:Choices}=await vite.ssrLoadModule('/src/components/ExerciseChoices.jsx')
 const choices=renderToStaticMarkup(h(Choices,{question:{id:'q',answer_type:'choice',options:[{id:'a',option_text:'**Letter A**'},{id:'b',option_text:'<img src=x onerror=alert(1)>'}]},onChoose(){}}))
 assert.ok(choices.includes('<strong>Letter A</strong>')&&!choices.includes('<img'))
 const {default:Preview}=await vite.ssrLoadModule('/src/components/QuestionPreview.jsx')
 const preview=renderToStaticMarkup(h(Preview,{question:{prompt:'**Choose A** <script>alert(1)</script>',answer_type:'choice',options:[{option_text:'**A**',is_correct:true},{option_text:'[Leave](javascript:alert%281%29)',is_correct:false}]},signs:[],onClose(){}}))
 assert.ok(preview.includes('<strong>Choose A</strong>')&&preview.includes('<strong>A</strong>'))
 assert.ok(!preview.includes('<script')&&!preview.includes('href="javascript:'),'Author preview follows the same policy as learner answers')
 console.log('PASS Markdown allowlists, hostile HTML/URLs, safe links, context restrictions and formatted learner answers')
} finally {await vite.close()}
