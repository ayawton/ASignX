import Markdown from 'react-markdown'
import { safeMarkdownUrl } from '../data/markdownPolicy'

const inlineElements = ['strong', 'em', 'code', 'br']
const promptElements = [...inlineElements, 'p', 'ul', 'ol', 'li', 'blockquote']
const documentElements = [...promptElements, 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'hr']

export default function MarkdownContent({ children, className = '', variant = 'document', id }) {
    const inline = variant === 'inline'
    const Container = inline ? 'span' : 'div'
    return <Container id={id} className={`markdown-content markdown-${variant} ${className}`.trim()}><Markdown skipHtml
        allowedElements={inline ? inlineElements : variant === 'prompt' ? promptElements : documentElements}
        unwrapDisallowed urlTransform={safeMarkdownUrl}
        components={{a:({href,children})=>href ? <a href={href} rel="noopener noreferrer">{children}</a> : <span>{children}</span>}}>
        {children || ''}
    </Markdown></Container>
}
