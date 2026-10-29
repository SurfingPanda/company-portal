import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Italic, Underline, Strikethrough, List, ListOrdered, Quote, Undo2, Redo2, RemoveFormatting, Minus } from 'lucide-react'
import { parseRichText, serializeRichText } from '@/lib/richText'
import { cn } from '@/lib/utils'

interface Props {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  error?: boolean
  describedBy?: string
  label?: string
  placeholder?: string
  required?: boolean
  maxLength?: number
}

export function RichTextEditor({ id, value, onChange, disabled, error, describedBy, label = 'Full announcement', placeholder = 'Share the details, important dates, and any actions employees need to take...', required = true, maxLength = 20000 }: Props) {
  const validityRef = useRef<HTMLTextAreaElement>(null)
  const [requiredError, setRequiredError] = useState(false)
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: false })],
    immediatelyRender: false,
    content: parseRichText(value) ?? '',
    editorProps: {
      attributes: {
        id, role: 'textbox', 'aria-label': label, 'aria-multiline': 'true', 'aria-required': String(required),
        class: 'min-h-80 max-h-[640px] overflow-y-auto break-words px-4 py-4 text-[0.9375rem] leading-7 outline-none [&_p]:my-3 [&_p:first-child]:mt-0 [&_h2]:my-4 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:my-3 [&_h3]:font-serif [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li>p]:my-1 [&_blockquote]:border-l-4 [&_blockquote]:border-primary/30 [&_blockquote]:pl-4 [&_blockquote]:italic [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-3 [&_code]:font-mono [&_code]:text-sm [&_hr]:my-6',
      },
    },
    onUpdate: ({ editor: current }) => {
      const empty = !current.getText().trim()
      onChange(empty ? '' : serializeRichText(current.getJSON()))
      if (!empty) setRequiredError(false)
    },
  })
  const state = useEditorState({ editor, selector: ({ editor: current }) => ({
    bold: current?.isActive('bold'), italic: current?.isActive('italic'), underline: current?.isActive('underline'), strike: current?.isActive('strike'),
    bullets: current?.isActive('bulletList'), ordered: current?.isActive('orderedList'), quote: current?.isActive('blockquote'),
    heading: current?.isActive('heading', { level: 2 }) ? '2' : current?.isActive('heading', { level: 3 }) ? '3' : 'paragraph',
    undo: current?.can().undo(), redo: current?.can().redo(),
    characters: current?.getText().trim().length ?? 0,
    words: current?.getText().trim().split(/\s+/).filter(Boolean).length ?? 0,
  }) })

  useEffect(() => {
    editor?.setEditable(!disabled)
    editor?.view.dom.setAttribute('aria-invalid', String(Boolean(error || requiredError)))
    if (describedBy) editor?.view.dom.setAttribute('aria-describedby', describedBy)
    else editor?.view.dom.removeAttribute('aria-describedby')
  }, [editor, disabled, error, requiredError, describedBy])

  useEffect(() => {
    validityRef.current?.setCustomValidity(value.length > maxLength ? `${label} is too long. Shorten the content or remove some formatting.` : '')
  }, [value, maxLength, label])

  const button = (label: string, icon: ReactNode, action: () => void, active?: boolean, unavailable = false) => (
    <button key={label} type="button" title={label} aria-label={label} aria-pressed={active} disabled={!editor || disabled || unavailable}
      onMouseDown={(event) => event.preventDefault()} onClick={action}
      className={cn('flex size-9 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-30', active && 'bg-primary/10 text-primary')}>
      {icon}
    </button>
  )
  const separator = <span aria-hidden="true" className="mx-1 h-6 border-l" />

  return (
    <div>
      <div className={cn('overflow-hidden rounded-md border bg-white shadow-xs transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30', (error || requiredError) && 'border-destructive', disabled && 'opacity-60')}>
        <div role="group" aria-label="Text formatting" className="flex flex-wrap items-center gap-0.5 border-b bg-muted/30 px-2 py-2">
          <select aria-label="Text style" disabled={!editor || disabled} value={state?.heading ?? 'paragraph'} onChange={(event) => {
            if (event.target.value === 'paragraph') editor?.chain().focus().setParagraph().run()
            else editor?.chain().focus().setHeading({ level: Number(event.target.value) as 2 | 3 }).run()
          }} className="mr-1 h-9 rounded border border-input bg-white px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="paragraph">Paragraph</option><option value="2">Heading</option><option value="3">Subheading</option>
          </select>
          {button('Bold', <Bold className="size-4" />, () => { editor?.chain().focus().toggleBold().run() }, state?.bold)}
          {button('Italic', <Italic className="size-4" />, () => { editor?.chain().focus().toggleItalic().run() }, state?.italic)}
          {button('Underline', <Underline className="size-4" />, () => { editor?.chain().focus().toggleUnderline().run() }, state?.underline)}
          {button('Strikethrough', <Strikethrough className="size-4" />, () => { editor?.chain().focus().toggleStrike().run() }, state?.strike)}
          {separator}
          {button('Bullet list', <List className="size-4" />, () => { editor?.chain().focus().toggleBulletList().run() }, state?.bullets)}
          {button('Numbered list', <ListOrdered className="size-4" />, () => { editor?.chain().focus().toggleOrderedList().run() }, state?.ordered)}
          {button('Quote', <Quote className="size-4" />, () => { editor?.chain().focus().toggleBlockquote().run() }, state?.quote)}
          {button('Divider', <Minus className="size-4" />, () => { editor?.chain().focus().setHorizontalRule().run() })}
          {separator}
          {button('Clear formatting', <RemoveFormatting className="size-4" />, () => { editor?.chain().focus().unsetAllMarks().clearNodes().run() })}
          {button('Undo', <Undo2 className="size-4" />, () => { editor?.chain().focus().undo().run() }, undefined, !state?.undo)}
          {button('Redo', <Redo2 className="size-4" />, () => { editor?.chain().focus().redo().run() }, undefined, !state?.redo)}
        </div>
        <div className="relative">
          {!state?.characters && <p aria-hidden="true" className="pointer-events-none absolute left-4 right-4 top-4 text-[0.9375rem] leading-7 text-muted-foreground">{placeholder}</p>}
          <EditorContent editor={editor} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/15 px-4 py-2 text-xs text-muted-foreground"><span>Ctrl+B bold · Ctrl+I italic · Ctrl+Z undo</span><span className="tabular-nums">{state?.words ?? 0} words · {state?.characters ?? 0} characters</span></div>
      </div>
      <textarea ref={validityRef} className="sr-only" aria-label={`${label} validation`} tabIndex={-1} required={required} value={value} disabled={disabled} onChange={() => undefined} onInvalid={(event) => { event.preventDefault(); setRequiredError(true); editor?.commands.focus() }} />
      {requiredError && <p role="alert" className="mt-2 text-sm text-destructive">{value.length > maxLength ? `${label} is too long. Shorten the content or remove some formatting.` : `Please write the ${label.toLowerCase()}.`}</p>}
    </div>
  )
}
