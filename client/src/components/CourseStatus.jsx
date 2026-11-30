import { Archive, CheckCircle2, FilePenLine } from 'lucide-react'

export default function CourseStatus({ course, compact = false }) {
    const key = course.is_archived ? 'archived' : course.is_published ? 'published' : 'draft'
    const label = { draft: 'Draft', published: 'Published', archived: 'Archived' }[key]
    const Icon = { draft: FilePenLine, published: CheckCircle2, archived: Archive }[key]
    return <span className={`course-status-tag status-${key}${compact ? ' is-compact' : ''}`} title={label} role={compact ? 'img' : undefined} aria-label={compact ? label : undefined}>
        <Icon size={15} aria-hidden="true" />
        {!compact && label}
    </span>
}
