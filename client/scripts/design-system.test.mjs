import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'

const src=path.resolve('src'), file=path.join(src,'design-system.css')
const shared=postcss.parse(fs.readFileSync(file,'utf8'))
const selectors=new Set()
shared.walkRules(rule=>rule.selectors.forEach(selector=>selectors.add(selector)))
for(const selector of ['.btn','.btn-secondary','.editor-workspace','.import-card-footer','.import-card-actions','.field-required','.field-error','.badge-pagination button']) {
 assert.ok(selectors.has(selector),`Missing shared style ${selector}`)
}
assert.ok(shared.nodes.some(node=>node.type==='atrule'&&node.name==='layer'&&node.params==='design-system'),'Page composition can override base component styles without specificity battles')
const slider=[]
shared.walkRules(rule=>{if(rule.selector.includes('::-webkit-slider-runnable-track'))slider.push(rule)})
assert.ok(slider[0]?.nodes.some(node=>node.prop==='height'&&node.value==='4px'))
const footer=[]
shared.walkRules(rule=>{if(rule.selector==='.import-card-footer::before')footer.push(rule)})
assert.equal(footer.length,1,'Footer fade has one owner')
assert.match(footer[0].toString(),/linear-gradient\(to bottom/)
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(dir,entry.name)):[path.join(dir,entry.name)])}
for(const filename of files(src).filter(name=>name.endsWith('.css')&&name!==file)) {
 const sheet=postcss.parse(fs.readFileSync(filename,'utf8'))
 sheet.walkRules(rule=>{
  for(const selector of rule.selectors)assert.ok(!['.btn','.btn-secondary','.import-card-footer','.import-card-actions','.field-required','.field-error'].includes(selector),`${path.relative(src,filename)} duplicates ${selector}`)
 })
}
const main=fs.readFileSync(path.join(src,'main.jsx'),'utf8')
assert.equal((main.match(/import '\.\/design-system\.css'/g)||[]).length,1)
assert.ok(!main.includes('form-states.css')&&!main.includes('shape-tokens.css'))
console.log('PASS shared CSS ownership, source parsing, slider dimensions, footer fade and single entry-point import')
