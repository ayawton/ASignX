import AppDialog from '../components/AppDialog'
import { useEffect, useRef, useState } from 'react'
import { api } from '../auth'
import { Link } from 'react-router-dom'
import { Pencil, FilePenLine, CheckCircle2, Archive, BookOpen, Trash2 } from 'lucide-react'
import CourseCard from '../components/CourseCard'
import CourseStatus from '../components/CourseStatus'
import { CourseGridSkeleton } from '../components/Skeleton'
import './Admin.css'

function CourseCollection({ title, courses, onDelete, deleting, archived = false }) {
    return <section className="admin-course-collection" aria-label={title}>
        <div className="admin-collection-heading">
            <h2>
                {title}
            </h2>
            <span>
                {courses.length} {courses.length === 1 ? 'course' : 'courses'}
            </span>
        </div>
        {!archived &&
            <div className="course-status-legend" aria-label="Course status legend">
                <span>
                    <FilePenLine size={14} aria-hidden="true" />
                    Draft
                </span>
                <span>
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Published
                </span>
                <span>
                    <Archive size={14} aria-hidden="true" />
                    Archived
                </span>
            </div>
        }

        {archived &&
            <p className="admin-collection-description">
                Hidden from learners. Open a course to restore it or create a draft copy.
            </p>
        }

        {courses.length ?
            <div className="studio-course-grid">

                {courses.map(course =>
                    <CourseCard course={course} key={course.id}
                        titleAction={<CourseStatus course={course} />}>

                        <div className="admin-course-footer">
                            <div className="admin-actions">
                                <Link className="btn btn-secondary" to={`/dashboard/admin/courses/${course.id}`}>
                                    <BookOpen size={15} aria-hidden="true" />
                                    {course.is_published || course.is_archived ? 'View content' : 'Manage content'}
                                </Link>
                            </div>
                            <div className="course-card-management-actions">
                                <Link className="course-card-edit" to={`/dashboard/admin/courses/${course.id}/edit`} aria-label={`Edit details and graphic for ${course.title}`} title="Edit details and graphic"><Pencil size={18} aria-hidden="true" /></Link>
                                <button type="button" className="danger-icon-button" disabled={deleting} aria-label={`Delete ${course.title}`} title="Delete course" onClick={() => onDelete(course)}><Trash2 size={18} aria-hidden="true" /></button>
                            </div>
                        </div>
                    </CourseCard>)
                }
            </div> :
            <p>
                No current courses. Create a draft course to get started.
            </p>
        }
    </section>
}
export default function AdminCourses() {
    const [courses, setCourses] = useState(null), [error, setError] = useState(''), [retry, setRetry] = useState(0)
    useEffect(() => { let active = true; api('/admin/courses').then(rows => { if (active) { setCourses(rows); setError('') } }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [retry])
    const [deleteTarget, setDeleteTarget] = useState(null), [deleting, setDeleting] = useState(false), [deleteError, setDeleteError] = useState(''), [message, setMessage] = useState('')
    const heading = useRef(null)
    async function deleteCourse() {
        if (deleting || !deleteTarget) return
        setDeleting(true); setDeleteError('')
        try {
            await api('/admin/courses/' + deleteTarget.id, { method: 'DELETE', silentErrorDialog: true })
            setCourses(rows => rows.filter(row => row.id !== deleteTarget.id))
            setMessage('Course deleted. Its content and dependent learner records were removed.')
            setDeleteTarget(null); requestAnimationFrame(() => heading.current?.focus())
        } catch (failure) { setDeleteError(failure.message) }
        finally { setDeleting(false) }
    }
    function reviewDelete(course) { setDeleteError(''); setDeleteTarget(course) }
    const current = courses?.filter(course => !course.is_archived) || []
    const archived = courses?.filter(course => course.is_archived) || []
    return <section className="admin-course-list studio-section studio-page">
        <header className="page-heading">
            <div>
                <h1 ref={heading} tabIndex={-1}>
                    Manage courses
                </h1>
                <p>
                    Organize lessons and publish courses for your learners.
                </p>
            </div>
            <div className="admin-actions import-entry-actions">
                <Link className="btn btn-secondary" to="/dashboard/admin/courses/import">
                    Import from text
                </Link>
                <Link className="btn" to="/dashboard/admin/courses/new">
                    Create a draft course
                </Link>
            </div>
        </header>
        {message && <p role="status">{message}</p>}
        {deleteTarget && <AppDialog title="Delete this course?" confirmLabel="Delete course" danger busy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={deleteCourse}>
            <p><strong>{deleteTarget.title}</strong></p>
            <p>This permanently deletes its lessons, questions, enrollments, progress, attempts, XP awards and related practice questions. Affected mixed-course practice rounds become unavailable; their other questions are retained.</p>
            <p>This cannot be undone. Accounts, shared signs and videos remain.</p>
            {deleteError && <p className="field-error" role="alert">{deleteError}</p>}
        </AppDialog>}
        {error ?
            <div role="alert">
                <p>
                    {error}
                </p>
                <button className="btn" onClick={() => setRetry(v => v + 1)}>
                    Try again
                </button>
            </div> :
            !courses ?
                <CourseGridSkeleton count={3} className="studio-course-grid" label="Loading courses…" /> : courses.length ?
                    <>
                        <CourseCollection title="Current courses" courses={current} onDelete={reviewDelete} deleting={deleting} />
                        {
                            archived.length > 0 &&
                            <CourseCollection title="Archived courses" courses={archived} onDelete={reviewDelete} deleting={deleting} archived />
                        }
                    </> :
                    <div className="studio-empty">
                        <h2>
                            No courses yet.
                        </h2>
                        <p>
                            Create a draft course to get started.
                        </p>
                    </div>
        }
    </section>
}
