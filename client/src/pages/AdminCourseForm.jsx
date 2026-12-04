import { showSuccessToast } from '../data/successToast'
import { showErrorDialog } from '../data/errorDialog'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../auth'
import { ArrowDown, ArrowLeft, ChevronDown, ChevronRight, Undo2, Redo2 } from 'lucide-react'
import CourseCover from '../components/CourseCover'
import CourseCard from '../components/CourseCard'
import { FormPanelSkeleton } from '../components/Skeleton'
import MarkdownEditor from '../components/MarkdownEditor'
import './Admin.css'
import { coverLayouts, coverPalettes } from '../components/coverOptions'
import { coverFonts } from '../components/coverFonts'
import { contentRemainsBelow } from '../data/importLayout'
import { courseDetailsBack } from '../data/courseNavigation'
import { createGraphicHistory, beginGraphicChange, endGraphicChange, changeGraphic, undoGraphic, redoGraphic } from '../data/courseGraphicHistory'
export default function AdminCourseForm() {
    const { id } = useParams()
    return <CourseForm key={id || 'new'} id={id} />
}
function CourseForm({ id }) {
    const navigate = useNavigate()
    const { search } = useLocation()
    const back = courseDetailsBack(id, search)
    const formEnd = useRef(null)
    const formRef = useRef(null)
    const footerRef = useRef(null)
    const [fieldErrors, setFieldErrors] = useState({})
    const [moreBelow, setMoreBelow] = useState(false)
    const [graphicOpen, setGraphicOpen] = useState(false)
    const [editor, setEditor] = useState(createGraphicHistory({ title: '', description: '', cover_text: '', cover_style: 'plain', cover_tone: 'sky', cover_font: 'outfit', cover_weight: '600', cover_density: 5, cover_angle: -18, cover_size: 100 }))
    const value = editor.value
    function setValue(next) { setEditor(createGraphicHistory(next)) }
    function beginChange() { setEditor(beginGraphicChange) }
    function endChange() { setEditor(endGraphicChange) }
    const groupedInput = { onFocus: beginChange, onBlur: endChange }
    const sliderGesture = {
        onPointerDown: beginChange, onPointerUp: endChange, onPointerCancel: endChange, onBlur: endChange,
        onKeyDown: event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) beginChange() },
        onKeyUp: endChange
    }
    const [loading, setLoading] = useState(Boolean(id)), [busy, setBusy] = useState(false), [error, setError] = useState(''), [locked, setLocked] = useState(false)
    useEffect(() => { if (!id) return; let active = true; api(`/admin/courses/${id}`).then(course => { if (active) { setValue({ ...course, cover_font: coverFonts.some(font => font.value === course.cover_font) ? course.cover_font : 'outfit' }); setLocked(false); setLoading(false) } }).catch(e => { if (active) { setError(e.message); setLoading(false); setLocked(true) } }); return () => { active = false } }, [id])
    useEffect(() => {
        if (loading || !formEnd.current || !footerRef.current) return
        let frame = null
        const measure = () => {
            frame = null
            if (!formEnd.current || !footerRef.current) return
            setMoreBelow(contentRemainsBelow(formEnd.current.getBoundingClientRect().top, footerRef.current.getBoundingClientRect().top, window.innerHeight))
        }
        const queue = () => { if (frame === null) frame = requestAnimationFrame(measure) }
        const observer = new ResizeObserver(queue)
        observer.observe(formRef.current)
        observer.observe(footerRef.current)
        window.addEventListener('scroll', queue, { passive: true })
        window.addEventListener('resize', queue)
        queue()
        return () => {
            observer.disconnect()
            window.removeEventListener('scroll', queue)
            window.removeEventListener('resize', queue)
            if (frame !== null) cancelAnimationFrame(frame)
        }
    }, [loading])
    function field(name, v) {
        setEditor(previous => changeGraphic(previous, { [name]: v }))
        setFieldErrors(previous => ({ ...previous, [name]: undefined }))
    }
    function showFieldErrors(errors) {
        showErrorDialog({fields:errors})
        setFieldErrors(errors)
        if (Object.keys(errors).some(name => name.startsWith('cover_'))) setGraphicOpen(true)
        requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus())
    }
    function invalid(name) {
        return { id: `course-field-${name}`, 'aria-invalid': Boolean(fieldErrors[name]), 'aria-describedby': fieldErrors[name] ? `course-error-${name}` : undefined }
    }
    function fieldError(name) {
        return fieldErrors[name] && <span id={`course-error-${name}`} className="course-field-error">{fieldErrors[name]}</span>
    }
    function randomizeGraphic() {
        const pick = options => options[Math.floor(Math.random() * options.length)]
        setEditor(previous => changeGraphic(endGraphicChange(previous), {
            cover_style: pick(coverLayouts)[0], cover_tone: pick(coverPalettes)[0],
            cover_font: pick(coverFonts).value, cover_size: pick([80, 100, 120, 140]), cover_weight: pick(['400', '600', '700']),
            cover_density: pick([1, 2, 3, 4, 5]), cover_angle: pick([-30, -18, -10, 0, 10, 18, 30]),
        }))
    }
    async function save(e) {
        e.preventDefault()
        if (busy || locked) return
        const errors = {}
        if (!value.title.trim()) errors.title = 'Enter a course title.'
        else if (value.title.trim().length > 150) errors.title = 'Use at most 150 characters.'
        if ((value.description || '').length > 5000) errors.description = 'Use at most 5,000 characters.'
        if (value.cover_text.trim().length > 32) errors.cover_text = 'Use at most 32 characters.'
        if (Object.keys(errors).length) { showFieldErrors(errors); return }
        setFieldErrors({}); setBusy(true); setError('')
        try {
            const saved = await api(id ? `/admin/courses/${id}` : '/admin/courses', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(value) })
            showSuccessToast(id ? 'Course updated.' : 'Draft course created.')
            navigate(`/dashboard/admin/courses/${saved.id}`)
        } catch (failure) {
            const fields = Object.fromEntries(Object.entries(failure.fields || {}).filter(([name]) => ['title', 'description', 'cover_text'].includes(name)))
            if (Object.keys(fields).length) showFieldErrors(fields)
            else setError(failure.message)
        } finally { setBusy(false) }
    }
    return <section className="admin-authoring studio-section studio-page course-draft-editor editor-workspace">
        <Link className="text-link editor-back-link" to={back.to}>
            <ArrowLeft size={16} aria-hidden="true" />
            {back.label}
        </Link>
        <div className="page-heading">
            <div>
                <h1>
                    {id ? 'Edit course details' : 'Create a draft course'}
                </h1>
                <p>
                    {id ? "Update course details and its graphic. Published changes appear to learners after saving; archived courses stay hidden." : "Set up your course and design its cover. Add lessons after saving the draft."}
                </p>
            </div>
        </div>
        {error &&
            <p role="alert">
                {error}
            </p>
        }
        {loading ?
            <FormPanelSkeleton fields={5} label="Loading course…" /> :
            <div className="course-design-grid">
                <form ref={formRef} className="studio-progress-panel admin-form" onSubmit={save} noValidate>
                    {locked &&
                        <p>
                            Course details are unavailable. Return to the course list and try again.
                        </p>
                    }
                    <fieldset disabled={busy || locked}>
                        <legend>
                            <h2 className="course-details-title">Course details</h2>
                        </legend>
                        <label>
                            <span className="course-field-label">Course title <span className="course-field-required" role="img" aria-label="Required">*</span></span>
                            <input {...invalid('title')} required
                                maxLength={150}
                                value={value.title}
                                onChange={e => field('title', e.target.value)} />
                            {fieldError('title')}
                        </label>
                        <MarkdownEditor label="Description" {...invalid('description')} rows={4}
                                maxLength={5000}
                                value={value.description || ''}
                                onChange={e => field('description', e.target.value)} error={fieldError('description')} />
                        <div className="course-graphic-heading">
                            <h2>Course graphic</h2>
                                <button type="button" className="course-graphic-toggle" aria-expanded={graphicOpen} aria-controls="course-graphic-settings" title="Show or hide manual banner settings" onClick={() => setGraphicOpen(open => !open)}>
                                    {graphicOpen ? 'Hide customization' : 'Customize graphic'}
                                    {
                                        graphicOpen
                                            ? <ChevronDown size={20} aria-hidden="true" />
                                            : <ChevronRight size={20} aria-hidden="true" />
                                    }
                                </button>
                            <div className="graphic-random-actions" hidden={!graphicOpen}>

                                <button className="btn btn-secondary graphic-history-button" type="button" title="Undo graphic change" aria-label="Undo graphic change"
                                    disabled={!editor.past.length && !editor.gesture}
                                    onClick={() => setEditor(undoGraphic)}>
                                    <Undo2 size={18} strokeWidth={2.75} aria-hidden="true" />
                                </button>

                                <button className="btn btn-secondary graphic-history-button" type="button" title="Redo graphic change" aria-label="Redo graphic change"
                                    disabled={!editor.future.length}
                                    onClick={() => setEditor(redoGraphic)}>
                                    <Redo2 size={18} strokeWidth={2.75} aria-hidden="true" />
                                </button>
                                
                                <button className="btn btn-secondary" type="button" onClick={randomizeGraphic}>
                                    Randomize graphic
                                </button>
                            </div>
                        </div>
                        <div id="course-graphic-settings" hidden={!graphicOpen}>
                            <label>
                                Graphic text
                                <input {...groupedInput} {...invalid('cover_text')} maxLength={32} aria-describedby={fieldErrors.cover_text ? 'cover-text-help course-error-cover_text' : 'cover-text-help'} placeholder="For example, Aa"
                                    value={value.cover_text}
                                    onChange={
                                        e => field('cover_text', e.target.value)
                                    } />
                                {fieldError('cover_text')}
                            </label>
                            <small className="cover-field-help" id="cover-text-help">
                                Up to 32 characters. Leave empty to use the course title.
                            </small>
                            <fieldset>
                                <legend className="course-option-label">Graphic layout</legend>
                                <div className="cover-layout-options">
                                    {
                                        coverLayouts.map(([key, label]) =>
                                            <label className="cover-layout-choice"
                                                key={key}>

                                                <CourseCover course={{ ...value, cover_style: key }} />

                                                <span className="cover-choice-label">
                                                    <input type="radio" name="cover-style"
                                                        checked={value.cover_style === key}
                                                        onChange={() => field('cover_style', key)} />
                                                    {label}
                                                </span>
                                            </label>)
                                    }
                                </div>
                            </fieldset>

                            <fieldset>
                                <legend className="course-option-label">Color palette</legend>
                                <div className="cover-color-options">
                                    {
                                        coverPalettes.map(([key, label, color]) =>
                                            <label className="cover-color-choice"
                                                key={key}>

                                                <input type="radio" name="cover-tone"
                                                    checked={value.cover_tone === key}
                                                    onChange={() => field("cover_tone", key)} />
                                                <span className="cover-color-dot" style={{ "--swatch": color }} aria-hidden="true" />
                                                {label}
                                            </label>)}
                                </div>
                            </fieldset>

                            <fieldset>
                                <legend className="course-option-label">Font</legend>
                                <div className="cover-color-options">
                                    {
                                        coverFonts.map(font =>
                                            <label className="cover-color-choice"
                                                key={font.value}
                                                style={{ fontFamily: font.family }}>

                                                <input type="radio" name="cover-font"
                                                    checked={value.cover_font === font.value}
                                                    onChange={() => field('cover_font', font.value)} />{font.label}
                                            </label>)
                                    }
                                </div>
                            </fieldset>

                            <fieldset>
                                <legend className="course-option-label">Text weight</legend>
                                <div className="cover-color-options">
                                    {
                                        [['400', 'Regular'], ['600', 'Semibold'], ['700', 'Bold']].map(([weight, label]) =>
                                            <label className="cover-color-choice"
                                                key={weight}
                                                style={{ fontWeight: weight }}>

                                                <input type="radio" name="cover-weight"
                                                    checked={value.cover_weight === weight}
                                                    onChange={() => field('cover_weight', weight)} />
                                                {label}
                                            </label>)
                                    }
                                </div>
                            </fieldset>

                            <label className="cover-density">
                                Graphic font size
                                <span className="cover-density-labels">
                                    <span>
                                        Smaller
                                    </span>
                                    <output>
                                        {value.cover_size}%
                                    </output>
                                    <span>
                                        Larger
                                    </span>
                                </span>
                                <input {...sliderGesture} type="range" min="60" max="180" step="10"
                                    value={value.cover_size}
                                    aria-valuetext={
                                        `${value.cover_size} percent`
                                    }
                                    onChange={
                                        e => field("cover_size", Number(e.target.value))
                                    } />
                            </label>
                            {value.cover_style === 'pattern' && <>
                                <label className="cover-density">
                                    Pattern angle
                                    <span className="cover-density-labels">
                                        <span>
                                            -45°
                                        </span>
                                        <output>
                                            {value.cover_angle}°
                                        </output>
                                        <span>
                                            45°
                                        </span>
                                    </span>
                                    <input {...sliderGesture} type="range" min="-45" max="45" step="1"
                                        value={value.cover_angle}
                                        aria-valuetext={
                                            `${value.cover_angle} degrees`
                                        }
                                        onChange={
                                            e => field("cover_angle", Number(e.target.value))
                                        } />
                                </label>
                                <label className="cover-density">
                                    Pattern density
                                    <span className="cover-density-labels">
                                        <span>
                                            Fewer words
                                        </span>
                                        <output>
                                            {value.cover_density} of 5
                                        </output>
                                        <span>
                                            More words
                                        </span>
                                    </span>
                                    <input {...sliderGesture} type="range" min="1" max="5" step="1"
                                        value={value.cover_density}
                                        aria-valuetext={
                                            `${value.cover_density} of 5`
                                        }
                                        onChange={
                                            e => field("cover_density", Number(e.target.value))
                                        } />
                                </label>
                            </>
                            }
                        </div>
                    </fieldset>
                    <span ref={formEnd} className="course-form-end" aria-hidden="true" />
                    <footer ref={footerRef} className={`import-card-footer course-save-bar${moreBelow ? ' has-more' : ''}`}>
                        <span className={`import-scroll-cue${moreBelow ? '' : ' is-hidden'}`} role="img" aria-label="More options below" aria-hidden={!moreBelow} title="More options below">
                            <ArrowDown size={20} aria-hidden="true" />
                        </span>
                        <div className="import-card-actions">
                            <Link className="text-link" to={back.to}>
                                Cancel
                            </Link>
                            <button className="btn" disabled={busy || locked}>
                                {busy ? 'Saving...' : id ? 'Save changes' : 'Save draft and add lessons'}
                            </button>
                        </div>
                    </footer>
                </form>
                <aside className="course-design-preview">
                    <h2>
                        Learner preview
                    </h2>
                    <p className="preview-explanation">
                        This is how your course card will look. Preview controls are inactive.
                    </p>
                    <CourseCard course={
                        {
                            ...value,
                            title: value.title || "Your course title",
                            description: value.description || "Your course description will appear here."
                        }
                    }>
                        <button className="btn preview-enroll" type="button" disabled>
                            Enroll in course
                        </button>
                    </CourseCard>
                </aside>
            </div>
        }
    </section>
}
