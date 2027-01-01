import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createBindingIndex } from '../src/binding-index.js'
import {
  analyzeClassAttributeReplacement,
  analyzeClassBindingContribution,
  extractClassBinding,
} from '../src/class-binding.js'
import { analyzeClassToggleContribution } from '../src/class-toggle.js'
import { analyzeComponent } from '../src/component-analysis.js'
import { discoverComponents } from '../src/component.js'
import { discoverMarkup } from '../src/markup.js'
import { parseAngularDocument } from '../src/parser.js'
import { createAngularSource } from '../src/source.js'
import { parseAngularTemplate } from '../src/template-parser.js'
import {
  createExternalTemplateSource,
  createInlineTemplateSource,
  type AngularTemplateSource,
} from '../src/template-source-mapping.js'

function requireValue<T>(value: T | null | undefined): T {
  if (value == null) {
    throw new Error('Expected a value')
  }

  return value
}

function readLocation(document: SourceDocument, location: SourceLocation): string {
  expect(location.uri).toBe(document.uri)

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}

function discover(source: AngularTemplateSource, component?: SourceLocation) {
  const parsed = parseAngularTemplate(source)
  const authored = requireValue(parsed.authored)
  const transformed = requireValue(parsed.transformed)
  const index = createBindingIndex(transformed.nodes)
  const markup = discoverMarkup(authored.rootNodes, source, index, component)
  const resolutions = markup.evidence.flatMap((entry) => entry.resolutions)

  return {
    resolutions,
    diagnostics: parsed.diagnostics,
    classReferences: resolutions.flatMap((resolution) =>
      extractClassBinding(resolution, source, component),
    ),
  }
}

function external(content: string, component?: SourceLocation) {
  const document: SourceDocument = {
    uri: 'file:///card.component.html',
    languageId: 'html',
    content,
  }

  const source = createExternalTemplateSource(document)

  return {
    document,
    source,
    ...discover(source, component),
  }
}

function inline(expression: string) {
  const document: SourceDocument = {
    uri: 'file:///card.component.ts',
    languageId: 'typescript',
    content: [
      "import { Component } from '@angular/core'",
      `@Component({ template: ${expression} })`,
      'class CardComponent {}',
    ].join('\n'),
  }

  const parsed = parseAngularDocument(document)

  expect(parsed.diagnostics).toEqual([])

  const angularSource = createAngularSource(document)
  const components = discoverComponents(requireValue(parsed.ast), angularSource)

  expect(components).toHaveLength(1)

  const analysis = analyzeComponent(requireValue(components[0]), angularSource)

  expect(analysis.diagnostics).toEqual([])

  const source = createInlineTemplateSource(document, requireValue(analysis.inlineTemplate))
  const component = analysis.declaration.location

  return {
    document,
    source,
    component,
    ...discover(source, component),
  }
}

type ExpectedReference = readonly [
  kind: 'static' | 'possible' | 'unresolved',
  value: string,
  authored: string,
]

function expectReferences(
  result: ReturnType<typeof external>,
  expected: readonly ExpectedReference[],
  component?: SourceLocation,
): void {
  expect(result.classReferences).toHaveLength(expected.length)

  let previousEnd = 0

  for (const [index, [kind, value, authored]] of expected.entries()) {
    const reference = requireValue(result.classReferences[index])

    expect(reference.kind).toBe(kind)

    if (reference.kind === 'unresolved') {
      expect(reference.expression).toBe(value)
    } else {
      expect(reference.name).toBe(value)
    }

    expect(readLocation(result.document, reference.location)).toBe(authored)
    expect(reference.location.range.start.offset).toBeGreaterThanOrEqual(previousEnd)

    previousEnd = reference.location.range.end.offset

    if (component === undefined) {
      expect(reference).not.toHaveProperty('component')
    } else {
      expect(reference.component).toEqual(component)
    }
  }
}

describe('extractClassBinding', () => {
  describe.each([
    '[class]',
    '[ngClass]',
    '[attr.class]',
    'bind-class',
    'bind-ngClass',
    'bind-attr.class',
  ])('binding target %s', (target) => {
    function binding(expression: string) {
      const result = external(`<div ${target}="${expression}"></div>`)

      expect(result.diagnostics).toEqual([])

      return result
    }

    it('extracts static string tokens', () => {
      expectReferences(binding("'card surface'"), [
        ['static', 'card', 'card'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('extracts static template literal tokens', () => {
      expectReferences(binding('`card surface`'), [
        ['static', 'card', 'card'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('extracts possible conditional tokens', () => {
      expectReferences(binding("enabled ? 'active' : 'hidden'"), [
        ['possible', 'active', 'active'],
        ['possible', 'hidden', 'hidden'],
      ])
    })

    it('preserves dynamic expressions', () => {
      expectReferences(binding('classes'), [['unresolved', 'classes', 'classes']])
    })

    it('preserves authored entity spelling in unresolved expressions', () => {
      expectReferences(binding('lookup(&quot;card&quot;)'), [
        ['unresolved', 'lookup(&quot;card&quot;)', 'lookup(&quot;card&quot;)'],
      ])
    })

    it('does not infer class boundaries beside unknown values', () => {
      expectReferences(binding('first + &quot;card&quot;'), [['unresolved', 'first', 'first']])
    })

    it('extracts composed tokens through encoded string delimiters', () => {
      expectReferences(binding('&quot;card-&quot; + &quot;active&quot;'), [
        ['static', 'card-active', 'card-&quot; + &quot;active'],
      ])
    })

    it('preserves authored entities in partially unresolved compositions', () => {
      expectReferences(binding("'card ' + state&#46;variant"), [
        ['static', 'card', 'card'],
        ['unresolved', 'state&#46;variant', 'state&#46;variant'],
      ])
    })

    it('extracts independent tokens from template substitutions', () => {
      expectReferences(binding('`card ${variant} active`'), [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'active', 'active'],
      ])
    })

    it('maps HTML entities inside string tokens', () => {
      expectReferences(binding("'a&amp;b'"), [['static', 'a&b', 'a&amp;b']])
    })

    it.each(["''", "'   '", '``'])('omits empty class strings in %j', (expression) => {
      expectReferences(binding(expression), [])
    })

    it('preserves an empty binding as unresolved', () => {
      const attribute = `${target}=""`

      expectReferences(external(`<div ${attribute}></div>`), [['unresolved', attribute, attribute]])
    })
  })

  describe.each(['[class]', '[ngClass]', 'bind-class', 'bind-ngClass'])(
    'collection-enabled target %s',
    (target) => {
      function binding(expression: string) {
        const result = external(`<div ${target}="${expression}"></div>`)

        expect(result.diagnostics).toEqual([])

        return result
      }

      it('extracts static array entries', () => {
        expectReferences(binding("['card', 'surface']"), [
          ['static', 'card', 'card'],
          ['static', 'surface', 'surface'],
        ])
      })

      it('preserves dynamic array entries', () => {
        expectReferences(binding("['card', variant]"), [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
        ])
      })

      it('extracts object keys with appropriate certainty', () => {
        expectReferences(binding('{ card: true, active: enabled, hidden: false }'), [
          ['static', 'card', 'card'],
          ['possible', 'active', 'active'],
        ])
      })

      it('preserves ambiguous object maps', () => {
        const expression = '{ card: true, ...classes }'

        expectReferences(binding(expression), [['unresolved', expression, expression]])
      })

      it.each(['[]', '{}', '{ active: false }'])(
        'omits empty class evidence in %j',
        (expression) => {
          expectReferences(binding(expression), [])
        },
      )
    },
  )

  describe.each(['[attr.class]', 'bind-attr.class'])('string-only target %s', (target) => {
    it.each([
      '[]',
      '{}',
      "['card']",
      '{ active: true }',
      '{ active: enabled }',
      '{ active: false }',
    ])('preserves collection %j as unresolved', (expression) => {
      const result = external(`<div ${target}="${expression}"></div>`)

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [['unresolved', expression, expression]])
    })

    it('does not enable collections inside conditional branches', () => {
      const result = external(`<div ${target}="enabled ? ['card'] : 'hidden'"></div>`)

      expectReferences(result, [
        ['unresolved', "['card']", "['card']"],
        ['possible', 'hidden', 'hidden'],
      ])
    })
  })

  describe.each(['class', 'ngClass', 'attr.class'])('interpolation target %s', (target) => {
    it('extracts independent static and dynamic tokens', () => {
      const result = external(`<div ${target}="card {{ variant }} surface"></div>`)

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
      ])
    })
  })

  describe('delegated and unrelated attributes', () => {
    it.each([
      'class="card"',
      'ngClass="card"',
      'id="card"',
      '[id]="identifier"',
      '[className]="classes"',
      '[style.color]="color"',
      '[class.active]="enabled"',
      'bind-class.active="enabled"',
      '[(class)]="classes"',
      '[(ngClass)]="classes"',
      '(click)="activate()"',
      '#card',
      '*ngIf="visible"',
    ])('does not extract %j in this module', (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expect(result.classReferences).toEqual([])
    })

    it('does not extract non-bindable attributes', () => {
      const result = external(`<section ngNonBindable><div [class]="'card'"></div></section>`)

      expect(result.classReferences).toEqual([])
    })

    it('does not extract missing binding correlations', () => {
      const result = external('<div [class]="classes"></div>')
      const resolution = requireValue(result.resolutions[0])

      expect(
        extractClassBinding(
          {
            status: 'dynamic',
            attribute: resolution.attribute,
            kind: 'binding',
            correlation: { status: 'missing' },
          },
          result.source,
        ),
      ).toEqual([])
    })

    it('does not extract unresolved binding correlations', () => {
      const result = external('<div [class]="classes"></div>')
      const resolution = requireValue(result.resolutions[0])

      expect(
        extractClassBinding(
          {
            status: 'dynamic',
            attribute: resolution.attribute,
            kind: 'binding',
            correlation: {
              status: 'unresolved',
              reason: 'ambiguous-candidates',
            },
          },
          result.source,
        ),
      ).toEqual([])
    })
  })

  describe('source mapping and fallback', () => {
    it('maps escaped string literals', () => {
      const result = external(String.raw`<div [class]="'c\u0061rd'"></div>`)

      expectReferences(result, [['static', 'card', String.raw`c\u0061rd`]])
    })

    it('preserves whitespace-only expressions as unresolved', () => {
      const result = external('<div [class]="   "></div>')

      expect(result.classReferences).toHaveLength(1)
      expect(result.classReferences[0]?.kind).toBe('unresolved')
    })

    it('preserves a binding when attribute value mapping fails', () => {
      const result = external('<div [class]="classes"></div>')
      const resolution = requireValue(result.resolutions[0])

      const source: AngularTemplateSource = {
        ...result.source,
        read(start, end) {
          const value = result.source.read(start, end)

          return value === 'classes' ? 'mismatch' : value
        },
      }

      expect(extractClassBinding(resolution, source)).toEqual([
        {
          kind: 'unresolved',
          expression: 'mismatch',
          location: result.source.location(14, 21),
        },
      ])
    })

    it('preserves the full value when expression mapping fails', () => {
      const result = external('<div [class]="classes"></div>')
      const resolution = requireValue(result.resolutions[0])

      if (resolution.status !== 'dynamic' || resolution.correlation.status !== 'resolved') {
        throw new Error('Expected a resolved Angular binding')
      }

      Object.assign(resolution.correlation.expression.ast.span, { end: 100 })

      expect(extractClassBinding(resolution, result.source)).toEqual([
        {
          kind: 'unresolved',
          expression: 'classes',
          location: result.source.location(14, 21),
        },
      ])
    })

    it('preserves independent bindings in authored order', () => {
      const result = external(
        `<div [class]="'card'" [ngClass]="{ active: enabled }"></div>` +
          `<p [attr.class]="variant"></p>`,
      )

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['possible', 'active', 'active'],
        ['unresolved', 'variant', 'variant'],
      ])
    })

    it('preserves duplicate tokens at distinct locations', () => {
      const result = external(`<div [class]="'card'"></div><p [ngClass]="['card']"></p>`)

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['static', 'card', 'card'],
      ])
    })

    it('does not duplicate bindings on structural directive hosts', () => {
      const result = external(`<div *ngIf="visible" [class]="'card'"></div>`)

      expectReferences(result, [['static', 'card', 'card']])
    })

    it('extracts bindings inside control-flow blocks', () => {
      const result = external(`@if (visible) { <div [class]="'card'"></div> }`)

      expectReferences(result, [['static', 'card', 'card']])
    })
  })

  describe('component ownership', () => {
    it('preserves ownership across all reference kinds', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)
      const result = external(
        `<div [class]="['card', variant]" [ngClass]="{ active: enabled }"></div>`,
        component,
      )

      expectReferences(
        result,
        [
          ['static', 'card', 'card'],
          ['unresolved', 'variant', 'variant'],
          ['possible', 'active', 'active'],
        ],
        component,
      )
    })
  })

  describe('inline templates', () => {
    it('maps static tokens to the TypeScript document', () => {
      const result = inline(String.raw`'<div [class]="&quot;c\u0061rd surface&quot;"></div>'`)

      expectReferences(
        result,
        [
          ['static', 'card', String.raw`c\u0061rd`],
          ['static', 'surface', 'surface'],
        ],
        result.component,
      )
    })

    it('maps collection keys to the TypeScript document', () => {
      const result = inline(
        String.raw`'<div [ngClass]="{ &quot;c\\u0061rd&quot;: enabled }"></div>'`,
      )

      expectReferences(result, [['possible', 'card', String.raw`c\\u0061rd`]], result.component)
    })

    it('preserves unresolved expressions and original source locations', () => {
      const result = inline(String.raw`'<div [class]="cl\u0061sses"></div>'`)

      expectReferences(
        result,
        [['unresolved', 'classes', String.raw`cl\u0061sses`]],
        result.component,
      )
    })

    it('preserves ownership of empty unresolved bindings', () => {
      const result = inline('`<div [class]=""></div>`')

      expectReferences(result, [['unresolved', '[class]=""', '[class]=""']], result.component)
    })
  })
})

describe('class interpolation integration', () => {
  describe.each(['class', 'ngClass', 'attr.class'])('interpolation target %s', (target) => {
    it('extracts statically analyzable expressions', () => {
      const result = external(
        `<div ${target}="card {{ enabled ? 'active' : 'hidden' }} surface"></div>`,
      )

      expect(result.diagnostics).toEqual([])
      expectReferences(result, [
        ['static', 'card', 'card'],
        ['possible', 'active', 'active'],
        ['possible', 'hidden', 'hidden'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('preserves combined dynamic tokens', () => {
      const result = external(`<div ${target}="card-{{ variant }} surface"></div>`)

      expectReferences(result, [
        ['unresolved', 'card-{{ variant }}', 'card-{{ variant }}'],
        ['static', 'surface', 'surface'],
      ])
    })

    it.each(["['card', 'surface']", '{ active: enabled }'])(
      'preserves interpolated collection %j as unresolved',
      (expression) => {
        const result = external(`<div ${target}="{{ ${expression} }}"></div>`)

        expect(result.diagnostics).toEqual([])
        expectReferences(result, [['unresolved', expression, expression]])
      },
    )

    it('maps entity-encoded separators and expressions', () => {
      const result = external(`<div ${target}="card&#32;{{ v&#97;riant }}&#32;surface"></div>`)

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['unresolved', 'v&#97;riant', 'v&#97;riant'],
        ['static', 'surface', 'surface'],
      ])
    })

    it('omits empty interpolated strings', () => {
      const result = external(`<div ${target}="{{ '' }}"></div>`)

      expectReferences(result, [])
    })
  })

  describe('authored markup boundaries', () => {
    it('does not extract unrelated interpolated attributes', () => {
      const result = external('<div title="card {{ variant }}" id="{{ identifier }}"></div>')

      expectReferences(result, [])
    })

    it('does not extract interpolation inside non-bindable content', () => {
      const result = external(
        '<section ngNonBindable><div class="card {{ variant }}"></div></section>',
      )

      expectReferences(result, [])
    })

    it('does not duplicate interpolation on structural directive hosts', () => {
      const result = external('<div *ngIf="visible" class="card {{ variant }}"></div>')

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
      ])
    })

    it('extracts interpolation inside control-flow blocks', () => {
      const result = external('@if (visible) { <div class="card {{ variant }}"></div> }')

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
      ])
    })

    it('preserves authored order across binding forms', () => {
      const result = external(
        `<div class="card {{ variant }}" [ngClass]="'surface'"></div>` +
          `<p attr.class="{{ state }}"></p>`,
      )

      expectReferences(result, [
        ['static', 'card', 'card'],
        ['unresolved', 'variant', 'variant'],
        ['static', 'surface', 'surface'],
        ['unresolved', 'state', 'state'],
      ])
    })
  })

  describe('inline template source mapping', () => {
    it('maps static tokens and dynamic expressions to TypeScript', () => {
      const result = inline(String.raw`'<div class="c\u0061rd {{ v\u0061riant }} surface"></div>'`)

      expectReferences(
        result,
        [
          ['static', 'card', String.raw`c\u0061rd`],
          ['unresolved', 'variant', String.raw`v\u0061riant`],
          ['static', 'surface', 'surface'],
        ],
        result.component,
      )
    })

    it('maps TypeScript escapes and HTML entities together', () => {
      const result = inline(String.raw`'<div class="c\u0061rd&#32;{{ v&#97;riant }}"></div>'`)

      expectReferences(
        result,
        [
          ['static', 'card', String.raw`c\u0061rd`],
          ['unresolved', 'v&#97;riant', 'v&#97;riant'],
        ],
        result.component,
      )
    })

    it('maps interpolated string literal escapes across both layers', () => {
      const result = inline(String.raw`'<div class="{{ &quot;c\\u0061rd&quot; }}"></div>'`)

      expectReferences(result, [['static', 'card', String.raw`c\\u0061rd`]], result.component)
    })

    it('preserves combined tokens with original TypeScript locations', () => {
      const result = inline(String.raw`'<div class="c\u0061rd-{{ v\u0061riant }}"></div>'`)

      expectReferences(
        result,
        [['unresolved', 'card-{{ variant }}', String.raw`c\u0061rd-{{ v\u0061riant }}`]],
        result.component,
      )
    })

    it('maps encoded interpolation delimiters across both layers', () => {
      const result = inline(
        String.raw`'<div class="c\u0061rd-&#123;&#123; variant &#125;&#125;"></div>'`,
      )

      expectReferences(
        result,
        [
          [
            'unresolved',
            'card-&#123;&#123; variant &#125;&#125;',
            String.raw`c\u0061rd-&#123;&#123; variant &#125;&#125;`,
          ],
        ],
        result.component,
      )
    })
  })

  describe('component ownership', () => {
    it('preserves external template ownership for all reference kinds', () => {
      const document: SourceDocument = {
        uri: 'file:///card.component.ts',
        languageId: 'typescript',
        content: 'class CardComponent {}',
      }

      const component = createSourceLocationResolver(document)(0, document.content.length)

      const result = external(
        `<div class="card {{ enabled ? 'active' : 'hidden' }} prefix-{{ variant }}"></div>`,
        component,
      )

      expectReferences(
        result,
        [
          ['static', 'card', 'card'],
          ['possible', 'active', 'active'],
          ['possible', 'hidden', 'hidden'],
          ['unresolved', 'prefix-{{ variant }}', 'prefix-{{ variant }}'],
        ],
        component,
      )
    })
  })

  describe('conservative fallback', () => {
    it('preserves the full attribute value when interpolation evidence is inconsistent', () => {
      const value = 'card {{ variant }}'
      const result = external(`<div class="${value}"></div>`)
      const resolution = requireValue(result.resolutions[0])

      if (resolution.status !== 'dynamic' || resolution.correlation.status !== 'resolved') {
        throw new Error('Expected a resolved Angular binding')
      }

      const ast = resolution.correlation.expression.ast

      Object.assign(ast, { strings: ['different ', ''] })

      expectReferences(
        {
          ...result,
          classReferences: [...extractClassBinding(resolution, result.source)],
        },
        [['unresolved', value, value]],
      )
    })

    it('preserves the full value when interpolation source mapping fails', () => {
      const value = 'card {{ variant }}'
      const result = external(`<div class="${value}"></div>`)
      const resolution = requireValue(result.resolutions[0])

      const source: AngularTemplateSource = {
        ...result.source,
        read(start, end) {
          const text = result.source.read(start, end)

          return text === value ? 'mismatch' : text
        },
      }

      const references = extractClassBinding(resolution, source)

      expect(references).toEqual([
        {
          kind: 'unresolved',
          expression: 'mismatch',
          location: result.source.location(12, 12 + value.length),
        },
      ])
    })
  })
})

describe('Angular class-toggle contributions', () => {
  it.each([
    ['true', ['enable']],
    ['false', ['disable']],
    ['null', ['disable']],
    ['undefined', ['defer']],
    ['0', ['disable']],
    ['1', ['enable']],
    ["''", ['disable']],
    ["'active'", ['enable']],
    ['((undefined))', ['defer']],
    ['enabled', ['enable', 'disable', 'defer']],
    ['state.enabled', ['enable', 'disable', 'defer']],
  ] satisfies [string, string[]][])('preserves operations for %j', (expression, operations) => {
    for (const target of ['[class.card]', 'bind-class.card']) {
      const result = external(`<div ${target}="${expression}"></div>`)

      expect(result.diagnostics).toEqual([])
      expect(result.resolutions).toHaveLength(1)

      expect(
        analyzeClassToggleContribution(requireValue(result.resolutions[0]), result.source),
      ).toEqual({
        operations: new Map([['card', operations]]),
        complete: true,
      })
    }
  })

  it.each([
    'class="card"',
    '[class]="classes"',
    '[ngClass]="classes"',
    '[attr.class]="classes"',
    '[title]="title"',
  ])('does not interpret %s as a class toggle', (attribute) => {
    const result = external(`<div ${attribute}></div>`)

    expect(
      analyzeClassToggleContribution(requireValue(result.resolutions[0]), result.source),
    ).toBeUndefined()
  })
})

describe('Angular class-map binding contributions', () => {
  it.each([
    [
      '[class]',
      "'card active'",
      [
        ['card', ['enable']],
        ['active', ['enable']],
      ],
      true,
    ],
    [
      '[ngClass]',
      "'card active'",
      [
        ['card', ['enable']],
        ['active', ['enable']],
      ],
      true,
    ],
    ['[class]', '{ card: false }', [['card', ['disable']]], true],
    ['[ngClass]', '{ card: false }', [['card', ['disable']]], true],
    ['[class]', '{ card: undefined }', [['card', ['defer']]], true],
    ['[ngClass]', '{ card: undefined }', [['card', ['disable']]], true],
    ['[class]', "['card active']", [], true],
    [
      '[ngClass]',
      "['card active']",
      [
        ['card', ['enable']],
        ['active', ['enable']],
      ],
      true,
    ],
    ['bind-class', "'card'", [['card', ['enable']]], true],
    ['bind-ngClass', "'card'", [['card', ['enable']]], true],
    ['[class]', 'classes', [], false],
    ['[ngClass]', 'classes', [], false],
    ['[class]', '[]', [], true],
    ['[ngClass]', '{}', [], true],
  ] satisfies [string, string, [string, string[]][], boolean][])(
    'preserves %s contribution for %j',
    (target, expression, operations, complete) => {
      const result = external(`<div ${target}="${expression}"></div>`)

      expect(result.diagnostics).toEqual([])
      expect(result.resolutions).toHaveLength(1)

      expect(
        analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source),
      ).toEqual({
        operations: new Map(operations),
        complete,
        ...((target === '[ngClass]' &&
          ['{ card: false }', '{ card: undefined }', '{}', "'card active'"].includes(expression)) ||
        (target === 'bind-ngClass' && expression === "'card'")
          ? {
              rawKeys: {
                operations: new Map(operations),
                complete: true,
              },
            }
          : target === '[ngClass]' && expression === "['card active']"
            ? {
                rawKeys: {
                  operations: new Map([['card active', ['enable']]]),
                  complete: true,
                },
              }
            : {}),
      })
    },
  )

  it.each(['class="card"', '[class.card]="enabled"', '[attr.class]="classes"', '[title]="title"'])(
    'does not interpret %s as a class-map binding',
    (attribute) => {
      const result = external(`<div ${attribute}></div>`)

      expect(
        analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source),
      ).toBeUndefined()
    },
  )

  it.each([
    ['card {{ false }}', ['card', 'false'], true],
    ['card {{ true }}', ['card', 'true'], true],
    ['card {{ 42 }}', ['card', '42'], true],
    ['card {{ null }}', ['card'], true],
    ['card {{ undefined }}', ['card'], true],
    ["card-{{ 'active' }}", ['card-active'], true],
    ["card-{{ 'active' }}-large", ['card-active-large'], true],
    ["{{ 'card' }}{{ '-active' }}", ['card-active'], true],
    ["card {{ 'active hidden' }}", ['card', 'active', 'hidden'], true],
    ['card {{ variant }}', ['card'], false],
    ['card-{{ variant }}', [], false],
    ['card {{ variant }} active', ['card', 'active'], false],
    ['card-{{ variant }}-active', [], false],
    ['{{ variant }}', [], false],
    ["{{ '' }}", [], true],
    ["card {{ 'card' }}", ['card'], true],
    ['card {{ first }}{{ second }} active', ['card', 'active'], false],
  ] satisfies [string, string[], boolean][])(
    'preserves interpolation contributions for %j',
    (value, names, complete) => {
      for (const target of ['class', 'ngClass']) {
        const result = external(`<div ${target}="${value}"></div>`)

        expect(result.diagnostics).toEqual([])
        expect(result.resolutions).toHaveLength(1)

        expect(
          analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source),
        ).toEqual({
          operations: new Map(names.map((name) => [name, ['enable']])),
          complete,
          ...(target === 'ngClass'
            ? {
                rawKeys: {
                  operations: new Map(names.map((name) => [name, ['enable']])),
                  complete,
                },
              }
            : {}),
        })
      }
    },
  )
})

describe('Angular class attribute replacement', () => {
  it.each([
    ["'card active'", ['card', 'active'], true],
    ["'card card'", ['card'], true],
    ["''", [], true],
    ['true', ['true'], true],
    ['false', ['false'], true],
    ['0', ['0'], true],
    ['42', ['42'], true],
    ['null', [], true],
    ['undefined', [], true],
    ['((false))', ['false'], true],
    ['((null))', [], true],
    ["'card-' + 'active'", ['card-active'], true],
    ["'card' + ' active'", ['card', 'active'], true],
    ["`card-${'active'}`", ['card-active'], true],
    ['classes', [], false],
    ['state.classes', [], false],
    ["'card-' + variant", [], false],
    ["['card']", [], false],
    ['{ card: true }', [], false],
  ] satisfies [string, string[], boolean][])(
    'preserves replacement evidence for %j',
    (expression, established, complete) => {
      for (const target of ['[attr.class]', 'bind-attr.class']) {
        const result = external(`<div ${target}="${expression}"></div>`)

        expect(result.diagnostics).toEqual([])
        expect(result.resolutions).toHaveLength(1)

        expect(
          analyzeClassAttributeReplacement(requireValue(result.resolutions[0]), result.source),
        ).toEqual({
          established,
          possible: [],
          complete,
        })
      }
    },
  )

  it.each([
    'class="card"',
    '[class]="classes"',
    '[ngClass]="classes"',
    '[class.card]="enabled"',
    '[attr.title]="title"',
    'class="card {{ variant }}"',
  ])('does not interpret %s as attribute replacement', (attribute) => {
    const result = external(`<div ${attribute}></div>`)

    expect(
      analyzeClassAttributeReplacement(requireValue(result.resolutions[0]), result.source),
    ).toBeUndefined()
  })
})

describe('NgClass interpolation whitespace', () => {
  it.each([
    ["card\u00a0{{ 'active' }}", ['card', 'active'], true],
    ["card\u2003{{ 'active' }}", ['card', 'active'], true],
    ["{{ 'card\\u00a0active' }}", ['card', 'active'], true],
    ["{{ 'card\\u000bactive' }}", ['card', 'active'], true],
    ["{{ 'card\\tactive' }}", ['card', 'active'], true],
    ['card&#160;{{ variant }}', ['card'], false],
    ['{{ variant }}&#160;active', ['active'], false],
    ['card\u2003{{ variant }}\u2003active', ['card', 'active'], false],
    ['card{{ variant }}\u00a0active', ['active'], false],
    ['card\u00a0{{ variant }}-active', ['card'], false],
    ["card\u00a0{{ '' }}", ['card'], true],
    ["{{ 'card' }}\u00a0{{ 'active' }}", ['card', 'active'], true],
  ] satisfies [string, string[], boolean][])(
    'preserves directive whitespace semantics for %j',
    (value, names, complete) => {
      const result = external(`<div ngClass="${value}"></div>`)
      const operations = new Map(names.map((name) => [name, ['enable']]))

      expect(result.diagnostics).toEqual([])

      expect(
        analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source),
      ).toEqual({
        operations,
        complete,
        rawKeys: {
          operations,
          complete,
        },
      })
    },
  )

  it.each([
    ["card\u00a0{{ 'active' }}", ['card\u00a0active'], true],
    ['card\u00a0{{ variant }}', [], false],
    ["{{ 'card\\u00a0active' }}", ['card\u00a0active'], true],
  ] satisfies [string, string[], boolean][])(
    'preserves native whitespace semantics for %j',
    (value, names, complete) => {
      const result = external(`<div class="${value}"></div>`)

      expect(result.diagnostics).toEqual([])

      expect(
        analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source),
      ).toEqual({
        operations: new Map(names.map((name) => [name, ['enable']])),
        complete,
      })
    },
  )
})

describe('intercepted class binding contributions', () => {
  it.each([
    ["'active'", null, ['active']],
    ["'active'", '', ['active']],
    ["'active'", 'card', ['card', 'active']],
    ['false', 'card', ['card']],
    ['false', '', []],
    ['null', null, []],
    ['42', 'card', ['card', '42']],
    ["['active', 'selected']", 'card', ['card', 'active,selected']],
    ['{ active: true }', 'card', ['card', '[object', 'Object]']],
    ["true ? 'active' : 'selected'", 'card', ['card', 'active']],
  ] satisfies [string, string | null, string[]][])(
    'preserves intercepted contribution for %s with prefix %s',
    (expression, staticPrefix, names) => {
      const result = external(`<div [class]="${expression}"></div>`)
      const operations = new Map(names.map((name) => [name, ['enable']]))

      expect(result.diagnostics).toEqual([])

      expect(
        analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source, {
          staticPrefix,
        }),
      ).toEqual({
        operations,
        complete: true,
        rawKeys: {
          operations,
          complete: true,
        },
      })
    },
  )

  it.each([
    ['42', null],
    ['42', ''],
    ['false', null],
    ['{}', null],
    ['[]', ''],
    ['unknown', 'card'],
    ["'active'", undefined],
  ] satisfies [string, string | null | undefined][])(
    'preserves uncertainty for %s with prefix %s',
    (expression, staticPrefix) => {
      const result = external(`<div [class]="${expression}"></div>`)

      expect(
        analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source, {
          staticPrefix,
        }),
      ).toMatchObject({
        operations: new Map(),
        complete: false,
      })
    },
  )

  it('does not apply interception to the ngClass input itself', () => {
    const result = external('<div [ngClass]="{ active: true }"></div>')
    const resolution = requireValue(result.resolutions[0])

    expect(
      analyzeClassBindingContribution(resolution, result.source, {
        staticPrefix: 'card',
      }),
    ).toEqual(analyzeClassBindingContribution(resolution, result.source))
  })

  it.each([
    ["card {{ 'active' }}", null, ['card', 'active'], true],
    ["{{ 'active' }}", '', ['active'], true],
    ["{{ 'active' }}", 'card', ['card', 'active'], true],
    ['{{ false }}', null, ['false'], true],
    ['{{ false }}', '', ['false'], true],
    ['{{ false }}', 'card', ['card', 'false'], true],
    ['{{ 42 }}', 'card', ['card', '42'], true],
    ['{{ null }}', 'card', ['card'], true],
    ['{{ undefined }}', null, [], true],
    ["{{ '' }}", '', [], true],
    ["{{ 'card' }}", 'card', ['card'], true],
    ["{{ 'active' }}", 'card card', ['card', 'active'], true],
    ["{{ 'card\u00a0active' }}", null, ['card', 'active'], true],
    ['{{ variant }}', 'card', ['card'], false],
    ['active {{ variant }}', 'card', ['card', 'active'], false],
    ['{{ variant }} active', 'card', ['card', 'active'], false],
    ['{{ variant }}-active', 'card', ['card'], false],
    ['active-{{ variant }}', 'card', ['card'], false],
    ['{{ variant }}', null, [], false],
  ] satisfies [string, string | null, string[], boolean][])(
    'preserves intercepted interpolation for %j with prefix %s',
    (value, staticPrefix, names, complete) => {
      const result = external(`<div class="${value}"></div>`)
      const operations = new Map(names.map((name) => [name, ['enable']]))

      expect(result.diagnostics).toEqual([])

      expect(
        analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source, {
          staticPrefix,
        }),
      ).toEqual({
        operations,
        complete,
        rawKeys: {
          operations,
          complete,
        },
      })
    },
  )

  it('preserves uncertainty for an unknown intercepted interpolation prefix', () => {
    const result = external('<div class="card {{ \'active\' }}"></div>')

    expect(
      analyzeClassBindingContribution(requireValue(result.resolutions[0]), result.source, {
        staticPrefix: undefined,
      }),
    ).toEqual({
      operations: new Map(),
      complete: false,
    })
  })
})
