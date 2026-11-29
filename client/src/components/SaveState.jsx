import { CheckCircle2, Pencil, CircleDashed } from 'lucide-react'

export default function SaveState({ status }) {
    const label = { saved: 'Saved', dirty: 'Unsaved changes', new: 'Not saved yet' }[status]
    const Icon = { saved: CheckCircle2, dirty: Pencil, new: CircleDashed }[status]
    return <span className={`save-state is-${status}`} title={label} role="status" aria-label={label}><Icon size={15} aria-hidden="true" /><span>{label}</span></span>
}
