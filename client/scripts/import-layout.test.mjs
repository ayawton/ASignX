import assert from 'node:assert/strict'
import { sourceStickyTop,contentRemainsBelow } from '../src/data/importLayout.js'
assert.equal(sourceStickyTop(400,800,80),96,'Short source follows below the topbar')
assert.equal(sourceStickyTop(1000,800,80),-216,'Tall source can scroll into view before its bottom follows')
assert.equal(sourceStickyTop(700,800,80),84,'A nearly full-height card still leaves room at its bottom')
assert.equal(sourceStickyTop(400,800,120),136,'Wrapped topbars change the offset')
assert.equal(contentRemainsBelow(1200,700,800),true)
assert.equal(contentRemainsBelow(600,700,800),false,'Arrow hides once final content is above the footer')
assert.equal(contentRemainsBelow(600,700,800,100),false,'Unread textarea text must not keep the card arrow visible at the card bottom')
assert.equal(contentRemainsBelow(700,700,800),false,'Content reaching the footer is fully visible')
assert.equal(contentRemainsBelow(701,700,800),false,'Fractional scroll rounding does not leave the arrow stuck on')
assert.equal(contentRemainsBelow(704,700,800),true,'Content actually below the footer still shows the arrow')
assert.equal(contentRemainsBelow(900,1400,800),true,'Offscreen card does not claim the content is finished')
console.log('PASS sticky source offsets, topbar resizing and card end detection independent of textarea scrolling')
