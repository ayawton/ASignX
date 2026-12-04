import { showSuccessToast } from '../data/successToast'
import MarkdownContent from '../components/MarkdownContent'
import MarkdownEditor from '../components/MarkdownEditor'
import { showErrorDialog } from '../data/errorDialog'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowLeft, BookOpen, Plus, CheckCircle2, ChevronDown, ChevronRight, Import, Pencil } from 'lucide-react'
import { api, useAuth } from '../auth'
import CourseLifecycle from '../components/CourseLifecycle'
import { FormPanelSkeleton } from '../components/Skeleton'
import CourseStatus from '../components/CourseStatus'
import AppDialog from '../components/AppDialog'
import ExerciseEditor from '../components/ExerciseEditor'
import LessonSigns from '../components/LessonSigns'
import SignPreviewProvider from '../components/SignPreviewProvider'
import SaveState from '../components/SaveState'
import useFormScrollCue from '../useFormScrollCue'
import { lessonDraft, lessonChanged, lessonErrors, questionEditorKey, withQuestionEditorKey, moveQuestionState } from '../data/lessonEditor'
import './Admin.css'

const required = <span className="field-required" role="img" aria-label="Required">*</span>
const questionTypes = { choice: 'Multiple choice', boolean: 'True / false', recognition: 'Sign with camera', fingerspelling: 'Fingerspell a word' }
const blankQuestion = (type = 'choice') => withQuestionEditorKey(
    {
        answer_type: type,
        prompt: '', options: ['recognition', 'fingerspelling'].includes(type) ? [] : type === 'boolean' ? [{ option_text: 'True', is_correct: true }, { option_text: 'False', is_correct: false }] : [
            { option_text: '', is_correct: true },
            { option_text: '', is_correct: false }
        ]
    }
)

export default function AdminCourse() {
    const { id } = useParams(), { user } = useAuth()
    return <CourseEditor key={`${user?.id}:${id}`} id={id} />
}

function CourseEditor({ id }) {
    const [course, setCourse] = useState(null), [error, setError] = useState('')
    const [draft, setDraft] = useState(null), [baseline, setBaseline] = useState('')
    const [busy, setBusy] = useState(false), [revision, setRevision] = useState(0), [confirmPublish, setConfirmPublish] = useState(false)
    const [signs, setSigns] = useState([]), [signsOpen, setSignsOpen] = useState(true)
    const [fieldErrors, setFieldErrors] = useState({}), [saveError, setSaveError] = useState('')
    const [collapsedQuestions, setCollapsedQuestions] = useState([])
    const [orderAnnouncement, setOrderAnnouncement] = useState('')
    const [focusQuestionKey, setFocusQuestionKey] = useState(null)
    const [questionPickerOpen, setQuestionPickerOpen] = useState(false)
    const [lessonOrder, setLessonOrder] = useState(null)
    const [dialog, setDialog] = useState(null)
    const [signRemovalNote, setSignRemovalNote] = useState('')
    const pendingDialog = useRef(null)
    const approvedLink = useRef(false)
    function askDiscard(action) {
        if (!dirty) { action(); return }
        pendingDialog.current = action
        setDialog('discard')
    }
    const [recognition, setRecognition] = useState(null), [recognitionError, setRecognitionError] = useState('')
    const form = useRef(null), end = useRef(null), footer = useRef(null), heading = useRef(null), errorPanel = useRef(null)
    const frozen = Boolean(course?.is_published || course?.is_archived)
    const readOnly = Boolean(frozen || draft?.locked)
    const dirty = Boolean(lessonOrder) || (!readOnly && lessonChanged(draft, baseline))
    const more = useFormScrollCue(form, end, footer, Boolean(draft))

    useEffect(() => {
        let active = true
        api('/admin/recognition-signs').then(value => { if (active) setRecognition(value) }).catch(() => { if (active) setRecognitionError('Recognition service unavailable. Start it before saving camera questions.') })
        return () => { active = false }
    }, [])

    useEffect(() => {
        let active = true
        Promise.all([api(`/admin/courses/${id}`), api('/admin/signs')]).then(([value, library]) => {
            if (active) { setCourse(value); setSigns(library); setError('') }
        }).catch(failure => { if (active) setError(failure.message) })
        return () => { active = false }
    }, [id, revision])

    useEffect(() => {
        if (saveError) errorPanel.current?.focus()
    }, [saveError])

    useEffect(() => {
        if (!dirty) return
        const unload = event => { event.preventDefault(); event.returnValue = '' }
        const leaveLink = event => {
            if (approvedLink.current) return
            const link = event.target.closest?.('a[href]')
            if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target === '_blank' || link.hasAttribute('download')) return
            const url = new URL(link.href, window.location.href)
            if (url.pathname === window.location.pathname && url.search === window.location.search) return
            event.preventDefault(); event.stopPropagation()
            pendingDialog.current = () => { approvedLink.current = true; try { link.click() } finally { approvedLink.current = false } }
            setDialog('discard')
        }
        window.addEventListener('beforeunload', unload)
        document.addEventListener('click', leaveLink, true)
        return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', leaveLink, true) }
    }, [dirty])

    function open(lesson) {
        if (busy) return
        askDiscard(() => openLesson(lesson))
    }
    function openLesson(lesson) {
        const next = lessonDraft(course, lesson)
        setLessonOrder(null); setQuestionPickerOpen(false)
        setDraft(next); setBaseline(JSON.stringify(next)); setSaveError(''); setFieldErrors({}); setConfirmPublish(false)
        setSignsOpen(!lesson)
        setCollapsedQuestions(next.exercises.map((_, index) => index))
        requestAnimationFrame(() => heading.current?.focus())
    }
    function close() { if (!busy) askDiscard(() => { setDraft(null); setSaveError(''); setFieldErrors({}) }) }
    function clearErrors(prefix) {
        setFieldErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => key !== prefix && !key.startsWith(prefix + '.'))))
    }
    function field(name, value) {
        const apply = () => { setDraft(previous => ({ ...previous, [name]: value })); clearErrors(name) }
        if (name === 'sign_ids') {
            const removed = draft.sign_ids.filter(id => !value.includes(id))
            const affected = draft.exercises.flatMap((question, index) => question.answer_type === 'recognition' && removed.includes(question.sign_id) ? [index + 1] : [])
            if ((baseline && JSON.parse(baseline).sign_ids.some(id => removed.includes(id))) || affected.length) {
                pendingDialog.current = apply
                setSignRemovalNote(affected.length ? ` Camera target used in ${affected.map(index => `Question ${index}`).join(', ')}. Choose a replacement target before saving; questions will not be deleted.` : '')
                setDialog('delete'); return
            }
        }
        apply()
    }
    function question(index, change) {
        const next = { ...draft, exercises: draft.exercises.map((item, i) => i === index ? { ...item, ...change } : item) }
        setDraft(next)
        setFieldErrors(previous => {
            const prefix = `exercises.${index}.`
            if (!Object.keys(previous).some(key => key.startsWith(prefix))) return previous
            const validated = lessonErrors(next, recognition?.labels)
            return {
                ...Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith(prefix))),
                ...Object.fromEntries(Object.entries(validated).filter(([key]) => key.startsWith(prefix))),
            }
        })
    }
    function removeQuestion(index) {
        field('exercises', draft.exercises.filter((_, i) => i !== index))
        setCollapsedQuestions(previous => previous.filter(value => value !== index).map(value => value > index ? value - 1 : value))
    }
    function addQuestion(type = 'choice') {
        if (busy || readOnly || draft.exercises.length >= 10) return
        const added = blankQuestion(type)
        setQuestionPickerOpen(false)
        setDraft(previous => ({ ...previous, exercises: [...previous.exercises, added] }))
        setFocusQuestionKey(added[questionEditorKey])
    }
    function moveQuestion(index, offset) {
        if (busy || readOnly) return
        const moved = moveQuestionState(draft, fieldErrors, collapsedQuestions, index, offset)
        if (!moved) return
        setDraft(moved.draft); setFieldErrors(moved.errors); setCollapsedQuestions(moved.collapsed)
        setOrderAnnouncement(`Question ${index + 1} moved to position ${index + offset + 1}.`)
    }
    function showErrors(errors) {
        setOrderAnnouncement('')
        showErrorDialog({ fields: errors })
        setFieldErrors(errors)
        if (errors.sign_ids) setSignsOpen(true)
        setCollapsedQuestions(previous => previous.filter(index => !Object.keys(errors).some(key => key.startsWith(`exercises.${index}.`))))
        requestAnimationFrame(() => form.current?.querySelector('[aria-invalid="true"]')?.focus())
    }
    function invalid(name) { return { id: `lesson-${name}`, 'aria-invalid': Boolean(fieldErrors[name]), 'aria-describedby': fieldErrors[name] ? `lesson-error-${name}` : undefined } }
    function fieldError(name) { return fieldErrors[name] && <span className="field-error" id={`lesson-error-${name}`}>{fieldErrors[name]}</span> }
    async function save(event) {
        event.preventDefault()
        if (busy || readOnly || !draft) return
        const errors = lessonErrors(draft, recognition?.labels)
        if (course.lessons.some(lesson => lesson.sort_order === draft.sort_order && lesson.id !== draft.lesson_id)) errors.sort_order = 'Another lesson uses this position. Choose a different order.'
        if (draft.sign_ids.length > 50) errors.sign_ids = 'Choose up to 50 signs.'
        if (draft.sign_ids.some(signId => !signs.some(sign => sign.id === signId && sign.is_published))) errors.sign_ids = 'Remove unavailable signs before saving.'
        if (Object.keys(errors).length) { showErrors(errors); return }
        setBusy(true); setSaveError(''); setFieldErrors({})
        try {
            await api(`/admin/courses/${id}/lessons`, { method: 'POST', body: JSON.stringify(draft) })
            setDraft(null); setCourse(null); setRevision(value => value + 1); showSuccessToast('Lesson saved to this draft course.')
        } catch (failure) {
            if (Object.keys(failure.fields || {}).length) showErrors(failure.fields)
            else setSaveError(failure.message)
        } finally { setBusy(false) }
    }
    async function publish() {
        if (busy || draft) return
        setBusy(true); setSaveError('')
        try {
            await api(`/admin/courses/${id}/publish`, { method: 'POST', body: '{}' })
            setCourse(null); setConfirmPublish(false); setRevision(value => value + 1); showSuccessToast('Course published. Learners can now enroll.')
        } catch (failure) { setSaveError(failure.message) } finally { setBusy(false) }
    }
    const storedLessons = [...(course?.lessons || [])].sort((a, b) => a.sort_order - b.sort_order)
    const sortedLessons = lessonOrder ? lessonOrder.map(id => course.lessons.find(lesson => lesson.id === id)) : storedLessons
    function moveLesson(index, offset) {
        const ids = sortedLessons.map(lesson => lesson.id)
            ;[ids[index], ids[index + offset]] = [ids[index + offset], ids[index]]
        setLessonOrder(ids.every((id, i) => id === storedLessons[i].id) ? null : ids)
        setOrderAnnouncement(`Lesson moved to position ${index + offset + 1}. Save lesson order to apply.`)
    }
    async function saveLessonOrder() {
        if (busy || draft || !lessonOrder) return
        setBusy(true); setSaveError('')
        try {
            await api(`/admin/courses/${id}/lessons/order`, { method: 'PATCH', body: JSON.stringify({ lesson_ids: lessonOrder, expected_ids: storedLessons.map(lesson => lesson.id) }) })
            setCourse(previous => ({ ...previous, lessons: lessonOrder.map((id, index) => ({ ...previous.lessons.find(lesson => lesson.id === id), sort_order: index + 1 })) })); setLessonOrder(null); showSuccessToast('Lesson order saved.')
        } catch (failure) { setSaveError(failure.message) } finally { setBusy(false) }
    }
    return <section className="admin-authoring studio-section studio-page editor-workspace course-content-editor">
        {dialog &&
            <AppDialog title={dialog === 'delete' ? 'Remove sign link?' : dialog === 'discard' ? 'Discard unsaved changes?' : 'Finish editing this lesson'}
                confirmLabel={dialog === 'delete' ? 'Remove link' : dialog === 'discard' ? 'Discard changes' : 'Got it'} danger={dialog === 'discard' || dialog === 'delete'}
                onCancel={dialog === 'discard' || dialog === 'delete' ? () => { pendingDialog.current = null; setDialog(null) } : undefined}
                onConfirm={() => { const action = pendingDialog.current; pendingDialog.current = null; setDialog(null); action?.() }}>
                <p>
                    {dialog === 'delete'
                        ? `Removing the sign link takes effect when you save the lesson; the library sign itself is preserved.${signRemovalNote}`
                        : dialog === 'discard'
                            ? 'Your unsaved lesson or outline changes will be lost.'
                            : 'Save or close the lesson editor before publishing this course.'
                    }
                </p>
            </AppDialog>
        }

        <Link className="text-link editor-back-link" to="/dashboard/admin/courses">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to courses
        </Link>

        {error ?
            <div role="alert">
                <h1>
                    Course unavailable
                </h1>
                <p>
                    {error}
                </p>
                <button className="btn" onClick={() => setRevision(value => value + 1)}>
                    Try again
                </button>
            </div>
            :
            !course
                ? <>
                    <h1>
                        Course editor
                    </h1>
                    <FormPanelSkeleton fields={4} label="Loading course…" />
                </>
                : <>
                    <header className="page-heading course-content-heading">
                        <div>
                            <div className="course-title-row">
                                <CourseStatus course={course} />
                                <h1>
                                    {course.title}
                                </h1>
                            </div>
                            {course.description &&
                                <MarkdownContent>{course.description}</MarkdownContent>
                            }
                        </div>
                    </header>

                    <div className="course-content-toolbar" role="group" aria-label="Course actions">
                        <div className="course-content-tools">
                            {import.meta.env.VITE_CURRICULUM_AUTHORING_PREVIEW==='1'&&<Link className="btn btn-secondary" to={`/dashboard/admin/courses/${id}/curriculum`}>Open curriculum editor</Link>}
                            <Link className="btn btn-secondary" to={`/dashboard/admin/courses/${id}/edit?from=lessons`}>
                                <Pencil size={17} aria-hidden="true" />
                                Edit course details
                            </Link>
                            <CourseLifecycle course={course}
                                disabled={busy || Boolean(draft) || Boolean(lessonOrder)}
                                onChanged={() => { setCourse(null); setRevision(value => value + 1) }} />
                        </div>
                        {!course.is_published &&
                            <button className="btn course-publish-button" type="button"
                                disabled={busy || !course.lessons.length || Boolean(lessonOrder)}
                                onClick={() => {
                                    if (draft) {
                                        setDialog('publish')
                                        return
                                    }
                                    setConfirmPublish(true)
                                }}>
                                <CheckCircle2 size={17} aria-hidden="true" />
                                {course.is_archived ? 'Restore course' : 'Publish course'}
                            </button>
                        }
                    </div>

                    {confirmPublish &&
                        <section className="admin-notice course-publish-confirm" aria-label="Confirm publication">
                            <p>
                                Publish {course.title} and all {course.lessons.length} lessons? Publishing makes them available to learners and locks content editing.
                            </p>
                            <div className="admin-actions">
                                <button className="text-link" type="button" disabled={busy}
                                    onClick={() => setConfirmPublish(false)}>
                                    {course.is_archived ? 'Keep archived' : 'Keep as draft'}
                                </button>
                                <button className="btn" type="button" disabled={busy} onClick={publish}>
                                    {busy ? 'Publishing…' : 'Confirm publish'}
                                </button>
                            </div>
                        </section>
                    }

                    {course.is_archived &&
                        <p className="admin-notice">
                            Archived: hidden from learners. Existing learning records are preserved. Create a draft copy to revise content, or restore this course.
                        </p>
                    }



                    {saveError &&
                        <p ref={errorPanel} tabIndex={-1} className="admin-notice course-editor-error" role="alert">
                            {saveError}
                        </p>
                    }

                    <SignPreviewProvider key={draft?.lesson_id || 'new'}><div className="course-content-grid">
                        <aside className="studio-progress-panel course-outline-panel" aria-label="Course outline">
                            <div className="course-outline-heading">
                                <h2>
                                    <BookOpen size={20} aria-hidden="true" />
                                    Course outline
                                </h2>
                                {!frozen && !draft && !lessonOrder &&
                                    <Link className="btn btn-secondary course-import-button"
                                        to={`/dashboard/admin/courses/${id}/import`}
                                        aria-label="Import lessons" title="Import lessons">
                                        <Import size={18} aria-hidden="true" />
                                    </Link>
                                }
                            </div>
                            <p>
                                {course.lessons.length} {course.lessons.length === 1 ? 'lesson' : 'lessons'} in course order
                            </p>
                            <ol className="course-lesson-list">
                                {sortedLessons.map((lesson, index) =>
                                    <li key={lesson.id} className="course-outline-row">
                                        <button type="button" disabled={busy}
                                            aria-current={draft?.lesson_id === lesson.id ? 'true' : undefined}
                                            onClick={() => { if (draft?.lesson_id !== lesson.id) open(lesson) }}>
                                            <span className="course-lesson-number">
                                                {index + 1}
                                            </span>
                                            <span>
                                                <strong>
                                                    {lesson.title}
                                                </strong>
                                                <small>
                                                    {lesson.xp_reward} XP{lesson.locked || frozen ? ' | Read only' : ''}
                                                </small>
                                            </span>
                                        </button>
                                        {!frozen &&
                                            <div className="course-outline-reorder">
                                                <button type="button" className="reorder-icon-button"
                                                    disabled={busy
                                                        || Boolean(draft)
                                                        || index === 0
                                                        || course.lessons.some(item => item.locked)}
                                                    aria-label={`Move ${lesson.title} up`}
                                                    onClick={() => moveLesson(index, -1)}>
                                                    <ArrowUp size={17} aria-hidden="true" />
                                                </button>

                                                <button type="button" className="reorder-icon-button"
                                                    disabled={busy
                                                        || Boolean(draft)
                                                        || index === sortedLessons.length - 1
                                                        || course.lessons.some(item => item.locked)}
                                                    aria-label={`Move ${lesson.title} down`}
                                                    onClick={() => moveLesson(index, 1)}>
                                                    <ArrowDown size={17} aria-hidden="true" />
                                                </button>
                                            </div>
                                        }
                                    </li>)
                                }
                            </ol>
                            <p className="course-editor-sr-only" role="status">{orderAnnouncement}</p>
                            {draft &&
                                !frozen &&
                                <small>
                                    Save or close the lesson to reorder lessons.
                                </small>
                            }

                            {lessonOrder &&
                                <div className="course-order-actions">
                                    <p role="status">
                                        Unsaved lesson order
                                    </p>
                                    <button className="btn" type="button" disabled={busy} onClick={saveLessonOrder}>
                                        Save lesson order
                                    </button>
                                    <button className="text-link" type="button" disabled={busy} onClick={() => {setLessonOrder(null);setOrderAnnouncement('')}}>
                                        Discard order changes
                                    </button>
                                </div>
                            }

                            {!course.lessons.length &&
                                <p>
                                    Add your first lesson to begin building this course.
                                </p>
                            }

                            {!frozen &&
                                <button className="btn btn-secondary course-add-lesson" type="button" disabled={busy}
                                    onClick={() => open(null)}><Plus size={17} aria-hidden="true" />
                                    Add lesson
                                </button>
                            }
                        </aside>

                        {draft ?
                            <form ref={form} className="studio-progress-panel admin-form course-lesson-form" onSubmit={save} noValidate aria-busy={busy}>
                                <div className="course-lesson-heading">
                                    <h2 ref={heading} tabIndex={-1}>
                                        {draft.lesson_id ? 'Lesson details' : 'New lesson'}
                                    </h2>
                                    {dirty ?
                                        <span className="course-unsaved">
                                            <SaveState status={draft.lesson_id ? 'dirty' : 'new'} />
                                        </span>
                                        : <SaveState status={draft.lesson_id ? 'saved' : 'new'} />}
                                </div>

                                {readOnly &&
                                    <p className="admin-notice">
                                        Published, archived or used lessons are read only. Create a draft copy to make changes.
                                    </p>
                                }
                                <fieldset disabled={busy}>
                                    <legend className="course-editor-sr-only">
                                        Lesson details
                                    </legend>

                                    <div className="course-lesson-basics">
                                        <label>
                                            <span>
                                                Lesson title {required}
                                            </span>
                                            <input {...invalid('title')}
                                                disabled={readOnly}
                                                required maxLength={150}
                                                value={draft.title}
                                                onChange={event => field('title', event.target.value)} />
                                            {fieldError('title')}
                                        </label>

                                        <div className="admin-field-pair">
                                            {fieldError('sort_order')}

                                            <label>
                                                <span>XP reward {required}</span>
                                                <input {...invalid('xp_reward')}
                                                    disabled={readOnly}
                                                    type="number"
                                                    required min={0}
                                                    max={2147483647}
                                                    value={draft.xp_reward}
                                                    onChange={event => field('xp_reward', event.target.value === '' ? '' : Number(event.target.value))} />
                                                {fieldError('xp_reward')}
                                            </label>
                                        </div>

                                    </div>

                                    <MarkdownEditor label="Written lesson material" {...invalid('content')}
                                        disabled={readOnly}
                                        rows={6}
                                        maxLength={6000}
                                        value={draft.content}
                                        onChange={event => field('content', event.target.value)} error={fieldError('content')} />

                                    <small>
                                        Up to 6,000 characters. Material can be added later, but is required before publishing.
                                    </small>

                                    <section className="course-editor-disclosure">
                                        <h3>
                                            <button className="course-section-toggle" type="button"
                                                aria-expanded={signsOpen} aria-controls="lesson-sign-settings"
                                                onClick={() => setSignsOpen(value => !value)}>
                                                {signsOpen
                                                    ? <ChevronDown size={18} aria-hidden="true" />
                                                    : <ChevronRight size={18} aria-hidden="true" />
                                                }
                                                Lesson signs
                                                <span>
                                                    ({draft.sign_ids.length})
                                                </span>
                                            </button>
                                        </h3>
                                        <div id="lesson-sign-settings" hidden={!signsOpen}>
                                            <p>
                                                Select published signs in learner order. <Link className="text-link" to="/dashboard/admin/signs">
                                                    Open sign library
                                                </Link>
                                            </p>

                                            {fieldError('sign_ids')}

                                            {!signs.some(sign => sign.is_published) &&
                                                <p>
                                                    No published signs yet. Save the lesson and publish signs in the library when ready.
                                                </p>
                                            }
                                            <LessonSigns {...invalid('sign_ids')} signs={signs} signIds={draft.sign_ids}
                                                questions={draft.exercises} readOnly={readOnly} active={signsOpen}
                                                onChange={ids => field('sign_ids', ids)} />
                                        </div>
                                    </section>

                                    <section className="course-editor-disclosure">
                                        <h3>
                                            <span className="course-section-heading">Knowledge check
                                                <span>
                                                    ({draft.exercises.length} {draft.exercises.length === 1 ? 'question' : 'questions'})
                                                </span>
                                            </span>
                                        </h3>

                                        <div id="lesson-question-settings" >
                                            <p>
                                                Questions are optional. Camera targets are checked against the running recognition model when saving.
                                            </p>

                                            {fieldError('exercises')}

                                            <p className="course-editor-sr-only" role="status">
                                                {orderAnnouncement}
                                            </p>
                                            {
                                                draft.exercises.map(
                                                    (item, index) =>
                                                        <ExerciseEditor key={item[questionEditorKey]} question={item} index={index}
                                                            savedQuestion={item.id ? JSON.parse(baseline).exercises.find(question => question.id === item.id) : undefined}
                                                            signs={signs}
                                                            lessonSignIds={draft.sign_ids}
                                                            supported={recognition?.labels}
                                                            recognitionError={recognitionError}
                                                            errors={fieldErrors}
                                                            disabled={readOnly}
                                                            active={true}
                                                            focusOnAdd={item[questionEditorKey] === focusQuestionKey} canMoveUp={index > 0} canMoveDown={index < draft.exercises.length - 1}
                                                            onMove={offset => moveQuestion(index, offset)}
                                                            expanded={!collapsedQuestions.includes(index)}
                                                            onExpandedChange={expanded => setCollapsedQuestions(previous => expanded ? previous.filter(value => value !== index) : [...previous, index])}
                                                            onChange={change => question(index, change)}
                                                            onRemove={() => removeQuestion(index)} />
                                                )
                                            }

                                            {
                                                draft.exercises.length < 10 &&
                                                <button className="btn btn-secondary" type="button" disabled={readOnly} aria-expanded={questionPickerOpen} aria-controls="lesson-question-types" onClick={() => setQuestionPickerOpen(value => !value)}>
                                                    <Plus size={16} aria-hidden="true" />
                                                    Add question
                                                </button>
                                            }

                                            {questionPickerOpen &&
                                                !readOnly &&
                                                <div id="lesson-question-types" className="question-type-picker" role="group" aria-label="Choose question type">
                                                    {Object.entries(questionTypes).map(([type, label]) =>
                                                        <button key={type} className="btn btn-secondary" type="button" onClick={() => addQuestion(type)}>
                                                            {label}
                                                        </button>)
                                                    }
                                                </div>
                                            }
                                        </div>

                                    </section>
                                </fieldset>

                                <div ref={end} className="import-content-end" aria-hidden="true" />

                                <footer ref={footer} className={`import-card-footer${more ? ' has-more' : ''}`}>
                                    <span className={`import-scroll-cue${more ? '' : ' is-hidden'}`} role="img" aria-label="More lesson content below" aria-hidden={!more}>
                                        <ArrowDown size={20} aria-hidden="true" />
                                    </span>
                                    <div className="import-card-actions">
                                        <button className="text-link" type="button" disabled={busy} onClick={close}>
                                            Close editor
                                        </button>
                                        {
                                            !readOnly &&
                                            <button className="btn" type="submit" disabled={busy}>
                                                {busy ? 'Saving…' : 'Save lesson'}
                                            </button>
                                        }
                                    </div>
                                </footer>
                            </form> :
                            <article className="studio-progress-panel course-editor-empty">
                                <h2>
                                    {course.is_archived
                                        ? 'Archived course'
                                        : course.is_published
                                            ? 'Ready for learners'
                                            : 'Build your next lesson'
                                    }
                                </h2>
                                <p>{frozen
                                    ? 'Select a lesson in the outline to review its content. Create a draft copy to make changes.'
                                    : 'Select a lesson to edit, or add a lesson with written material, linked signs and an optional knowledge check.'
                                }
                                </p>
                                {!frozen &&
                                    <p>
                                        When every lesson is ready, publish the course using the action above.
                                    </p>
                                }
                            </article>
                        }
                    </div>
                    </SignPreviewProvider>
                </>
        }
    </section>
}
