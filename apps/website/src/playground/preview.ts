import { defaultTreeAdapter, parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import type { PlaygroundSources } from './analysis.js'
import { createPreviewStylesheets } from './preview-stylesheets.js'
import type { PlaygroundWorkspace } from './workspace.js'

export type PlaygroundPreviewSources = PlaygroundSources | PlaygroundWorkspace

const allowedElements = new Set([
  'a',
  'abbr',
  'article',
  'aside',
  'b',
  'blockquote',
  'br',
  'button',
  'caption',
  'cite',
  'code',
  'col',
  'colgroup',
  'dd',
  'details',
  'div',
  'dl',
  'dt',
  'em',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'i',
  'img',
  'input',
  'kbd',
  'label',
  'legend',
  'li',
  'main',
  'mark',
  'meter',
  'nav',
  'ol',
  'optgroup',
  'option',
  'p',
  'pre',
  'progress',
  's',
  'samp',
  'section',
  'select',
  'small',
  'span',
  'strong',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'textarea',
  'tfoot',
  'th',
  'thead',
  'time',
  'tr',
  'u',
  'ul',
  'var',
  'wbr',
])

const voidElements = new Set(['br', 'col', 'hr', 'img', 'input', 'wbr'])

const allowedAttributes = new Set([
  'alt',
  'checked',
  'class',
  'cols',
  'colspan',
  'datetime',
  'dir',
  'disabled',
  'for',
  'height',
  'hidden',
  'id',
  'lang',
  'max',
  'min',
  'multiple',
  'name',
  'open',
  'placeholder',
  'readonly',
  'required',
  'reversed',
  'role',
  'rows',
  'rowspan',
  'scope',
  'selected',
  'size',
  'start',
  'step',
  'tabindex',
  'title',
  'type',
  'value',
  'width',
])

const contentSecurityPolicy = [
  "default-src 'none'",
  'style-src data:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

function escapeMarkup(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function isAllowedAttribute(name: string): boolean {
  return allowedAttributes.has(name) || /^(aria|data)-[a-z0-9_-]+$/.test(name)
}

function serializeNode(node: DefaultTreeAdapterTypes.ChildNode): string {
  if (defaultTreeAdapter.isTextNode(node)) {
    return escapeMarkup(node.value)
  }

  if (
    !defaultTreeAdapter.isElementNode(node) ||
    node.namespaceURI !== 'http://www.w3.org/1999/xhtml' ||
    !allowedElements.has(node.tagName)
  ) {
    return ''
  }

  const attributes = node.attrs
    .filter(({ name, namespace, value }) => {
      if (namespace || !isAllowedAttribute(name)) {
        return false
      }

      if (node.tagName === 'input' && name === 'type') {
        return !['file', 'image'].includes(value.toLowerCase())
      }

      return true
    })
    .map(({ name, value }) => ` ${name}="${escapeMarkup(value)}"`)
    .join('')

  const start = `<${node.tagName}${attributes}>`

  if (voidElements.has(node.tagName)) {
    return start
  }

  return `${start}${node.childNodes.map(serializeNode).join('')}</${node.tagName}>`
}

/**
 * Creates a restricted HTML document for rendering inside a sandboxed iframe.
 *
 * The original source documents remain unchanged for static analysis.
 */
export function createPreviewDocument(sources: PlaygroundPreviewSources): string {
  const html =
    'files' in sources
      ? (sources.files.find((file) => file.languageId === 'html')?.content ?? '')
      : sources.html

  const stylesheets = 'files' in sources ? createPreviewStylesheets(sources) : [sources.css]

  const fragment = parseFragment(html)
  const markup = fragment.childNodes.map(serializeNode).join('')

  const links = stylesheets
    .map((css) => {
      const encoded = encodeURIComponent(css.toWellFormed())

      return `<link rel="stylesheet" href="data:text/css;charset=utf-8,${encoded}">`
    })
    .join('\n  ')

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta name="color-scheme" content="light dark">
  ${links}
  <title>Playground preview</title>
</head>
<body>${markup}</body></html>`
}
