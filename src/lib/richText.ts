import type { JSONContent } from '@tiptap/react'

const FORMAT = 'eljin-rich-text-v1'
const nodes = new Set(['doc', 'paragraph', 'text', 'heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'hardBreak', 'horizontalRule', 'codeBlock'])

export function serializeRichText(document: JSONContent): string {
  return JSON.stringify({ format: FORMAT, document })
}

/** Accept the editor's document structure, never arbitrary HTML or executable attributes. */
export function parseRichText(value: string): JSONContent | null {
  if (!value.startsWith('{')) return null
  try {
    const parsed = JSON.parse(value)
    let count = 0
    const valid = (node: unknown, depth = 0): node is JSONContent => {
      if (!node || typeof node !== 'object' || depth > 32 || ++count > 5000) return false
      const item = node as JSONContent
      return typeof item.type === 'string' && nodes.has(item.type)
        && (item.text === undefined || typeof item.text === 'string')
        && (item.content === undefined || (Array.isArray(item.content) && item.content.every((child) => valid(child, depth + 1))))
        && (item.marks === undefined || (Array.isArray(item.marks) && item.marks.every((mark) => mark && typeof mark.type === 'string')))
    }
    return parsed?.format === FORMAT && parsed.document?.type === 'doc' && valid(parsed.document) ? parsed.document : null
  } catch {
    return null
  }
}

export function richTextToText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return '\n'
  return (node.content ?? []).map(richTextToText).join(['doc', 'bulletList', 'orderedList', 'listItem'].includes(node.type ?? '') ? '\n' : '')
}
