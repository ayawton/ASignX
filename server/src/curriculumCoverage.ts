export interface CoverageSession { id:string; required:boolean; completed:boolean }
export interface CoverageLesson { id:string; materialCompleted:boolean; sessions:CoverageSession[] }
export interface CoverageUnit { id:string; lessons:CoverageLesson[] }

/** Current coverage is distinct from historical completion and earned awards.
 * Empty lessons require material completion; empty units/courses are not successes.
 */
export function curriculumCoverage(units:CoverageUnit[]) {
 const result=units.map(unit=>{
  const lessons=unit.lessons.map(lesson=>{
   const required=lesson.sessions.filter(s=>s.required);
   return {...lesson,required_count:required.length,resolved_count:required.filter(s=>s.completed).length,
    complete:required.length?required.every(s=>s.completed):lesson.materialCompleted};
  });
  return {...unit,lessons,complete:lessons.length>0&&lessons.every(l=>l.complete)};
 });
 return {units:result,complete:result.length>0&&result.every(u=>u.complete),
  completed_lessons:result.reduce((sum,u)=>sum+u.lessons.filter(l=>l.complete).length,0),
  total_lessons:result.reduce((sum,u)=>sum+u.lessons.length,0)};
}
