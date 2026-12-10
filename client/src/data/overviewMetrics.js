export function overviewMetrics(data) {
 const counts=data.counts??data
 const count=key=>{const v=counts[key];return v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null}
 const total=count('courses'),published=count('published_courses'),archived=count('archived_courses')
 const draft=count('draft_courses')??([total,published,archived].every(v=>v!==null)?Math.max(0,total-published-archived):null)
 return [['Learner accounts',count('learners')],['Published courses',published],['Draft courses',draft],['Archived courses',archived],['Total lessons',count('lessons')],['Enrollments',count('enrollments')],['Completed lessons',count('completed_lessons')]].map(([label,value])=>[label,value??'—'])
}
