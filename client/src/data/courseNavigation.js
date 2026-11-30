export function courseDetailsBack(id, search) {
    return id && new URLSearchParams(search).get('from') === 'lessons'
        ? { to: `/dashboard/admin/courses/${encodeURIComponent(id)}`, label: 'Back to course lessons' }
        : { to: '/dashboard/admin/courses', label: 'Back to courses' }
}
