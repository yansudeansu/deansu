import type { MarkupElement, SelectorAttributeTest } from '@deansu/contracts'
import { asciiLowercase } from './ascii.js'
import { matchesAttributeValue } from './attribute-value-match.js'

// WHATWG HTML, Case-sensitivity of selectors:
// https://html.spec.whatwg.org/multipage/semantics-other.html#case-sensitivity-of-selectors
const asciiInsensitiveAttributes = new Set([
  'accept',
  'accept-charset',
  'align',
  'alink',
  'axis',
  'bgcolor',
  'charset',
  'checked',
  'clear',
  'codetype',
  'color',
  'compact',
  'declare',
  'defer',
  'dir',
  'direction',
  'disabled',
  'enctype',
  'face',
  'frame',
  'hreflang',
  'http-equiv',
  'lang',
  'language',
  'link',
  'media',
  'method',
  'multiple',
  'nohref',
  'noresize',
  'noshade',
  'nowrap',
  'readonly',
  'rel',
  'rev',
  'rules',
  'scope',
  'scrolling',
  'selected',
  'shape',
  'target',
  'text',
  'type',
  'valign',
  'valuetype',
  'vlink',
])

/**
 * Matches an established attribute on an HTML document element.
 *
 * The caller must establish document structure and exclude
 * unresolved dynamic attribute writes before using this function.
 */
export function matchesHtmlAttribute(test: SelectorAttributeTest, element: MarkupElement): boolean {
  return matchesDocumentAttribute(test, element, true)
}

/**
 * Matches an established unqualified document attribute.
 *
 * Foreign element attribute names and default value comparisons
 * are case-sensitive.
 */
export function matchesDocumentAttribute(
  test: SelectorAttributeTest,
  element: MarkupElement,
  htmlElement: boolean,
): boolean {
  const name = htmlElement ? asciiLowercase(test.name) : test.name
  const attribute = element.attributes.find(
    (item) => item.name === name && item.namespace === undefined && item.prefix === undefined,
  )

  if (attribute === undefined) {
    return false
  }

  if (test.operator === null) {
    return true
  }

  return matchesSerializedAttribute(test, attribute.value, htmlElement)
}

/**
 * Evaluates a serialized attribute value using document-language
 * case sensitivity and the authored selector operator.
 */
export function matchesSerializedAttribute(
  test: SelectorAttributeTest,
  value: string,
  htmlElement: boolean,
): boolean {
  if (test.operator === null) {
    return true
  }

  const name = htmlElement ? asciiLowercase(test.name) : test.name
  const asciiInsensitive =
    test.caseSensitivity === 'ascii-insensitive' ||
    (test.caseSensitivity === 'default' && htmlElement && asciiInsensitiveAttributes.has(name))

  return matchesAttributeValue(value, test.operator, test.value, asciiInsensitive)
}
