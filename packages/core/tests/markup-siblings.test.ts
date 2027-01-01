import type { MarkupElement } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { getPrecedingSiblings } from '../src/markup-siblings.js'

function element(tagName: string, children: readonly MarkupElement[] = []): MarkupElement {
  return {
    tagName,
    namespace: 'http://www.w3.org/1999/xhtml',
    origin: 'implicit',
    attributes: [],
    children,
  }
}

describe('getPrecedingSiblings', () => {
  it('returns preceding siblings in document order', () => {
    const heading = element('h2')
    const paragraph = element('p')
    const target = element('p')
    const following = element('footer')
    const parent = element('section', [heading, paragraph, target, following])

    const siblings = getPrecedingSiblings(parent, target)

    expect(siblings).toEqual([heading, paragraph])
    expect(siblings?.[0]).toBe(heading)
    expect(siblings?.[1]).toBe(paragraph)
  })

  it('returns no preceding siblings for the first child', () => {
    const target = element('p')
    const parent = element('section', [target, element('p')])

    expect(getPrecedingSiblings(parent, target)).toEqual([])
  })

  it('preserves missing relationship evidence', () => {
    const target = element('p')
    const parent = element('section')

    expect(getPrecedingSiblings(parent, target)).toBeUndefined()
  })

  it('does not confuse structurally identical elements', () => {
    const first = element('p')
    const second = element('p')
    const parent = element('section', [first, second])

    expect(getPrecedingSiblings(parent, second)).toEqual([first])
    expect(getPrecedingSiblings(parent, element('p'))).toBeUndefined()
  })

  it('preserves uncertainty for repeated element identities', () => {
    const target = element('p')
    const heading = element('h2')
    const parent = element('section', [target, heading, target])

    expect(getPrecedingSiblings(parent, target)).toBeUndefined()
  })

  it('preserves distinct siblings with identical markup', () => {
    const first = element('p')
    const second = element('p')
    const target = element('p')
    const parent = element('section', [first, second, target])

    expect(getPrecedingSiblings(parent, target)).toEqual([first, second])
    expect(getPrecedingSiblings(parent, target)?.[0]).toBe(first)
    expect(getPrecedingSiblings(parent, target)?.[1]).toBe(second)
  })

  it('does not treat descendants as direct siblings', () => {
    const target = element('p')
    const wrapper = element('div', [target])
    const parent = element('section', [wrapper])

    expect(getPrecedingSiblings(parent, target)).toBeUndefined()
  })

  it('does not modify the original children', () => {
    const first = element('h2')
    const target = element('p')
    const children = Object.freeze([first, target])
    const parent = element('section', children)

    expect(getPrecedingSiblings(parent, target)).toEqual([first])
    expect(parent.children).toBe(children)
    expect(parent.children).toEqual([first, target])
  })
})
