import { describe, expect, it } from 'vitest'
import { angularAdapter } from '../../packages/adapter-angular/src/index.js'
import { createCssAdapter } from '../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import { reactAdapter } from '../../packages/adapter-react/src/index.js'
import { svelteAdapter } from '../../packages/adapter-svelte/src/index.js'
import { vueAdapter } from '../../packages/adapter-vue/src/index.js'
import type { MarkupElement } from '../../packages/contracts/src/index.js'
import { matchContextualSelectorPattern } from '../../packages/core/src/selector-match.js'

const cssAdapter = createCssAdapter({
  includeSelectorPatterns: true,
})

const frameworks = [
  {
    name: 'HTML',
    adapter: htmlAdapter,
    uri: 'file:///example.html',
    languageId: 'html',
    content:
      '<!doctype html><html><head><title>Example</title></head><body><main class="panel"><span class="label"></span><p class="card active"></p></main></body></html>',
  },
  {
    name: 'React',
    adapter: reactAdapter,
    uri: 'file:///Example.tsx',
    languageId: 'typescriptreact',
    content:
      'export function Example() { return <main className="panel"><span className="label" /><p className="card active" /></main> }',
  },
  {
    name: 'Angular',
    adapter: angularAdapter,
    uri: 'file:///example.component.ts',
    languageId: 'typescript',
    content: [
      "import { Component } from '@angular/core'",
      '@Component({',
      "  selector: 'app-example',",
      '  standalone: true,',
      '  template: `<main class="panel"><span class="label"></span><p class="card active"></p></main>`,',
      '})',
      'export class ExampleComponent {}',
    ].join('\n'),
  },
  {
    name: 'Vue',
    adapter: vueAdapter,
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content:
      '<template><main class="panel"><span class="label" /><p class="card active" /></main></template>',
  },
  {
    name: 'Svelte',
    adapter: svelteAdapter,
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content: '<main class="panel"><span class="label"></span><p class="card active"></p></main>',
  },
] as const

function findPath(
  elements: readonly MarkupElement[],
  className: string,
  ancestors: readonly MarkupElement[] = [],
): readonly MarkupElement[] | undefined {
  for (const element of elements) {
    const path = [...ancestors, element]

    if (element.classEvidence?.established.includes(className)) {
      return path
    }

    const childPath = findPath(element.children, className, path)

    if (childPath) {
      return childPath
    }
  }

  return undefined
}

async function match(
  framework: Omit<(typeof frameworks)[number], 'content'> & {
    readonly content: string
  },
  selector: string,
  parents: readonly string[] = [],
) {
  const markup = await framework.adapter.analyze({
    uri: framework.uri,
    languageId: framework.languageId,
    content: framework.content,
  })

  const content = parents.reduceRight(
    (nested, parent) => `${parent} { ${nested} }`,
    `${selector} { color: red; }`,
  )

  const styling = await cssAdapter.analyze({
    uri: 'file:///example.css',
    languageId: 'css',
    content,
  })

  expect(markup.status, JSON.stringify(markup.diagnostics, null, 2)).toBe('complete')
  expect(styling.status, JSON.stringify(styling.diagnostics, null, 2)).toBe('complete')

  if (markup.status === 'failed' || styling.status === 'failed') {
    throw new Error('Expected successful analysis')
  }

  const path = findPath(markup.elements ?? [], 'card')
  const authoredSelector = styling.rules[parents.length]?.selectors[0]

  if (!path || !authoredSelector) {
    throw new Error('Expected an authored target and selector')
  }

  expect(authoredSelector.text).toBe(selector)

  return matchContextualSelectorPattern(authoredSelector.pattern, path)
}

describe.each(frameworks)('$name contextual selector matching', (framework) => {
  it.each([
    ['.card', 'match'],
    ['.card.active', 'match'],
    ['.missing', 'no-match'],
    ['.card.missing', 'no-match'],
    [':is(.card, .missing)', 'match'],
    [':where(.card, .missing)', 'match'],
    ['.card:not(.missing)', 'match'],
    ['.card:not(.active)', 'no-match'],
    ['[class~="card"]', 'match'],
    ['[class~="missing"]', 'no-match'],
    ['[class~="CARD" i]', 'match'],
    ['.card:has(.missing)', 'unsupported'],
  ] as const)('evaluates %s as %s', async (selector, expected) => {
    expect(await match(framework, selector)).toBe(expected)
  })
})

const establishedRelationships = frameworks

describe.each(establishedRelationships)('$name established native relationships', (framework) => {
  it.each([
    ['.panel > .card', 'match'],
    ['.panel .card', 'match'],
    ['.panel > .missing', 'no-match'],
    ['.label + .card', 'match'],
    ['.label ~ .card', 'match'],
    ['.card + .card', 'no-match'],
    ['.card:first-child', 'no-match'],
    ['.card:last-child', 'match'],
    ['.card:nth-child(2)', 'match'],
    ['.card:nth-child(1)', 'no-match'],
    ['.card:only-child', 'no-match'],
    ['.card:first-of-type', 'match'],
    ['.card:nth-child(1 of .card)', 'match'],
    ['p.card', 'match'],
    ['span.card', 'no-match'],
  ] as const)('evaluates %s as %s', async (selector, expected) => {
    expect(await match(framework, selector)).toBe(expected)
  })
})

describe.each(frameworks)('$name nested selector matching', (framework) => {
  it.each([
    [['.panel'], '.card', 'match'],
    [['.panel'], '& .card', 'match'],
    [['.panel'], '& > .card', 'match'],
    [['.panel'], '> .card', 'match'],
    [['.missing'], '.card', framework.name === 'HTML' ? 'no-match' : 'uncertain'],
    [['.card'], '&.active', 'match'],
    [['.card'], '&.missing', 'no-match'],
    [['.card'], '.panel &', 'match'],
    [['.label'], '& + .card', 'match'],
    [['.label'], '+ .card', 'match'],
    [['.label'], '~ .card', 'match'],
    [['.card'], '& + .card', 'no-match'],
    [['.missing, .panel'], '> .card', 'match'],
    [['.panel', '> .card'], '&.active', 'match'],
    [['.panel', '> .label'], '&.active', 'no-match'],
    [['.card'], '&:hover', 'conditional'],
    [['.panel:hover'], '> .card', 'conditional'],
    [['.missing:hover'], '> .card', 'no-match'],
    [['.card'], ':is(&, .missing)', 'match'],
    [['.card'], ':not(&)', 'no-match'],
    [['.panel:focus'], '> .card', 'unsupported'],
    [['.panel, .missing:focus'], '> .card', 'unsupported'],
    [['.card'], '&:has(.missing)', 'unsupported'],
  ] as const)('evaluates nesting %j with %s as %s', async (parents, selector, expected) => {
    expect(await match(framework, selector, parents)).toBe(expected)
  })
})

const incompleteRelationships = frameworks.filter(({ name }) => name === 'Angular')

describe.each(incompleteRelationships)('$name incomplete structural evidence', (framework) => {
  it.each(['.panel > .card', '.label + .card', '.card:nth-child(2)'])(
    'does not establish %s without sufficient evidence',
    async (selector) => {
      expect(
        await match(
          {
            ...framework,
            content: framework.content.replace(
              'standalone: true,',
              'standalone: true, imports: [OtherComponent],',
            ),
          },
          selector,
        ),
      ).toBe('uncertain')
    },
  )
})

describe('React contextual structural uncertainty', () => {
  const framework = frameworks[1]

  it.each(['.panel > .card', '.label + .card', '.card:nth-child(2)'])(
    'preserves uncertainty across complex returns for %s',
    async (selector) => {
      expect(
        await match(
          {
            ...framework,
            content:
              'function Example() { if (hidden) return null; return <main className="panel"><span className="label" /><p className="card" /></main> }',
          },
          selector,
        ),
      ).toBe('uncertain')
    },
  )

  it('establishes sibling order through transparent fragments', async () => {
    expect(
      await match(
        {
          ...framework,
          content:
            'const Example = () => <main className="panel"><><span className="label" /><p className="card" /></></main>',
        },
        '.label + .card',
      ),
    ).toBe('match')
  })

  it('preserves uncertainty for dynamically supplied siblings', async () => {
    expect(
      await match(
        {
          ...framework,
          content:
            'const Example = () => <main className="panel"><span className="label" />{content}<p className="card" /></main>',
        },
        '.label + .card',
      ),
    ).toBe('uncertain')
  })

  it('preserves uncertainty across component boundaries', async () => {
    expect(
      await match(
        {
          ...framework,
          content:
            'const Example = () => <Wrapper className="panel"><p className="card" /></Wrapper>',
        },
        '.panel > .card',
      ),
    ).toBe('uncertain')
  })
})

describe('Cross-framework dynamic class membership', () => {
  const fixtures = [
    {
      ...frameworks[1],
      content: 'const Example = () => <p className={active ? "card active" : "card"} />',
    },
    {
      ...frameworks[2],
      content: [
        "import { Component } from '@angular/core'",
        '@Component({',
        "  selector: 'app-example',",
        '  standalone: true,',
        '  template: `<p class="card" [class.active]="active"></p>`,',
        '})',
        'export class ExampleComponent {}',
      ].join('\n'),
    },
    {
      ...frameworks[3],
      content: '<template><p class="card" :class="{ active }" /></template>',
    },
    {
      ...frameworks[4],
      content: '<p class="card" class:active={active}></p>',
    },
  ]

  describe.each(fixtures)('$name dynamic classes', (framework) => {
    it.each([
      ['.card', 'match'],
      ['.card.active', 'conditional'],
      ['.card:not(.active)', 'conditional'],
      ['.card.missing', 'no-match'],
      [':is(.card, .active)', 'match'],
      ['[class~="active"]', 'conditional'],
    ] as const)('evaluates %s as %s', async (selector, expected) => {
      expect(await match(framework, selector)).toBe(expected)
    })
  })
})

describe('Cross-framework serialized attribute evidence', () => {
  const fixtures = frameworks.map((framework) => ({
    ...framework,
    content: framework.content.replace(
      framework.name === 'React' ? '<p className="card active"' : '<p class="card active"',
      framework.name === 'React'
        ? '<p className="card active" id="example" data-state="Open" aria-label="Example card"'
        : '<p class="card active" id="example" data-state="Open" aria-label="Example card"',
    ),
  }))

  describe.each(fixtures)('$name serialized attributes', (framework) => {
    it.each([
      ['#example', 'match'],
      ['#other', 'no-match'],
      ['[id]', 'match'],
      ['[data-state]', 'match'],
      ['[data-state="Open"]', 'match'],
      ['[data-state="open"]', 'no-match'],
      ['[data-state="open" i]', 'match'],
      ['[data-state="open" s]', 'no-match'],
      ['[data-state^="Op"]', 'match'],
      ['[data-state$="en"]', 'match'],
      ['[data-state*="pe"]', 'match'],
      ['[aria-label~="card"]', 'match'],
      ['[aria-label~="missing"]', 'no-match'],
      ['.card[data-state="Open"]', 'match'],
      ['.card[data-state="closed"]', 'no-match'],
      [':not([data-state="closed"])', 'match'],
    ] as const)('evaluates %s as %s', async (selector, expected) => {
      expect(await match(framework, selector)).toBe(expected)
    })

    it('distinguishes established absence from incomplete evidence', async () => {
      expect(await match(framework, '[data-missing]')).toBe(
        framework.name === 'HTML' ? 'no-match' : 'uncertain',
      )
    })

    it('preserves uncertainty when negating an unresolved attribute', async () => {
      expect(await match(framework, ':not([data-missing])')).toBe(
        framework.name === 'HTML' ? 'match' : 'uncertain',
      )
    })
  })
})

describe('Cross-framework dynamic attribute uncertainty', () => {
  const fixtures = [
    {
      ...frameworks[1],
      content: 'const Example = () => <p className="card" id="example" data-state={state} />',
    },
    {
      ...frameworks[2],
      content: frameworks[2].content.replace(
        '<p class="card active">',
        '<p class="card active" id="example" [attr.data-state]="state">',
      ),
    },
    {
      ...frameworks[3],
      content: '<template><p class="card" id="example" :data-state="state" /></template>',
    },
    {
      ...frameworks[4],
      content: '<p class="card" id="example" data-state={state}></p>',
    },
  ]

  describe.each(fixtures)('$name dynamic attributes', (framework) => {
    it.each([
      '[data-state]',
      '[data-state="open"]',
      '[data-state="closed"]',
      ':not([data-state])',
      ':not([data-state="open"])',
    ])('preserves uncertainty for %s', async (selector) => {
      expect(await match(framework, selector)).toBe('uncertain')
    })

    it('preserves an unrelated established attribute', async () => {
      expect(await match(framework, '#example')).toBe('match')
    })

    it('excludes a selector with an independently established nonmatch', async () => {
      expect(await match(framework, '.missing[data-state]')).toBe('no-match')
    })
  })
})

describe('Contextual document roots and implicit elements', () => {
  async function match(selector: string, path: readonly MarkupElement[]) {
    const result = await cssAdapter.analyze({
      uri: 'file:///root-test.css',
      languageId: 'css',
      content: `${selector} { color: red }`,
    })

    const pattern = result.rules[0]?.selectors[0]?.pattern
    expect(pattern).toBeDefined()

    return matchContextualSelectorPattern(pattern, path)
  }

  it('uses parser-created document ancestry without authored locations', async () => {
    const result = await htmlAdapter.analyze({
      uri: 'file:///implicit.html',
      languageId: 'html',
      content:
        '<!doctype html><title>Example</title><table><tr><td class="card">Example</td></tr></table>',
    })

    function findPath(
      elements: readonly MarkupElement[],
      tagName: string,
      ancestors: readonly MarkupElement[] = [],
    ): readonly MarkupElement[] | undefined {
      for (const element of elements) {
        const path = [...ancestors, element]

        if (element.tagName === tagName) {
          return path
        }

        const child = findPath(element.children, tagName, path)

        if (child) {
          return child
        }
      }

      return undefined
    }

    const elements = result.elements ?? []
    const path = findPath(elements, 'td')

    if (!path) {
      throw new Error('Expected parsed table cell')
    }

    expect(path.map((element) => element.tagName)).toEqual([
      'html',
      'body',
      'table',
      'tbody',
      'tr',
      'td',
    ])

    for (const name of ['html', 'body', 'tbody']) {
      const element = path.find((item) => item.tagName === name)
      expect(element?.origin).toBe('implicit')
      expect(element?.location).toBeUndefined()
    }

    expect(await match(':root', path.slice(0, 1))).toBe('match')
    expect(await match(':root', path)).toBe('no-match')
    expect(await match(':root body table > tbody > tr > td.card', path)).toBe('match')
    expect(await match('table > tr > td.card', path)).toBe('no-match')
    expect(await match('td:first-child', path)).toBe('match')
  })

  const native: MarkupElement = {
    origin: 'implicit',
    structure: 'template',
    identity: 'native',
    tagName: 'div',
    attributes: [],
    children: [],
    classEvidence: {
      established: ['card'],
      possible: [],
      complete: true,
    },
  }

  it.each([
    ['*', 'match'],
    ['*.card', 'match'],
    ['*:hover', 'conditional'],
    ['.card:hover', 'conditional'],
    ['.missing:hover', 'no-match'],
    [':root', 'uncertain'],
    [':not(:root)', 'uncertain'],
    ['body > .card', 'uncertain'],
    ['html .card', 'uncertain'],
  ])('evaluates native template constraints: %s', async (selector, expected) => {
    expect(await match(selector, [native])).toBe(expected)
  })

  it.each(['component', 'special', 'unknown'] as const)(
    'does not establish native constraints for %s identity',
    async (identity) => {
      const element = { ...native, identity }

      expect(await match('*', [element])).toBe('uncertain')
      expect(await match(':hover', [element])).toBe('uncertain')
      expect(await match(':root', [element])).toBe('uncertain')
    },
  )
})
