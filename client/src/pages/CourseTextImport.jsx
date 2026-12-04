import { showSuccessToast } from '../data/successToast'
import MarkdownContent from '../components/MarkdownContent'
import courseFormatGuide from '../../../docs/Course-Text-Import.md?raw'
import CourseCover from '../components/CourseCover'
import CourseImportOutline from '../components/CourseImportOutline'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FileText, Download, ArrowLeft, ArrowDown, ArrowUp } from 'lucide-react'
import { api } from '../auth'
import { courseTemplate, lessonsTemplate } from '../data/courseTemplate'
import { FormPanelSkeleton } from '../components/Skeleton'
import './Admin.css'
import useImportCardLayout from '../useImportCardLayout'
import { shouldShowPreviewReturn } from '../data/importLayout'
export default function CourseTextImport() {
    const { id } = useParams()
    return <TextImport key={id || 'new'} id={id} />
}
function TextImport({ id }) {
    const navigate = useNavigate(), previewHeading = useRef(null), errorPanel = useRef(null), mounted = useRef(true), requestId = useRef(null)
    const [structureOpen, setStructureOpen] = useState(false)
    const [showBackToTop, setShowBackToTop] = useState(false)
    function backToTop() { previewHeading.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }
    const [text, setText] = useState(''), [preview, setPreview] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [course, setCourse] = useState(null), [loadError, setLoadError] = useState(''), [saving, setSaving] = useState(false)
    const template = id ? lessonsTemplate : courseTemplate, back = id ? `/dashboard/admin/courses/${id}` : '/dashboard/admin/courses'
    useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
    useEffect(() => { if (!id) return; let active = true; api(`/admin/courses/${id}`).then(value => { if (active) setCourse(value) }).catch(e => { if (active) setLoadError(e.message) }); return () => { active = false } }, [id])
    useEffect(() => { if (error) errorPanel.current?.focus() }, [error])
    const unavailable = Boolean(id && (!course || course.is_published || course.is_archived))
    const { source, sourceEnd, sourceFooter, previewCard, previewEnd, previewFooter, more } = useImportCardLayout(!unavailable && !loadError)
    useEffect(() => {
        const card = previewCard.current, heading = previewHeading.current
        if (!card || !heading || !preview) { setShowBackToTop(false); return }
        const update = () => {
            const headerHeight = Number.parseFloat(getComputedStyle(card).getPropertyValue('--workspace-header-height')) || 80
            const content = card.querySelector('.import-preview-content')
            const visible = Boolean(content?.getClientRects().length)
            setShowBackToTop(visible && shouldShowPreviewReturn(card.getBoundingClientRect().height, window.innerHeight, headerHeight, heading.getBoundingClientRect().top))
        }
        const observer = new ResizeObserver(update); observer.observe(card)
        update(); window.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update)
        return () => { observer.disconnect(); window.removeEventListener('scroll', update); window.removeEventListener('resize', update) }
    }, [preview, structureOpen, previewCard])
    function change(value) { if (value === text) return; setText(value); setPreview(null); setError(''); requestId.current = null }
    function showPreview() { setStructureOpen(true); setTimeout(() => previewHeading.current?.focus(), 0) }
    async function upload(event) {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file) return
        setPreview(null); setError('')
        if (!/\.(txt|md)$/i.test(file.name) || file.size > 100000) { setError('Choose a .txt or .md file up to 100 KB.'); return }
        setBusy(true)
        try { const value = await file.text(); if (mounted.current) change(value) } catch { if (mounted.current) setError('The file could not be read. Paste the text instead.') } finally { if (mounted.current) setBusy(false) }
    }
    async function inspect(event) {
        event.preventDefault(); if (busy || unavailable) return; if (preview) { showPreview(); return } if (new TextEncoder().encode(text).length > 100000) { setPreview(null); setError('Text must be at most 100 KB.'); return } setBusy(true); setError(''); setPreview(null)
        requestId.current ??= crypto.randomUUID()
        try { const value = await api(id ? `/admin/courses/${id}/import/preview` : '/admin/courses/import/preview', { method: 'POST', body: JSON.stringify({ text, import_id: requestId.current }) }); if (mounted.current) { setPreview(value); showPreview() } } catch (e) { if (mounted.current) setError(e.message) } finally { if (mounted.current) setBusy(false) }
    }
    async function save() {
        if (busy || !preview || unavailable) return; setSaving(true); setBusy(true); setError(''); requestId.current ??= crypto.randomUUID()
        try { const result = await api(id ? `/admin/courses/${id}/import` : '/admin/courses/import', { method: 'POST', body: JSON.stringify({ text, import_id: requestId.current }) }); if (mounted.current) { showSuccessToast(id ? 'Units added to the draft course.' : 'Draft course imported.'); navigate(`/dashboard/admin/courses/${result.id}`) } } catch (e) { if (mounted.current) setError(e.message) } finally { if (mounted.current) { setBusy(false); setSaving(false) } }
    }
    return <section className="admin-authoring studio-section studio-page course-text-import editor-workspace">
        <Link className="text-link editor-back-link" to={back}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to {id ? 'course' : 'courses'}
        </Link>
        <header className="page-heading">
            <div>
                <h1>
                    {id ? 'Add units from text'
                        : 'Create a course from text'}
                </h1>
                <p>
                    {id ? `Append units to ${course?.title
                        || 'your draft course'}. Existing content stays in place.`
                        : 'Turn a structured outline into a draft course, complete with units, lessons, exercise sessions and questions.'}
                    Preview the result before saving.
                </p>
            </div>
        </header><p className="admin-notice">Use Unit → Lesson → Exercise → Question to define the hierarchy. Everything stays draft until you review and publish it. Older lesson-only files still import into an Imported lessons unit.</p>
        {loadError ? <p role="alert">{loadError}</p> : id && !course ? <FormPanelSkeleton fields={3} label="Loading course…" /> : unavailable ? <p role="alert">This course is published or archived. Create a draft copy before importing units.</p> : <>
            <div className="course-import-grid">
                <form ref={source} id="course-import-source" className="studio-progress-panel admin-form import-source" onSubmit={inspect} aria-busy={busy}>
                    <header className="import-card-header">
                        <h2>
                            <FileText size={21} /> Course structure
                        </h2>
                    </header>
                    <p>
                        Start with the template, then replace its sample content with your reviewed material.
                    </p>
                    <div className="import-tools">
                        <a className="text-link"
                            download={
                                id ? 'asignx-lessons-template.txt'
                                    : 'asignx-course-template.txt'
                            }
                            href={
                                `data:text/plain;charset=utf-8,${encodeURIComponent(template)}`
                            }>
                            <Download size={16} />
                            Download template
                        </a>
                        <a className="text-link" download="asignx-import-guide.md" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(courseFormatGuide)}`}>
                            <Download size={16} aria-hidden="true" /> Download format guide
                        </a>
                        <button type="button" className="text-link"
                            disabled={busy}
                            onClick={
                                () => {
                                    if (!text.trim()
                                        || window.confirm('Replace the current text with the example template?')) change(template)
                                }}>
                            Use example
                        </button></div>
                    <label>
                        Upload a text file
                        <input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={upload} disabled={busy} />
                    </label>

                    <label htmlFor="course-import-text">
                        Or paste your structure
                        <textarea id="course-import-text" className="import-textarea" rows={22}
                            spellCheck={false}
                            value={text}
                            onChange={
                                e => change(e.target.value)
                            }
                            disabled={busy}
                            aria-describedby="import-format-help" placeholder={
                                id ? 'Unit: Your unit title'
                                    : 'Course: Your course title'
                            } />
                    </label>

                    <p id="import-format-help" className="import-help">
                        Up to 100 KB, 25 units and 100 lessons per import. Use multiple_choice, true_false, matching, sequencing, camera or fingerspelling. Use * for a correct choice and - for other choices. Indent multiline content with two spaces. Download the guide for media and XP syntax.
                    </p>

                    <details>
                        <summary>
                            Sign labels and camera questions
                        </summary>
                        <p>
                            Signs: A, B links existing published signs. Target: A adds a camera target and links it automatically. Labels must match the sign library; the running recognition service must support camera targets. This importer creates lesson structure, not new signs or videos.
                        </p>
                    </details>
                    <div ref={sourceEnd} className="import-content-end" aria-hidden="true" />
                    <footer ref={sourceFooter} className={`import-card-footer${more.source ? ' has-more' : ''}`}>
                        <span className={`import-scroll-cue${more.source ? '' : ' is-hidden'}`} role="img" aria-label="More content below" aria-hidden={!more.source} title="More content below">
                            <ArrowDown size={20} aria-hidden="true" /></span>
                        <div className="import-card-actions">
                            <button className={`btn${preview ? ' import-preview-current' : ''}`}
                                type="submit" title={
                                    preview
                                        ? 'Preview is up to date. View the existing preview.'
                                        : undefined} disabled={busy || !text.trim()}>
                                {busy ? 'Working…' : 'Preview structure'}
                            </button>
                        </div>
                    </footer>
                </form>
                <section ref={previewCard} className="studio-progress-panel import-preview" aria-label="Import preview">
                    <header className="import-card-header">
                        <h2 ref={previewHeading} tabIndex={-1}>
                            Preview
                        </h2>
                    </header>
                    <button className="import-structure-toggle text-link" type="button" aria-expanded={structureOpen} aria-controls="course-import-outline"
                        onClick={
                            () => setStructureOpen(value => !value)
                        }>
                        {structureOpen ? 'Hide course structure' : 'Show course structure'}
                    </button>
                    <div id="course-import-outline"
                        className={
                            `import-preview-content${structureOpen
                                ? ' is-open'
                                : ''}`
                        }>
                        {preview ? <>
                            {preview.cover && <div className="import-cover-preview"><CourseCover course={{...preview.cover,title:preview.title}} /></div>}
                            <h3>
                                {preview.title}
                            </h3>
                            {preview.description &&
                                <MarkdownContent className="import-description">{preview.description}</MarkdownContent>
                            }
                            <p className="import-summary">
                                {preview.counts.units} units | {preview.counts.lessons} lessons | {preview.counts.exercises} exercises | {preview.counts.questions} questions | {preview.counts.xp} XP budget
                            </p>
                            <CourseImportOutline units={preview.units} />
                            <p className="admin-notice">
                                Everything is saved as a draft. Review the content and graphic in the course editor before publishing.
                            </p>

                        </> :
                            <div className="import-preview-empty">
                                <FileText size={36} aria-hidden="true" />
                                <h3>
                                    Your course hierarchy will appear here
                                </h3>
                                <p>
                                    Preview checks the structure, choices and sign labels without creating any records.
                                </p>
                            </div>
                        }
                        <div ref={previewEnd} className="import-content-end" aria-hidden="true" />
                    </div>
                    <footer ref={previewFooter} className={
                        `import-card-footer${more.preview
                            ? ' has-more'
                            : ''
                        }`
                    }>
                        <div className="import-preview-return">
                            {showBackToTop &&
                                <button className="import-back-to-top" type="button" onClick={backToTop} aria-label="Back to preview top" title="Back to preview top">
                                    <ArrowUp size={21} aria-hidden="true" />
                                </button>
                            }
                        </div>
                        <span className={`import-scroll-cue${more.preview ? '' : ' is-hidden'}`} role="img" aria-label="More content below" aria-hidden={!more.preview} title="More content below">
                            <ArrowDown size={20} aria-hidden="true" />
                        </span>
                        <div className="import-card-actions">
                            <Link className="text-link" to={back}>Cancel</Link>
                            <button className="btn" type="button" onClick={save} disabled={busy || !preview}>
                                {saving ? 'Saving draft…' : id ? 'Add units to draft' : 'Create draft course'}
                            </button>
                        </div>
                    </footer>
                </section>
            </div>

            {error &&
                <div ref={errorPanel} tabIndex={-1} className="admin-notice import-error" role="alert">
                    <p>
                        {error}
                    </p>
                    <p>
                        Correct the text and preview again. If a save response was interrupted,
                        <Link className="text-link" to={back}>
                            check {id ? 'the course' : 'your course list'}
                        </Link>
                        before starting a new import.
                    </p>
                </div>
            }
        </>}
    </section>
}
