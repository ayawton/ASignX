import { Children, useId } from 'react'
import SignPicker from './SignPicker'

export default function CustomSelect({ children, value, onChange, name, id, disabled, className, currentValue, ...attributes }) {
    const generatedId = useId()
    const options = Children.toArray(children).filter(child => child?.type === 'option').map(child => ({
        id: String(child.props.value ?? child.props.children), gloss: child.props.children, disabled: child.props.disabled,
        isCurrent: currentValue != null && String(child.props.value ?? child.props.children) === String(currentValue),
    }))
    return <div className={className ? `custom-select ${className}` : 'custom-select'}>
        <SignPicker {...attributes} id={id || generatedId} signs={options} value={String(value ?? '')} disabled={disabled}
            searchable={false} previews={false} placeholder="Choose an option"
            onChange={next => onChange?.({ target: { value: next, name }, currentTarget: { value: next, name } })} />
        {name && <input type="hidden" name={name} value={value ?? ''} disabled={disabled} />}
    </div>
}
