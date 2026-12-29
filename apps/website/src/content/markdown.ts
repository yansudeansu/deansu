import MarkdownIt from 'markdown-it'
import highlighter from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import scss from 'highlight.js/lib/languages/scss'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'

highlighter.registerLanguage('bash', bash)
highlighter.registerLanguage('css', css)
highlighter.registerLanguage('javascript', javascript)
highlighter.registerLanguage('json', json)
highlighter.registerLanguage('scss', scss)
highlighter.registerLanguage('typescript', typescript)
highlighter.registerLanguage('xml', xml)

const languages = new Map([
  ['bash', { name: 'bash', label: 'Shell' }],
  ['sh', { name: 'bash', label: 'Shell' }],
  ['shell', { name: 'bash', label: 'Shell' }],
  ['css', { name: 'css', label: 'CSS' }],
  ['scss', { name: 'scss', label: 'SCSS' }],
  ['javascript', { name: 'javascript', label: 'JavaScript' }],
  ['js', { name: 'javascript', label: 'JavaScript' }],
  ['typescript', { name: 'typescript', label: 'TypeScript' }],
  ['ts', { name: 'typescript', label: 'TypeScript' }],
  ['json', { name: 'json', label: 'JSON' }],
  ['html', { name: 'xml', label: 'HTML' }],
  ['xml', { name: 'xml', label: 'XML' }],
  ['vue', { name: 'xml', label: 'Vue' }],
])

export const markdown = new MarkdownIt({
  html: false,
})

function renderCodeBlock(source: string, languageName: string): string {
  const language = languages.get(languageName.toLowerCase())

  const highlightedSource = language
    ? highlighter.highlight(source, {
        language: language.name,
        ignoreIllegals: true,
      }).value
    : markdown.utils.escapeHtml(source)

  const label =
    language?.label ?? (languageName.toLowerCase() === 'mermaid' ? 'Mermaid' : 'Plain text')

  return [
    '<figure class="markdown-code-block">',
    '<figcaption class="markdown-code-block__header">',
    `<span>${label}</span>`,
    '<button type="button" class="markdown-code-block__copy" data-copy-code>Copy</button>',
    '</figcaption>',
    `<pre><code>${highlightedSource}</code></pre>`,
    '</figure>',
    '',
  ].join('\n')
}

markdown.renderer.rules.fence = (tokens, index) => {
  const token = tokens[index]
  const language = token?.info.trim().split(/\s+/, 1)[0] ?? ''

  return renderCodeBlock(token?.content ?? '', language)
}

markdown.renderer.rules.code_block = (tokens, index) =>
  renderCodeBlock(tokens[index]?.content ?? '', '')

markdown.renderer.rules.table_open = (tokens, index, options, _env, self) =>
  '<div class="markdown-table">' + self.renderToken(tokens, index, options)

markdown.renderer.rules.table_close = (tokens, index, options, _env, self) =>
  self.renderToken(tokens, index, options) + '</div>\n'
