import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curriculumCoverage } from '../dist/curriculumCoverage.js';
test('required exercise coverage rolls up to lessons, units and course',()=>{
 const unit={id:'u',lessons:[{id:'l',materialCompleted:false,sessions:[{id:'a',required:true,completed:true},{id:'b',required:false,completed:false}]}]};
 const complete=curriculumCoverage([unit]);assert.equal(complete.complete,true);assert.equal(complete.completed_lessons,1);
 const revised=structuredClone(unit);revised.lessons[0].sessions.push({id:'new',required:true,completed:false});
 assert.equal(curriculumCoverage([revised]).complete,false);
 assert.equal(complete.complete,true,'old snapshot remains intact');
});
test('material-only lessons and empty structures never complete implicitly',()=>{
 assert.equal(curriculumCoverage([]).complete,false);
 assert.equal(curriculumCoverage([{id:'u',lessons:[]}]).complete,false);
 const lesson={id:'l',materialCompleted:false,sessions:[]};
 assert.equal(curriculumCoverage([{id:'u',lessons:[lesson]}]).complete,false);
 assert.equal(curriculumCoverage([{id:'u',lessons:[{...lesson,materialCompleted:true}]}]).complete,true);
});
