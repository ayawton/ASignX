// Server-provided published order and availability remain authoritative.
export function nextExercise(path, exerciseId) {
 const exercises=(path.units||[]).flatMap(unit=>(unit.lessons||[]).flatMap(lesson=>(lesson.sessions||[]).map(session=>({...session,lessonId:lesson.id}))))
 const index=exercises.findIndex(session=>session.id===exerciseId)
 if(index<0)return null
 return exercises.slice(index+1).find(session=>session.available||session.completed)||null
}
