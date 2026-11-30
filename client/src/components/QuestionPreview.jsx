import MarkdownContent from './MarkdownContent'
import { useState } from 'react'
import { Eye } from 'lucide-react'
import ContentPreviewModal from './ContentPreviewModal'
import ExerciseChoices from './ExerciseChoices'
import { useSignPreview } from './signPreviewContext'

export function QuestionPreviewButton({ question, signs }) {
    const [open, setOpen] = useState(false)
    const { setActive } = useSignPreview()
    return <>
        <button type="button" className="preview-icon-button" aria-label="Preview question" title="Preview question" onClick={() => { setActive(null); setOpen(true) }}><Eye size={18} aria-hidden="true" /></button>
        {open && <QuestionPreview question={question} signs={signs} onClose={() => setOpen(false)} />}
    </>
}

export default function QuestionPreview({ question, signs, onClose }) {
    const [selected, setSelected] = useState(null)
    const type = question.answer_type || 'choice'
    const camera = ['recognition', 'fingerspelling'].includes(type)
    const target = signs.find(sign => sign.id === question.sign_id)
    const exercise = {
        ...question, id: 'question-preview', video_path: target?.demo_path,
        options: question.options.map((option, index) => ({ ...option, id: String(index), video_path: signs.find(sign => sign.id === option.sign_id)?.demo_path })),
    }
    const answer = selected === null ? null : question.options[Number(selected)]
    const validKey = question.options.filter(option => option.is_correct).length === 1
    return <ContentPreviewModal title="Question preview" className="question-preview-modal" onClose={onClose}>
        <MarkdownContent variant="prompt" className="question-preview-prompt">{question.prompt || 'Add question text to preview the instructions.'}</MarkdownContent>
        {camera ? <>
            <p>{type === 'fingerspelling' ? `Fingerspell ${question.target_word || 'your target word'}.` : `Sign ${target?.gloss || 'the target sign'}.`}</p>
            <p className="question-preview-note">The learner starts their camera here. Camera access is not requested in this preview.</p>
        </> : <>
            <ExerciseChoices question={exercise} selected={selected} onChoose={setSelected} />
            <p role="status" className="question-preview-feedback">{!validKey ? 'Choose exactly one correct answer in the editor to enable feedback.' : answer ? (answer.is_correct ? 'Correct answer.' : 'Try another answer.') : 'Select an answer to try this question.'}</p>
        </>}
        <p className="question-preview-note">Preview only. Answers do not affect progress, XP or hearts.</p>
    </ContentPreviewModal>
}
