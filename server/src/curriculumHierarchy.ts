import type { TransactionSql } from 'postgres';
export type HierarchyKind='units'|'lessons'|'sessions';
const scopes={units:{table:'units',parent:'course_id',id:'id'},lessons:{table:'curriculum_lessons',parent:'unit_id',id:'lesson_id'},sessions:{table:'curriculum_sessions',parent:'lesson_id',id:'id'}} as const;
async function lockParent(tx:TransactionSql<{}>,kind:HierarchyKind,parent:string){
 const rows=kind==='units'?await tx`select id as course_id from courses where id=${parent} for update`:
  kind==='lessons'?await tx`select c.id as course_id from units u join courses c on c.id=u.course_id where u.id=${parent} for update of c`:
  await tx`select l.course_id,m.unit_id from lessons l join curriculum_lessons m on m.lesson_id=l.id
   join courses c on c.id=l.course_id where l.id=${parent} for update of c,l`;
 if(!rows[0])throw new Error('parent_unavailable');return rows[0];
}
export async function createHierarchyItem(tx:TransactionSql<{}>,kind:HierarchyKind,parent:string,id:string,title:string){
 const access=await lockParent(tx,kind,parent),scope=scopes[kind];
 const old=kind==='lessons'?await tx`select m.lesson_id as id,m.unit_id as parent,l.title from curriculum_lessons m join lessons l on l.id=m.lesson_id where m.lesson_id=${id}`:
  await tx.unsafe(`select ${scope.id} as id,${scope.parent} as parent,title from ${scope.table} where ${scope.id}=$1`,[id]);
 if(old[0]){if(old[0].parent!==parent||old[0].title!==title)throw new Error('identity_conflict');return {id,duplicate:true};}
 const [position]=await tx.unsafe(`select coalesce(max(position),0)+1 as value from ${scope.table} where ${scope.parent}=$1`,[parent]);
 if(kind==='units')await tx`insert into units(id,course_id,title,position) values(${id},${parent},${title},${position!.value})`;
 if(kind==='lessons'){
  const [order]=await tx`select coalesce(max(sort_order),0)+1 as value from lessons where course_id=${access.course_id}`;
  await tx`insert into lessons(id,course_id,title,sort_order) values(${id},${access.course_id},${title},${order!.value})`;
  await tx`insert into curriculum_lessons(lesson_id,unit_id,position) values(${id},${parent},${position!.value})`;
 }
 if(kind==='sessions')await tx`insert into curriculum_sessions(id,lesson_id,unit_id,title,position) values(${id},${parent},${access.unit_id},${title},${position!.value})`;
 return {id,duplicate:false};
}
export async function reorderHierarchy(tx:TransactionSql<{}>,kind:HierarchyKind,parent:string,expected:string[],ids:string[]){
 await lockParent(tx,kind,parent);const scope=scopes[kind];
 const rows=await tx.unsafe(`select ${scope.id} as id,position from ${scope.table} where ${scope.parent}=$1 order by position for update`,[parent]);
 if(JSON.stringify(rows.map(r=>r.id))===JSON.stringify(ids))return {ids};
 if(JSON.stringify(rows.map(r=>r.id))!==JSON.stringify(expected))throw new Error('order_conflict');
 if(ids.length!==rows.length||new Set(ids).size!==ids.length||ids.some(id=>!expected.includes(id)))throw new Error('invalid_order');
 const offset=rows.reduce((max,r)=>Math.max(max,Number(r.position)),0)+ids.length+1;
 if(offset+ids.length>2147483647)throw new Error('invalid_order');
 for(const [index,id] of ids.entries())await tx.unsafe(`update ${scope.table} set position=$1 where ${scope.id}=$2 and ${scope.parent}=$3`,[offset+index,id,parent]);
 for(const [index,id] of ids.entries())await tx.unsafe(`update ${scope.table} set position=$1 where ${scope.id}=$2 and ${scope.parent}=$3`,[index+1,id,parent]);
 return {ids};
}
