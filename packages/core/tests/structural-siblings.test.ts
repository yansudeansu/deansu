import type { MarkupElement } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { getInclusiveSiblings, haveSameElementType } from '../src/markup-siblings.js'

function element(
  tagName: string,
  children: readonly MarkupElement[] = [],
  namespace?: string,
): MarkupElement {
  return {
    origin: 'implicit',
    tagName,
    attributes: [],
    children,
    ...(namespace === undefined ? {} : { namespace }),
  }
}

describe('Inclusive structural siblings', () => {
  const first = element('p')
  const heading = element('h2')
  const target = element('p')
  const last = element('div')
  const body = element('body', [first, heading, target, last])
  const html = element('html', [body])

  it('includes the target and preserves document order', () => {
    expect(getInclusiveSiblings([html, body, target])).toEqual([first, heading, target, last])
  })

  it('returns the document element as its own sibling group', () => {
    expect(getInclusiveSiblings([html])).toEqual([html])
  })

  it('rejects empty paths', () => {
    expect(getInclusiveSiblings([])).toBeUndefined()
  })

  it('rejects detached targets', () => {
    expect(getInclusiveSiblings([html, body, element('p')])).toBeUndefined()
  })

  it('rejects detached ancestors', () => {
    expect(getInclusiveSiblings([element('html'), body, target])).toBeUndefined()
  })

  it('rejects repeated path identities', () => {
    expect(getInclusiveSiblings([html, body, body, target])).toBeUndefined()
  })

  it('rejects duplicate target occurrences', () => {
    const parent = element('body', [target, target])
    const root = element('html', [parent])

    expect(getInclusiveSiblings([root, parent, target])).toBeUndefined()
  })

  it('rejects duplicate sibling occurrences', () => {
    const parent = element('body', [first, first, target])
    const root = element('html', [parent])

    expect(getInclusiveSiblings([root, parent, target])).toBeUndefined()
  })

  it('rejects duplicate ancestor occurrences', () => {
    const root = element('html', [body, body])

    expect(getInclusiveSiblings([root, body, target])).toBeUndefined()
  })
})

describe('Structural element type identity', () => {
  const html = 'http://www.w3.org/1999/xhtml'
  const svg = 'http://www.w3.org/2000/svg'
  const mathml = 'http://www.w3.org/1998/Math/MathML'

  it.each([
    ['p', undefined, 'p', undefined, true],
    ['P', undefined, 'p', html, true],
    ['DIV', html, 'div', html, true],
    ['p', html, 'div', html, false],
    ['a', html, 'a', svg, false],
    ['a', undefined, 'a', svg, false],
    ['a', svg, 'a', svg, true],
    ['a', svg, 'A', svg, false],
    ['linearGradient', svg, 'linearGradient', svg, true],
    ['linearGradient', svg, 'lineargradient', svg, false],
    ['mi', mathml, 'mi', mathml, true],
    ['mi', mathml, 'MI', mathml, false],
    ['a', svg, 'a', mathml, false],
  ] as const)(
    'compares %s (%s) with %s (%s)',
    (first, firstNamespace, second, secondNamespace, expected) => {
      expect(
        haveSameElementType(
          element(first, [], firstNamespace),
          element(second, [], secondNamespace),
        ),
      ).toBe(expected)
    },
  )
})
