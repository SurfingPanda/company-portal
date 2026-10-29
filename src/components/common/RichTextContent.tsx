import type { ReactNode } from 'react'
import type { JSONContent } from '@tiptap/react'

/** Whitelisted React elements preserve formatting without injecting stored HTML. */
export function RichTextContent({ document }: { document: JSONContent }) {
  const render = (node: JSONContent, key: number): ReactNode => {
    const children = (node.content ?? []).map(render)
    if (node.type === 'text') {
      let text: ReactNode = node.text ?? ''
      for (const [index, mark] of (node.marks ?? []).entries()) {
        if (mark.type === 'bold') text = <strong key={index}>{text}</strong>
        if (mark.type === 'italic') text = <em key={index}>{text}</em>
        if (mark.type === 'underline') text = <u key={index}>{text}</u>
        if (mark.type === 'strike') text = <s key={index}>{text}</s>
        if (mark.type === 'code') text = <code key={index} className="rounded bg-muted px-1 font-mono text-sm">{text}</code>
      }
      return <span key={key}>{text}</span>
    }
    switch (node.type) {
      case 'doc': return <div key={key} className="space-y-4">{children}</div>
      case 'heading': return node.attrs?.level === 3 ? <h3 key={key} className="font-serif text-lg font-semibold text-primary">{children}</h3> : <h2 key={key} className="font-serif text-xl font-semibold text-primary">{children}</h2>
      case 'bulletList': return <ul key={key} className="list-disc space-y-1.5 pl-6">{children}</ul>
      case 'orderedList': return <ol key={key} start={Number.isInteger(node.attrs?.start) ? node.attrs?.start : 1} className="list-decimal space-y-1.5 pl-6">{children}</ol>
      case 'listItem': return <li key={key} className="space-y-1">{children}</li>
      case 'blockquote': return <blockquote key={key} className="space-y-3 border-l-4 border-primary/30 pl-4 italic text-muted-foreground">{children}</blockquote>
      case 'codeBlock': return <pre key={key} className="overflow-x-auto rounded-md bg-muted p-4 font-mono text-sm"><code>{children}</code></pre>
      case 'hardBreak': return <br key={key} />
      case 'horizontalRule': return <hr key={key} className="my-6" />
      default: return <p key={key} className="min-h-6 whitespace-pre-wrap">{children}</p>
    }
  }
  return <div className="break-words">{render(document, 0)}</div>
}
