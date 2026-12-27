import { splitNsName } from '@angular/compiler'
import type { MarkupAttribute, MarkupElement } from '@deansu/contracts'

const htmlNamespace = 'http://www.w3.org/1999/xhtml'
const svgNamespace = 'http://www.w3.org/2000/svg'
const mathNamespace = 'http://www.w3.org/1998/Math/MathML'
const xlinkNamespace = 'http://www.w3.org/1999/xlink'
const xmlNamespace = 'http://www.w3.org/XML/1998/namespace'
const xmlnsNamespace = 'http://www.w3.org/2000/xmlns/'

export function normalizeElementName(name: string): Pick<MarkupElement, 'tagName' | 'namespace'> {
  const [prefix, localName] = splitNsName(name)

  switch (prefix) {
    case null:
      return {
        tagName: localName,
        namespace: htmlNamespace,
      }

    case 'svg':
      return {
        tagName: localName,
        namespace: svgNamespace,
      }

    case 'math':
      return {
        tagName: localName,
        namespace: mathNamespace,
      }

    default:
      return {
        tagName: `${prefix}:${localName}`,
      }
  }
}

export function normalizeAttributeName(
  name: string,
): Pick<MarkupAttribute, 'name' | 'namespace' | 'prefix'> {
  const [prefix, localName] = splitNsName(name)

  switch (prefix) {
    case null:
      return {
        name: localName,
        ...(localName === 'xmlns' ? { namespace: xmlnsNamespace } : {}),
      }

    case 'xlink':
      return {
        name: localName,
        prefix,
        namespace: xlinkNamespace,
      }

    case 'xml':
      return {
        name: localName,
        prefix,
        namespace: xmlNamespace,
      }

    case 'xmlns':
      return {
        name: localName,
        prefix,
        namespace: xmlnsNamespace,
      }

    default:
      return {
        name: localName,
        prefix,
      }
  }
}
