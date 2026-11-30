import Markdown, { defaultUrlTransform } from 'react-markdown'

export default function MarkdownContent({ children, className = '' }) {
    return <div className={`markdown-content ${className}`.trim()}><Markdown skipHtml disallowedElements={['img']}
        urlTransform={url => defaultUrlTransform(url)}
        components={{a:({href,children})=><a href={href} rel="noopener noreferrer">{children}</a>}}>
        {children || ''}
    </Markdown></div>
}
