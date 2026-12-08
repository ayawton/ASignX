import {useRef,useState} from 'react'
import {api} from '../auth'
import {FormPanelSkeleton} from './Skeleton'
import {showSuccessToast} from '../data/successToast'

export default function CoursePublication({id,disabled,onBusy,onPublished,onIssue}){
 const [review,setReview]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const flight=useRef(false)
 async function request(publish=false){
  if(flight.current||disabled)return
  flight.current=true;setBusy(true);onBusy(true);setError('')
  try{
   const result=await api(`/admin/courses/${id}/${publish?'publish-contents':'publication-review'}`,{method:'POST',body:JSON.stringify(publish?{token:review.token}:{})})
   if(publish){setReview(null);await onPublished();showSuccessToast('Course and contents published.')}else setReview(result)
  }catch(e){setError(e.message);if(e.fields?.review)setReview(e.fields.review)}
  finally{flight.current=false;setBusy(false);onBusy(false)}
 }
 return <div className="course-publication">
  <button type="button" className="btn" disabled={disabled||busy} onClick={()=>request()}>Publish course and contents</button>
  {(review||busy||error)&&<section className="studio-lesson-card admin-form" aria-labelledby="publication-title" aria-busy={busy||undefined}>
   <h2 id="publication-title">Review course publication</h2>
   {busy&&!review?<FormPanelSkeleton label="Checking course publication."/>:review&&<>
    <p>{review.counts.units} units · {review.counts.lessons} lessons · {review.counts.exercises} exercises · {review.counts.questions} questions</p>
    <p>Publishing makes this course and all its contents visible to learners and guests. Existing sign videos are linked without uploading them again.</p>
    {review.issues.length?<><h3>Fix these before publishing</h3><ul>{review.issues.map((issue,i)=><li key={`${issue.id}-${i}`}>{issue.kind==='course'?<span>{issue.message}</span>:<button type="button" className="btn btn-secondary" disabled={busy||disabled} onClick={()=>onIssue(issue)}>{issue.message}</button>}</li>)}</ul></>:<p role="status">All checks passed. The course and contents will publish together.</p>}
    <div className="admin-actions">
     <button type="button" className="btn" disabled={disabled||busy||review.issues.length>0} onClick={()=>request(true)}>{busy?'Publishing…':'Confirm publication'}</button>
     <button type="button" className="btn btn-secondary" disabled={disabled||busy} onClick={()=>request()}>Check again</button>
     <button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>{setReview(null);setError('')}}>Cancel</button>
    </div>
   </>}
   {error&&<p role="alert">{error}</p>}
   {!review&&!busy&&<button className="btn btn-secondary" type="button" disabled={disabled} onClick={()=>request()}>Try again</button>}
  </section>}
 </div>
}
