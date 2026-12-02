import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseCourseStructure} from '../dist/courseStructureImport.js';
const sample=await readFile(new URL('../../docs/samples/ASignLearn-Guest-Trial.txt',import.meta.url),'utf8');
const video=await readFile(new URL('../../docs/samples/ASignLearn-Video-Trial.txt',import.meta.url),'utf8');
test('new course samples express nested sessions, optional work, reading and video interaction',()=>{
 const p=parseCourseStructure('\ufeff'+sample.replaceAll('\n','\r\n'));
 assert.equal(p.units.length,2);assert.equal(p.units[0].lessons[0].exercises.length,2);
 assert.equal(p.units[1].lessons[0].exercises[1].required,false);
 assert.equal(p.units[1].lessons[1].exercises.length,0);
 assert.equal(parseCourseStructure(sample.slice(sample.indexOf('Unit:')),'units').units.length,2);
 const v=parseCourseStructure(video).units[0].lessons[0].exercises;
 assert.equal(v[1].questions[0].type,'matching');assert.deepEqual(v[1].questions[1].order,[2,1]);
 assert.equal(v[0].questions[1].options[0].media.kind,'video');
});
test('parser preserves legacy format and rejects invalid hierarchy and answer contracts with lines',()=>{
 assert.equal(parseCourseStructure('Course: Old\nLesson: Read\nContent: Read').legacy,true);
 for(const s of [sample.replace('Unit: Getting to know ASL',''),sample.replace('Required: true','Required: maybe'),sample.replace('Answer: true','Answer: maybe'),sample.replace('XP: 12','XP: -1'),sample.replace('* American Sign Language','- American Sign Language'),video.replace('Order: 2, 1','Order: 1, 1'),video.replace('Pair: video: A','Pair: text: A'),sample.replace('Question: multiple_choice','Question: typing'),sample+'\nExercise: Empty'])assert.throws(()=>parseCourseStructure(s),/Line \d+:/);
 assert.throws(()=>parseCourseStructure(sample.replace('XP: 12','XP: 0').replace('Question: multiple_choice','Question XP: 1\nQuestion: multiple_choice')),/Line/);
 assert.throws(()=>parseCourseStructure('x'.repeat(100001)),/100 KB/);
});
