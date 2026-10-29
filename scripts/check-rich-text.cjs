const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

function load(file) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const context = { exports: {}, require }
  runInNewContext(code, context)
  return context.exports
}

const { parseRichText, serializeRichText, richTextToText } = load('src/lib/richText.ts')
const { RichTextContent } = load('src/components/common/RichTextContent.tsx')
const document = {
  type: 'doc', content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Team update' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Please read', marks: [{ type: 'bold' }, { type: 'underline' }] }] },
    { type: 'orderedList', attrs: { start: 2 }, content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Take action' }] }] }] },
  ],
}

test('formatting and searchable text survive serialization', () => {
  const restored = parseRichText(serializeRichText(document))
  assert.equal(JSON.stringify(restored), JSON.stringify(document))
  assert.equal(richTextToText(restored), 'Team update\nPlease read\nTake action')
  const html = renderToStaticMarkup(React.createElement(RichTextContent, { document: restored }))
  assert.match(html, /<h2/)
  assert.match(html, /<u><strong>Please read<\/strong><\/u>/)
  assert.match(html, /<ol start="2"/)
})

test('plain text, malformed data, and unsupported document nodes are not treated as rich text', () => {
  for (const value of ['Old announcement\n\n## Heading', '{broken', JSON.stringify(document), serializeRichText({ type: 'doc', content: [{ type: 'script' }] })]) {
    assert.equal(parseRichText(value), null)
  }
})

test('stored text is escaped and arbitrary attributes and marks cannot inject markup', () => {
  const unsafe = { type: 'doc', content: [{ type: 'paragraph', attrs: { onclick: 'alert(1)' }, content: [{ type: 'text', text: '<script>alert(1)</script>', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] }] }
  const html = renderToStaticMarkup(React.createElement(RichTextContent, { document: parseRichText(serializeRichText(unsafe)) }))
  assert.match(html, /&lt;script&gt;/)
  assert.doesNotMatch(html, /<script|onclick|javascript:|<a\b/)
})

test('excessively nested documents are rejected', () => {
  let node = { type: 'paragraph' }
  for (let i = 0; i < 40; i++) node = { type: 'blockquote', content: [node] }
  assert.equal(parseRichText(serializeRichText({ type: 'doc', content: [node] })), null)
})
