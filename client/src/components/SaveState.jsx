import { CheckCircle2, Pencil, CircleDashed, CircleAlert } from 'lucide-react'

export default function SaveState({ status }) {
    const label = { saved: 'Saved', dirty: 'Unsaved changes', new: 'Not saved yet', error: 'Has errors' }[status]
    const Icon = { saved: CheckCircle2, dirty: Pencil, new: CircleDashed, error: CircleAlert }[status]
    return <span className={`save-state is-${status}`} title={label} role="status" aria-label={label}><Icon size={15} aria-hidden="true" /><span>{label}</span></span>
}
