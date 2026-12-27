import { Element, HtmlParser } from '@angular/compiler'
import { describe, expect, it } from 'vitest'
import { collectAuthoredElements } from '../src/authored-traversal.js'

function parse(content: string) {
  return new HtmlParser().parse(content, 'file:///card.component.html', {
    tokenizeBlocks: true,
    tokenizeLet: true,
    tokenizeExpansionForms: true,
  })
}

function collect(content: string) {
  const parsed = parse(content)

  expect(parsed.errors).toEqual([])

  return collectAuthoredElements(parsed.rootNodes)
}

function hierarchy(content: string) {
  return collect(content).map(({ element, parent }) => [element.name, parent?.name])
}

describe('collectAuthoredElements', () => {
  it('returns no elements for an empty template', () => {
    expect(collect('')).toEqual([])
  })

  it.each(['Plain text', '<!-- comment -->', '{{ value }}', '@let value = 42;', ' \n\t '])(
    'ignores non-element nodes: %s',
    (content) => {
      expect(collect(content)).toEqual([])
    },
  )

  it('collects a single root element', () => {
    const elements = collect('<div></div>')

    expect(elements).toHaveLength(1)
    expect(elements[0]?.element.name).toBe('div')
    expect(elements[0]).not.toHaveProperty('parent')
  })

  it('collects multiple root elements in authored order', () => {
    expect(hierarchy('<div></div><span></span><article></article>')).toEqual([
      ['div', undefined],
      ['span', undefined],
      ['article', undefined],
    ])
  })

  it('collects nested elements in preorder', () => {
    expect(hierarchy('<section><div><span></span></div><article></article></section>')).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'div'],
      ['article', 'section'],
    ])
  })

  it('preserves parent identity for repeated element names', () => {
    const elements = collect('<div><div><span></span></div><span></span></div>')

    expect(elements).toHaveLength(4)
    expect(elements[1]?.parent).toBe(elements[0]?.element)
    expect(elements[2]?.parent).toBe(elements[1]?.element)
    expect(elements[3]?.parent).toBe(elements[0]?.element)
  })

  it('preserves original parser node identity', () => {
    const parsed = parse('<section><div></div></section>')
    const root = parsed.rootNodes[0]

    if (!(root instanceof Element)) {
      throw new Error('Expected authored root element')
    }

    const elements = collectAuthoredElements(parsed.rootNodes)

    expect(elements[0]?.element).toBe(root)
    expect(elements[1]?.element).toBe(root.children[0])
    expect(elements[1]?.parent).toBe(root)
  })

  it('preserves original attribute nodes', () => {
    const parsed = parse('<div class="card"></div>')
    const root = parsed.rootNodes[0]

    if (!(root instanceof Element)) {
      throw new Error('Expected authored root element')
    }

    const elements = collectAuthoredElements(parsed.rootNodes)

    expect(elements[0]?.element.attrs[0]).toBe(root.attrs[0])
  })

  it('preserves duplicate authored attributes', () => {
    const elements = collect('<div [class.active]="first" [class.active]="second"></div>')

    expect(elements[0]?.element.attrs.map((attribute) => attribute.value)).toEqual([
      'first',
      'second',
    ])
  })

  it('does not mutate the root node collection', () => {
    const parsed = parse('<div></div><span></span>')
    const nodes = Object.freeze([...parsed.rootNodes])

    expect(collectAuthoredElements(nodes)).toHaveLength(2)
    expect(nodes).toEqual(parsed.rootNodes)
  })

  it('does not retain state between traversal calls', () => {
    expect(collect('<div></div>')).toHaveLength(1)
    expect(collect('')).toEqual([])
    expect(collect('<span></span>')[0]?.element.name).toBe('span')
  })
})

describe('authored control-flow traversal', () => {
  it('preserves parentage through conditional branches', () => {
    expect(
      hierarchy('<section>@if (visible) { <div></div> } @else { <span></span> }</section>'),
    ).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'section'],
    ])
  })

  it('visits else-if branches', () => {
    expect(
      hierarchy(
        '@if (first) { <div></div> } @else if (second) { <span></span> } @else { <article></article> }',
      ),
    ).toEqual([
      ['div', undefined],
      ['span', undefined],
      ['article', undefined],
    ])
  })

  it('visits loop and empty branches', () => {
    expect(
      hierarchy(
        '<section>@for (item of items; track item) { <div></div> } @empty { <span></span> }</section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'section'],
    ])
  })

  it('visits switch cases and the default branch', () => {
    expect(
      hierarchy('@switch (value) { @case (1) { <div></div> } @default { <span></span> } }'),
    ).toEqual([
      ['div', undefined],
      ['span', undefined],
    ])
  })

  it('visits all deferred branches', () => {
    expect(
      hierarchy(
        '@defer { <div></div> } @placeholder { <span></span> } @loading { <article></article> } @error { <aside></aside> }',
      ),
    ).toEqual([
      ['div', undefined],
      ['span', undefined],
      ['article', undefined],
      ['aside', undefined],
    ])
  })

  it('preserves parentage through nested control-flow blocks', () => {
    expect(
      hierarchy(
        '<section>@if (visible) { @for (item of items; track item) { <div><span></span></div> } }</section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'div'],
    ])
  })

  it('does not introduce structural directive wrappers', () => {
    expect(hierarchy('<div *ngIf="visible"><span></span></div>')).toEqual([
      ['div', undefined],
      ['span', 'div'],
    ])
  })

  it('preserves parent context after leaving a control-flow block', () => {
    expect(
      hierarchy(
        '<section>@if (visible) { <div><span></span></div> } <article></article></section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'div'],
      ['article', 'section'],
    ])
  })
})

describe('authored ICU traversal', () => {
  it('visits elements in plural expansion cases', () => {
    expect(
      hierarchy(
        '<section>{count, plural, =0 {<span class="empty">None</span>} other {<div class="items">Items</div>}}</section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['span', 'section'],
      ['div', 'section'],
    ])
  })

  it('visits elements in select expansion cases', () => {
    expect(
      hierarchy(
        '<section>{state, select, active {<div class="active"></div>} other {<span class="fallback"></span>}}</section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'section'],
    ])
  })

  it('visits nested ICU expansions', () => {
    expect(
      hierarchy(
        '<section>{count, plural, other {<div>{state, select, active {<span class="active"></span>} other {<span class="fallback"></span>}}</div>}}</section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'div'],
      ['span', 'div'],
    ])
  })

  it('preserves authored bindings inside ICU cases', () => {
    const elements = collect(
      '<section>{count, plural, other {<div [class.active]="active"></div>}}</section>',
    )

    expect(elements).toHaveLength(2)
    expect(elements[1]?.element.attrs[0]?.name).toBe('[class.active]')

    expect(elements[1]?.element.attrs[0]?.value).toBe('active')
  })

  it('visits root-level ICU expansions without inventing parents', () => {
    expect(hierarchy('{count, plural, other {<div></div>}}')).toEqual([['div', undefined]])
  })

  it('ignores text-only ICU cases', () => {
    expect(hierarchy('<section>{count, plural, =0 {None} other {Items}}</section>')).toEqual([
      ['section', undefined],
    ])
  })

  it('preserves parent context after leaving an ICU expansion', () => {
    expect(
      hierarchy(
        '<section>{count, plural, other {<div><span></span></div>}}<article></article></section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['div', 'section'],
      ['span', 'div'],
      ['article', 'section'],
    ])
  })
})

describe('authored template structures', () => {
  it('preserves explicit Angular template elements', () => {
    expect(hierarchy('<ng-template><div></div></ng-template>')).toEqual([
      ['ng-template', undefined],
      ['div', 'ng-template'],
    ])
  })

  it('preserves nested Angular template elements', () => {
    expect(
      hierarchy(
        '<section><ng-template><div><ng-template><span></span></ng-template></div></ng-template></section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['ng-template', 'section'],
      ['div', 'ng-template'],
      ['ng-template', 'div'],
      ['span', 'ng-template'],
    ])
  })

  it('preserves native template elements', () => {
    expect(hierarchy('<template><div></div></template>')).toEqual([
      ['template', undefined],
      ['div', 'template'],
    ])
  })

  it('preserves non-bindable descendants', () => {
    const elements = collect('<section ngNonBindable><div [class.active]="active"></div></section>')

    expect(elements).toHaveLength(2)
    expect(elements[1]?.parent).toBe(elements[0]?.element)
    expect(elements[1]?.element.attrs[0]?.name).toBe('[class.active]')
  })

  it('preserves special authored elements', () => {
    expect(
      hierarchy(
        '<section><style>.card { color: red; }</style><script>const value = 1;</script><link rel="stylesheet" href="card.css"><ng-content></ng-content><ng-container><div></div></ng-container></section>',
      ),
    ).toEqual([
      ['section', undefined],
      ['style', 'section'],
      ['script', 'section'],
      ['link', 'section'],
      ['ng-content', 'section'],
      ['ng-container', 'section'],
      ['div', 'ng-container'],
    ])
  })

  it('preserves Angular namespace-encoded names', () => {
    expect(
      hierarchy('<svg><g><circle /></g><foreignObject><div></div></foreignObject></svg>'),
    ).toEqual([
      [':svg:svg', undefined],
      [':svg:g', ':svg:svg'],
      [':svg:circle', ':svg:g'],
      [':svg:foreignObject', ':svg:svg'],
      ['div', ':svg:foreignObject'],
    ])
  })

  it('preserves sibling elements with optional closing tags', () => {
    expect(hierarchy('<ul><li>First<li>Second</ul>')).toEqual([
      ['ul', undefined],
      ['li', 'ul'],
      ['li', 'ul'],
    ])
  })

  it('does not synthesize table wrappers', () => {
    expect(hierarchy('<table><tr><td>Cell</td></tr></table>')).toEqual([
      ['table', undefined],
      ['tr', 'table'],
      ['td', 'tr'],
    ])
  })

  it('preserves original element source spans', () => {
    const elements = collect('<section><div></div></section>')

    expect(
      elements.map(({ element }) => [
        element.sourceSpan.start.offset,
        element.sourceSpan.end.offset,
      ]),
    ).toEqual([
      [0, 30],
      [9, 20],
    ])
  })
})

describe('authored traversal recovery', () => {
  it('retains authored elements with malformed binding expressions', () => {
    expect(hierarchy('<div [class.active]="("><span></span></div>')).toEqual([
      ['div', undefined],
      ['span', 'div'],
    ])
  })

  it('traverses recovered nodes without reconstructing missing ICU content', () => {
    const parsed = parse(
      '<section>{count, plural, other {@if (visible) {<div class="card"></div>}}}</section>',
    )

    expect(parsed.errors.length).toBeGreaterThan(0)

    const elements = collectAuthoredElements(parsed.rootNodes)

    expect(elements.map(({ element }) => element.name)).toEqual(['section'])
  })
})
