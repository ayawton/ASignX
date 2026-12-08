import {memo} from 'react'
import MarkdownContent from './MarkdownContent'
import { CheckCircle2 } from 'lucide-react'
const names={multiple_choice:'Multiple choice',matching:'Match sign videos',sequencing:'Arrange a sequence',camera:'Sign with camera',fingerspelling:'Fingerspell a word'}
function CourseImportOutline({units}) {
    return <ol className="import-outline import-units">{units.map((unit,ui)=><li key={unit.id}>
        <h3>Unit {ui+1}: {unit.title}</h3>
        <ol className="import-outline">{unit.lessons.map((lesson,li)=><li key={lesson.id}>
            <div className="import-lesson-heading"><h4>{ui+1}.{li+1} {lesson.title}</h4><span>{lesson.xp_reward} XP budget</span></div>
            <MarkdownContent className="import-material">{lesson.content}</MarkdownContent>
            {lesson.sign_labels.length>0&&<p>Linked signs: {lesson.sign_labels.join(', ')}</p>}
            {!lesson.exercises.length&&<p>Reading-only lesson.</p>}
            {lesson.exercises.map((exercise,ei)=><section className="import-exercise" key={exercise.id}>
                <h5>Exercise {ei+1}: {exercise.title}</h5>
                <p>{exercise.required?'Required':'Optional'} · {exercise.questions.length} {exercise.questions.length===1?'question':'questions'} · {exercise.questions.reduce((n,q)=>n+q.xpValue,0)} XP</p>
                {exercise.questions.map((q,qi)=>{
                    const label=id=>q.items?.find(item=>item.id===id)?.label??id
                    return <div className="import-question" key={q.id}>
                        <span>Question {qi+1} · {q.type==='multiple_choice'&&q.options.length===2&&q.options[0].text==='True'&&q.options[1].text==='False'?'True / false':names[q.type]} · {q.xpValue} XP</span>
                        <MarkdownContent variant="prompt" className="question-prompt">{q.prompt}</MarkdownContent>
                        {q.promptVideoPath&&<p>Includes a sign demonstration video.</p>}
                        {q.mode&&q.mode!=='free_order'&&<><p>Aligned sequencing: {q.mode==='signs_to_letters'?'signs to letters':'letters to signs'}</p><p>Fixed positions: {q.references.map(r=>`${r.label}${r.imagePath?' (image)':r.videoPath?' (video)':''}`).join(' · ')}</p></>}
                        {q.target&&<p>Target: {q.target}</p>}
                        {q.options&&<ul>{q.options.map(o=><li key={o.id} className={o.id===q.correctOptionId?'import-correct':''}>
                            <MarkdownContent variant="inline">{o.text}</MarkdownContent>
                            {o.videoPath&&<span> (sign video)</span>}
                            {o.id===q.correctOptionId&&<><CheckCircle2 size={15} aria-hidden="true"/><span className="sr-only"> (correct answer)</span></>}
                        </li>)}</ul>}
                        {q.type==='matching'&&<ul>{q.pairs.map(p=><li key={p.left}>{label(p.left)} → {label(p.right)}</li>)}</ul>}
                        {q.type==='sequencing'&&<p>Correct sequence: {q.orderedItemIds.map(label).join(' → ')}</p>}
                    </div>
                })}
            </section>)}
        </li>)}</ol>
    </li>)}</ol>
}

export default memo(CourseImportOutline)
