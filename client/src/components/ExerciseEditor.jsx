import CustomSelect from './CustomSelect'
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Trash2, Plus, ListChecks, CircleCheck, Camera, SpellCheck, ArrowUp, ArrowDown } from 'lucide-react'
import AppDialog from './AppDialog'
import SignPreview from './SignPreview'
import { QuestionPreviewButton } from './QuestionPreview'
import SignPicker from './SignPicker'
import SaveState from './SaveState'

const types = { choice: 'Multiple choice', boolean: 'True / false', recognition: 'Sign with camera', fingerspelling: 'Fingerspell a word' }
const typeIcons = { choice: ListChecks, boolean: CircleCheck, recognition: Camera, fingerspelling: SpellCheck }
const required = <span className="field-required" role="img" aria-label="Required">*</span>

export default function ExerciseEditor({
    question: q,
    savedQuestion,
    index, signs,
    lessonSignIds = [],
    supported,
    recognitionError,
    errors = {},
    expanded,
    onExpandedChange,
    disabled = false,
    active = true,
    onChange,
    onRemove,
    onMove,
    canMoveUp = false,
    canMoveDown = false,
    focusOnAdd = false
}) {
    const [localOpen, setLocalOpen] = useState(true)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [choiceToDelete, setChoiceToDelete] = useState(null)
    const [videoOpen, setVideoOpen] = useState(false)
    const typeDrafts = useRef({})
    const removedVideos = useRef({})
    const card = useRef(null)
    const restoreCardFocus = useRef(false)
    useEffect(() => { if (focusOnAdd) card.current?.focus() }, [focusOnAdd])
    useEffect(() => {
        if (!restoreCardFocus.current || choiceToDelete !== null) return
        restoreCardFocus.current = false
        card.current?.focus({ preventScroll: true })
    }, [q.options, choiceToDelete, index])
    const status = !q.id ? 'new' : savedQuestion && JSON.stringify(q) !== JSON.stringify(savedQuestion) ? 'dirty' : 'saved'
    const removeChoice = choice => { restoreCardFocus.current = true; onChange({ options: q.options.filter((_, i) => i !== choice) }) }
    const panelId = useId()
    const open = expanded ?? localOpen
    const summary = (q.prompt || '').trim().replace(/\s+/g, ' ')
    const errorKey = name => `exercises.${index}.${name}`
    const hasErrors = Object.keys(errors).some(key => key === `exercises.${index}` || key.startsWith(`exercises.${index}.`))
    const invalid = name => ({ id: `exercise-${index}-${name}`, 'aria-invalid': Boolean(errors[errorKey(name)]), 'aria-describedby': errors[errorKey(name)] ? `exercise-error-${index}-${name}` : undefined })
    const fieldError = name => errors[errorKey(name)] && <span className="field-error" id={`exercise-error-${index}-${name}`}>{errors[errorKey(name)]}</span>
    const type = ['watch_choice', 'video_choice'].includes(q.answer_type) ? 'choice' : q.answer_type || 'choice', camera = ['recognition', 'fingerspelling'].includes(type)
    const TypeIcon = typeIcons[type] || ListChecks
    const videos = signs.filter(sign => sign.is_published)
    const option = (choice, change) => onChange({ options: q.options.map((o, i) => i === choice ? { ...o, ...change } : o) })
    const media = signs.find(s => s.id === q.sign_id)
    function addQuestionVideo() {
        const previous = removedVideos.current[type]
        if (previous && videos.some(sign => sign.id === previous)) onChange({ sign_id: previous })
        setVideoOpen(true)
    }

    function removeQuestionVideo() {
        if (q.sign_id) removedVideos.current[type] = q.sign_id
        onChange({ sign_id: null }); setVideoOpen(false)
    }

    function applyType(next) {
        typeDrafts.current[type] = structuredClone({ sign_id: q.sign_id ?? null, target_word: q.target_word ?? null, options: q.options })
        const defaults = { sign_id: null, target_word: null, options: ['recognition', 'fingerspelling'].includes(next) ? [] : next === 'boolean' ? [{ option_text: 'True', is_correct: true }, { option_text: 'False', is_correct: false }] : [{ option_text: '', is_correct: true }, { option_text: '', is_correct: false }] }
        onChange({ answer_type: next, ...structuredClone(typeDrafts.current[next] ?? defaults) })
    }

    return <section ref={card} data-deleting={confirmDelete || undefined} data-invalid={hasErrors || undefined} className="exercise-editor-disclosure" tabIndex={-1} aria-labelledby={`${panelId}-toggle`} onClick={event => {
        if (event.defaultPrevented) return
        const control = event.target.closest('button,input,select,textarea,label,a,video,audio,summary,[contenteditable],[tabindex],[role="button"],[role="combobox"],[popover],dialog')
        if (control && control !== event.currentTarget) return
        event.currentTarget.focus({ preventScroll: true })
    }}>
        {choiceToDelete !== null &&
            <AppDialog title="Delete saved choice?" confirmLabel="Remove choice" danger
                onCancel={() => setChoiceToDelete(null)}
                onConfirm={() => { removeChoice(choiceToDelete); setChoiceToDelete(null) }}>
                <p>
                    This choice is saved in the database. Its removal is applied only when you save the lesson.
                </p>
            </AppDialog>
        }
        {confirmDelete &&
            <AppDialog title="Delete question?" confirmLabel="Delete question" danger
                onCancel={() => setConfirmDelete(false)}
                onConfirm={() => { setConfirmDelete(false); onRemove() }}>
                <p>
                    This question is saved in the database. Its removal is applied only when you save the lesson.
                </p>
            </AppDialog>
        }
        <div className="exercise-question-header">
            <h4 className="exercise-question-heading">
                <button id={`${panelId}-toggle`} className="exercise-question-toggle" type="button" aria-expanded={open}
                    aria-controls={panelId} title={summary || 'New question'}
                    onClick={() => onExpandedChange ? onExpandedChange(!open) : setLocalOpen(!open)}>
                    {open
                        ? <ChevronDown size={18} aria-hidden="true" />
                        : <ChevronRight size={18} aria-hidden="true" />
                    }
                    <span className="exercise-question-copy">
                        <span className="exercise-question-title">
                            <span>
                                Question {index + 1}
                            </span>
                            <span className="exercise-type-tag" title={types[type] || types.choice} aria-label={types[type] || types.choice}>
                                <TypeIcon size={14} aria-hidden="true" />
                                <span aria-hidden="true">
                                    {types[type] || types.choice}
                                </span>
                            </span>
                        </span>
                        <span className="exercise-question-summary">
                            {summary ? summary.slice(0, 90) + (summary.length > 90 ? '…' : '') : 'New question'}
                        </span>
                    </span>
                </button>
            </h4>
            <SaveState status={hasErrors ? 'error' : status} />
            {!disabled &&
                onMove && <>
                    <button type="button" className="reorder-icon-button" disabled={!canMoveUp}
                        aria-label={`Move question ${index + 1} up`}
                        title="Move question up"
                        onClick={() => { restoreCardFocus.current = true; onMove(-1) }}>
                        <ArrowUp size={17} aria-hidden="true" />
                    </button>
                    <button type="button" className="reorder-icon-button" disabled={!canMoveDown}
                        aria-label={`Move question ${index + 1} down`}
                        title="Move question down"
                        onClick={() => { restoreCardFocus.current = true; onMove(1) }}>
                        <ArrowDown size={17} aria-hidden="true" />
                    </button>
                </>
            }

            {active && !hasErrors &&
                <QuestionPreviewButton question={q} signs={signs} />
            }

            {!disabled &&
                <button className="danger-icon-button question-delete-button" type="button"
                    aria-label={`Delete question ${index + 1}`}
                    title="Delete question"
                    onClick={() => q.id ? setConfirmDelete(true) : onRemove()}>
                    <Trash2 size={18} aria-hidden="true" />
                </button>
            }
        </div>
        <fieldset id={panelId} className="exercise-question-body" hidden={!open} aria-labelledby={`${panelId}-toggle`}>
            <label>
                <span>
                    Question text {required}
                </span>
                <input {...invalid('prompt')} disabled={disabled} required maxLength={1000} value={q.prompt}
                    onChange={e => onChange({ prompt: e.target.value })} />
                {fieldError('prompt')}
            </label>
            <div className="exercise-answer-toolbar">
                <label>
                    <span>
                        Answer type {required}
                    </span>
                    <CustomSelect disabled={disabled}
                        currentValue={savedQuestion
                            ? (
                                ['watch_choice', 'video_choice'].includes(savedQuestion.answer_type)
                                    ? 'choice'
                                    : savedQuestion.answer_type || 'choice'
                            )
                            : undefined
                        } value={type}
                        onChange={event => { const next = event.target.value; if (next !== type) applyType(next) }}>

                        {Object.entries(types).map(([key, label]) =>
                            <option key={key} value={key}>{label}
                            </option>)
                        }
                    </CustomSelect>
                </label>
                {!camera &&
                    <label>
                        <span>
                            Correct answer {required}
                        </span>
                        <CustomSelect {...invalid('options')} disabled={disabled} required
                            value={
                                q.options.some(o => o.is_correct)
                                    ? String(q.options.findIndex(o => o.is_correct))
                                    : ''
                            }
                            onChange={e => onChange({ options: q.options.map((o, i) => ({ ...o, is_correct: String(i) === e.target.value })) })}>
                            <option value="">
                                Choose an answer
                            </option>
                            {q.options.map((o, i) =>
                                <option key={i} value={String(i)}>{type === 'boolean' ? o.option_text : `Choice ${String.fromCharCode(65 + i)}`}
                                </option>)
                            }
                        </CustomSelect>
                        {fieldError('options')}
                    </label>
                }

                {!camera && type !== 'boolean' &&
                    <button type="button" className="btn btn-secondary" disabled={disabled || q.options.length >= 6}
                        onClick={() => {
                            if (q.options.length === 5) restoreCardFocus.current = true;
                            onChange({ options: [...q.options, { option_text: '', is_correct: false }] })
                        }}>

                        <Plus size={17} aria-hidden="true" />
                        Add choice
                    </button>
                }
            </div>
            {type === 'fingerspelling' &&
                <>
                    <label>
                        <span>
                            Target word {required}
                        </span>

                        <input {...invalid('target_word')} disabled={disabled} required maxLength={20} pattern="[A-IK-Y]{1,20}"
                            value={q.target_word || ''}
                            onChange={e => onChange({ target_word: e.target.value.toUpperCase() })} />

                        {fieldError('target_word')}
                    </label>
                    <p>
                        Use 1-20 letters, without spaces, J or Z. Every letter must be supported by the running model. Repeated letters require lowering the hand briefly.
                    </p>
                </>
            }

            {!camera && !q.sign_id && !videoOpen && !errors[errorKey('sign_id')] && !disabled &&
                <button type="button" className="text-link question-video-action" aria-expanded="false"
                    aria-controls={`${panelId}-video`} onClick={addQuestionVideo}>
                    Add question video
                </button>
            }

            {type !== 'fingerspelling' && (camera || q.sign_id || videoOpen || errors[errorKey('sign_id')]) &&
                <div id={`${panelId}-video`} className="exercise-media-field">
                    <label htmlFor={`exercise-${index}-sign_id`}>
                        <span>
                            {type === 'recognition' ? 'Target sign' : 'Question video (optional)'} {type === 'recognition' && required}
                        </span>
                    </label>

                    <SignPreview sign={media} enabled={open && active}>
                        <SignPicker {...invalid('sign_id')} disabled={disabled} required={type === 'recognition'} value={q.sign_id || ''}
                            onChange={id => onChange({ sign_id: id })}
                            allowClear={!camera}
                            placeholder={camera ? 'Choose a lesson sign' : 'Text only'}
                            signs={type === 'recognition'
                                ? signs.filter(s => s.is_published && lessonSignIds.includes(s.id) && supported?.includes(s.gloss))
                                : videos} />
                    </SignPreview>

                    {fieldError('sign_id')}
                </div>
            }

            {!camera && !disabled && (q.sign_id || videoOpen || errors[errorKey('sign_id')]) &&
                    <button type="button" className="text-link question-video-action" onClick={removeQuestionVideo}>
                        Remove question video
                    </button>
            }

            {camera &&
                <p>
                    {recognitionError || 'Camera targets are checked against the running model when saving.'}
                </p>
            }

            {!camera && type !== 'boolean' && q.options.map((o, choice) =>
                <div className="exercise-choice-row" key={choice}>
                    <label className="exercise-choice-format">
                        <span>
                            Format
                        </span>
                        <CustomSelect disabled={disabled} aria-label={`Choice ${choice + 1} format`} value={o.sign_id != null || q.answer_type === 'video_choice' ? 'video' : 'text'} onChange={e => option(choice, e.target.value === 'video' ? { sign_id: videos[0]?.id || '', option_text: `Video ${choice + 1}` } : { sign_id: null, option_text: '' })}>
                            <option value="text">
                                Text
                            </option>
                            <option value="video">
                                Video
                            </option>
                        </CustomSelect>
                    </label>

                    {o.sign_id != null || q.answer_type === 'video_choice' ?
                        <div className="exercise-media-field">
                            <label htmlFor={`exercise-${index}-options.${choice}.sign_id`}>
                                <span>
                                    Choice {choice + 1} sign {required}
                                </span>
                            </label>
                            <SignPreview sign={signs.find(s => s.id === o.sign_id)} enabled={open && active}>
                                <SignPicker {...invalid(`options.${choice}.sign_id`)} required disabled={disabled} value={o.sign_id || ''} signs={videos} onChange={id => option(choice, { sign_id: id, option_text: `Video ${choice + 1}` })} />
                            </SignPreview>
                            {fieldError(`options.${choice}.sign_id`)}
                        </div>
                        : <label>
                            <span>
                                Choice {choice + 1} {required}
                            </span>
                            <input {...invalid(`options.${choice}.option_text`)} disabled={disabled} required maxLength={500} value={o.option_text} onChange={e => option(choice, { option_text: e.target.value })} />{fieldError(`options.${choice}.option_text`)}
                        </label>
                    }

                    {!disabled &&
                        <button className="danger-icon-button" type="button" disabled={q.options.length <= 2} aria-label={`Delete choice ${choice + 1}`} title={q.options.length <= 2 ? 'Keep at least two choices' : 'Delete choice'} onClick={() => o.id ? setChoiceToDelete(choice) : removeChoice(choice)}>
                            <Trash2 size={18} aria-hidden="true" />
                        </button>
                    }
                </div>)
            }
        </fieldset>
    </section>
}
