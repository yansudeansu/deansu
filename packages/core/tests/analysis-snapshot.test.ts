import type {
  FrameworkAnalysisResult,
  SelectorTest,
  SourceLocation,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { snapshotFrameworkResult, snapshotStylingResult } from '../src/analysis-snapshot.js'

const cssUri = 'file:///styles.css'
const htmlUri = 'file:///index.html'

function createLocation(uri: string, start: number, end: number): SourceLocation {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function expectDeepFrozen(value: unknown): void {
  if (typeof value !== 'object' || value === null) {
    return
  }

  expect(Object.isFrozen(value)).toBe(true)

  Object.values(value).forEach(expectDeepFrozen)
}

function createStylingResult() {
  const selector = {
    text: '.button',
    location: createLocation(cssUri, 0, 7),
    specificity: [0, 1, 0] as [number, number, number],
    subject: { pseudoElement: null },
    pattern: [
      {
        combinator: null,
        tests: [{ kind: 'class', name: 'button' }] as SelectorTest[],
      },
    ],
    pseudos: [
      {
        kind: 'pseudo-class' as const,
        name: 'deep',
        location: createLocation(cssUri, 7, 20),
        argument: {
          text: '.label',
          location: createLocation(cssUri, 13, 19),
        },
      },
      {
        kind: 'pseudo-class' as const,
        name: 'hover',
        location: createLocation(cssUri, 20, 26),
      },
    ],
    attributes: [
      {
        name: 'data-v-example',
        location: createLocation(cssUri, 26, 42),
        matcher: null,
        value: null,
        flags: null,
      },
    ],
    provenance: { kind: 'authored' as const },
  }

  const declaration = {
    property: '--brand',
    normalizedProperty: '--brand',
    value: 'red',
    important: false,
    location: createLocation(cssUri, 10, 22),
    propertyLocation: createLocation(cssUri, 10, 17),
    valueLocation: createLocation(cssUri, 19, 22),
    provenance: { kind: 'authored' as const },
  }

  const context = {
    selectors: [selector],
    selectorOrigin: 'authored' as const,
    conditions: [
      {
        kind: 'media' as const,
        text: '@media screen',
        mediaType: 'screen' as const,
        location: createLocation(cssUri, 0, 13),
      },
    ],
    scopes: [{ kind: 'global' as const }],
    layers: [],
    nesting: [],
    location: createLocation(cssUri, 0, 25),
  }

  return {
    documentUri: cssUri,
    status: 'partial',
    diagnostics: [
      {
        code: 'example-warning',
        severity: 'warning',
        message: 'Example diagnostic',
        source: 'css',
        location: createLocation(cssUri, 0, 7),
        relatedLocations: [createLocation(cssUri, 10, 22)],
      },
    ],
    rules: [
      {
        ...context,
        declarations: [declaration],
        provenance: { kind: 'authored' },
      },
    ],
    classDefinitions: [
      {
        name: 'button',
        location: selector.location,
        selectorLocation: selector.location,
        scopes: context.scopes,
        provenance: { kind: 'authored' },
      },
    ],
    imports: [
      {
        specifier: './theme.css',
        location: createLocation(cssUri, 0, 30),
        specifierLocation: createLocation(cssUri, 8, 21),
        modifiers: 'screen',
        placement: 'leading',
      },
    ],
    customProperties: {
      definitions: [
        {
          name: '--brand',
          location: declaration.propertyLocation,
          declaration,
          context,
        },
      ],
      references: [],
    },
  } satisfies StylingAnalysisResult
}

function createFrameworkResult() {
  const attribute = {
    name: 'class',
    value: 'button',
    location: createLocation(htmlUri, 5, 19),
    nameLocation: createLocation(htmlUri, 5, 10),
    valueLocation: createLocation(htmlUri, 12, 18),
  }

  const element = {
    origin: 'authored' as const,
    tagName: 'div',
    namespace: 'http://www.w3.org/1999/xhtml',
    location: createLocation(htmlUri, 0, 26),
    startTagLocation: createLocation(htmlUri, 0, 20),
    endTagLocation: createLocation(htmlUri, 20, 26),
    attributes: [attribute],
    children: [
      {
        origin: 'authored' as const,
        tagName: 'span',
        location: createLocation(htmlUri, 20, 20),
        attributes: [{ name: 'hidden', value: '' }],
        children: [],
      },
    ],
    templateContent: [
      {
        origin: 'authored' as const,
        tagName: 'button',
        location: createLocation(htmlUri, 20, 20),
        attributes: [],
        children: [],
      },
    ],
  }

  return {
    documentUri: htmlUri,
    status: 'complete',
    diagnostics: [],
    classReferences: [
      {
        kind: 'static',
        name: 'button',
        location: createLocation(htmlUri, 12, 18),
      },
    ],
    styleBlocks: [
      {
        languageId: 'css',
        location: createLocation(htmlUri, 30, 45),
        scopes: [
          {
            kind: 'component',
            owner: createLocation(htmlUri, 0, 50),
          },
        ],
      },
    ],
    externalStyleReferences: [
      {
        specifier: './theme.css',
        languageId: 'css',
        location: createLocation(htmlUri, 51, 80),
        specifierLocation: createLocation(htmlUri, 63, 74),
        scopes: [
          {
            kind: 'component',
            owner: createLocation(htmlUri, 0, 80),
          },
        ],
      },
    ],
    externalTemplateReferences: [
      {
        specifier: './template.html',
        languageId: 'html',
        location: createLocation(htmlUri, 81, 102),
        specifierLocation: createLocation(htmlUri, 86, 101),
        component: createLocation(htmlUri, 0, 110),
      },
    ],
    elements: [
      {
        origin: 'implicit',
        tagName: 'html',
        attributes: [],
        children: [element],
      },
    ],
  } satisfies FrameworkAnalysisResult
}

describe('snapshotStylingResult', () => {
  it('preserves complete normalized styling information', () => {
    const result = createStylingResult()
    const snapshot = snapshotStylingResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toBe(result)
    expect(snapshot.rules).not.toBe(result.rules)
    expect(snapshot.classDefinitions).not.toBe(result.classDefinitions)
    expect(snapshot.customProperties).not.toBe(result.customProperties)
    expect(snapshot.imports).not.toBe(result.imports)
    expectDeepFrozen(snapshot)
  })

  it('isolates cached styling information from external mutations', () => {
    const result = createStylingResult()
    const snapshot = snapshotStylingResult(result)

    const rule = result.rules[0]
    const declaration = rule?.declarations[0]
    const selector = rule?.selectors[0]
    const diagnostic = result.diagnostics[0]
    const definition = result.classDefinitions[0]

    if (!declaration || !selector || !diagnostic || !definition) {
      throw new Error('Expected styling findings')
    }

    declaration.value = 'blue'
    selector.text = '.card'
    selector.specificity[1] = 5

    const compound = selector.pattern[0]

    if (!compound) {
      throw new Error('Expected selector pattern')
    }

    compound.tests[0] = { kind: 'class', name: 'changed' }
    compound.tests.push({ kind: 'hover' })
    selector.pattern.length = 0

    const pseudo = selector.pseudos[0]
    const attribute = selector.attributes[0]

    if (!pseudo?.argument || !attribute) {
      throw new Error('Expected selector syntax')
    }

    pseudo.name = 'global'
    pseudo.location = createLocation(cssUri, 0, 1)
    pseudo.argument.text = '.changed'
    pseudo.argument.location = createLocation(cssUri, 0, 1)
    attribute.name = 'data-v-changed'
    attribute.location = createLocation(cssUri, 0, 1)
    selector.pseudos.length = 0
    selector.attributes.length = 0
    diagnostic.message = 'Modified diagnostic'
    definition.name = 'card'
    result.customProperties.definitions.length = 0

    const stylesheetImport = result.imports[0]

    if (!stylesheetImport) {
      throw new Error('Expected stylesheet import')
    }

    stylesheetImport.specifier = './changed.css'
    stylesheetImport.modifiers = 'print'
    stylesheetImport.location = createLocation(cssUri, 0, 1)
    stylesheetImport.specifierLocation = createLocation(cssUri, 0, 1)
    result.imports.length = 0

    expect(snapshot.imports).toEqual([
      {
        specifier: './theme.css',
        location: createLocation(cssUri, 0, 30),
        specifierLocation: createLocation(cssUri, 8, 21),
        modifiers: 'screen',
        placement: 'leading',
      },
    ])

    expect(snapshot.rules[0]?.declarations[0]?.value).toBe('red')
    expect(snapshot.rules[0]?.selectors[0]?.text).toBe('.button')
    expect(snapshot.rules[0]?.selectors[0]?.specificity).toEqual([0, 1, 0])

    const cachedSelector = snapshot.rules[0]?.selectors[0]

    expect(cachedSelector?.pattern).toEqual([
      {
        combinator: null,
        tests: [{ kind: 'class', name: 'button' }],
      },
    ])

    expect(cachedSelector?.pseudos).toEqual([
      {
        kind: 'pseudo-class',
        name: 'deep',
        location: createLocation(cssUri, 7, 20),
        argument: {
          text: '.label',
          location: createLocation(cssUri, 13, 19),
        },
      },
      {
        kind: 'pseudo-class',
        name: 'hover',
        location: createLocation(cssUri, 20, 26),
      },
    ])
    expect(cachedSelector?.attributes).toEqual([
      {
        name: 'data-v-example',
        location: createLocation(cssUri, 26, 42),
        matcher: null,
        value: null,
        flags: null,
      },
    ])
    expect(snapshot.diagnostics[0]?.message).toBe('Example diagnostic')
    expect(snapshot.classDefinitions[0]?.name).toBe('button')
    expect(snapshot.customProperties?.definitions).toHaveLength(1)
  })

  it('preserves absent selector syntax', () => {
    const result = createStylingResult()
    const rule = result.rules[0]
    const selector = rule?.selectors[0]

    if (!rule || !selector) {
      throw new Error('Expected selector')
    }

    const selectorWithoutSyntax = {
      text: selector.text,
      location: selector.location,
      specificity: selector.specificity,
      subject: selector.subject,
      provenance: selector.provenance,
    }

    const snapshot = snapshotStylingResult({
      ...result,
      rules: [{ ...rule, selectors: [selectorWithoutSyntax] }],
    })

    const cachedSelector = snapshot.rules[0]?.selectors[0]

    expect(cachedSelector).toEqual(selectorWithoutSyntax)
    expect(cachedSelector).not.toHaveProperty('pseudos')
    expect(cachedSelector).not.toHaveProperty('attributes')
    expect(cachedSelector).not.toHaveProperty('pattern')
    expectDeepFrozen(snapshot)
  })

  it('preserves explicitly empty selector syntax', () => {
    const result = createStylingResult()
    const selector = result.rules[0]?.selectors[0]

    if (!selector) {
      throw new Error('Expected selector')
    }

    selector.pseudos.length = 0
    selector.attributes.length = 0

    const snapshot = snapshotStylingResult(result)
    const cachedSelector = snapshot.rules[0]?.selectors[0]

    expect(cachedSelector?.pseudos).toEqual([])
    expect(cachedSelector?.attributes).toEqual([])
    expectDeepFrozen(snapshot)
  })

  it('preserves absent custom property findings and diagnostic locations', () => {
    const result = {
      documentUri: cssUri,
      status: 'failed',
      diagnostics: [
        {
          code: 'example-failure',
          severity: 'error',
          message: 'Analysis failed',
          source: 'css',
        },
      ],
      rules: [],
      classDefinitions: [],
    } satisfies StylingAnalysisResult

    const snapshot = snapshotStylingResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toHaveProperty('customProperties')
    expect(snapshot).not.toHaveProperty('imports')
    expect(snapshot.diagnostics[0]).not.toHaveProperty('location')
    expect(snapshot.diagnostics[0]).not.toHaveProperty('relatedLocations')
    expectDeepFrozen(snapshot)
  })

  it('preserves explicitly empty custom property findings', () => {
    const result = {
      documentUri: cssUri,
      status: 'complete',
      diagnostics: [],
      rules: [],
      classDefinitions: [],
      imports: [],
      customProperties: {
        definitions: [],
        references: [],
      },
    } satisfies StylingAnalysisResult

    const snapshot = snapshotStylingResult(result)

    expect(snapshot).toEqual(result)
    expectDeepFrozen(snapshot)
  })
})

describe('snapshotFrameworkResult', () => {
  it('preserves markup structure, attributes, references and stylesheets', () => {
    const result = createFrameworkResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toBe(result)
    expect(snapshot.elements).not.toBe(result.elements)
    expect(snapshot.classReferences).not.toBe(result.classReferences)
    expect(snapshot.styleBlocks).not.toBe(result.styleBlocks)
    expect(snapshot.externalStyleReferences).not.toBe(result.externalStyleReferences)
    expect(snapshot.externalTemplateReferences).not.toBe(result.externalTemplateReferences)
    expectDeepFrozen(snapshot)
  })

  it('isolates cached markup information from external mutations', () => {
    const result = createFrameworkResult()
    const snapshot = snapshotFrameworkResult(result)

    const element = result.elements[0]?.children[0]
    const attribute = element?.attributes[0]
    const reference = result.classReferences[0]
    const block = result.styleBlocks[0]
    const externalReference = result.externalStyleReferences[0]
    const scope = externalReference?.scopes[0]

    if (!element || !attribute || !reference || !block || !externalReference || !scope) {
      throw new Error('Expected framework findings')
    }

    attribute.value = 'card'
    element.tagName = 'section'
    element.children.length = 0
    element.templateContent.length = 0
    reference.name = 'card'
    block.languageId = 'scss'
    externalReference.specifier = './other.scss'
    externalReference.languageId = 'scss'
    externalReference.location = createLocation(htmlUri, 0, 1)
    externalReference.specifierLocation = createLocation(htmlUri, 0, 1)
    scope.owner = createLocation(htmlUri, 0, 1)
    externalReference.scopes.length = 0
    result.externalStyleReferences.length = 0

    const templateReference = result.externalTemplateReferences[0]

    if (!templateReference) {
      throw new Error('Expected external template reference')
    }

    templateReference.specifier = './changed.html'
    templateReference.languageId = 'pug'
    templateReference.location = createLocation(htmlUri, 0, 1)
    templateReference.specifierLocation = createLocation(htmlUri, 0, 1)
    templateReference.component = createLocation(htmlUri, 0, 1)
    result.externalTemplateReferences.length = 0

    expect(snapshot.externalTemplateReferences).toEqual([
      {
        specifier: './template.html',
        languageId: 'html',
        location: createLocation(htmlUri, 81, 102),
        specifierLocation: createLocation(htmlUri, 86, 101),
        component: createLocation(htmlUri, 0, 110),
      },
    ])

    const cachedElement = snapshot.elements?.[0]?.children[0]

    expect(cachedElement?.tagName).toBe('div')
    expect(cachedElement?.attributes[0]?.value).toBe('button')
    expect(cachedElement?.children).toHaveLength(1)
    expect(cachedElement?.templateContent).toHaveLength(1)
    expect(snapshot.classReferences[0]).toMatchObject({ name: 'button' })
    expect(snapshot.styleBlocks[0]?.languageId).toBe('css')
    expect(snapshot.externalStyleReferences).toEqual([
      {
        specifier: './theme.css',
        languageId: 'css',
        location: createLocation(htmlUri, 51, 80),
        specifierLocation: createLocation(htmlUri, 63, 74),
        scopes: [
          {
            kind: 'component',
            owner: createLocation(htmlUri, 0, 80),
          },
        ],
      },
    ])
  })

  it('preserves unavailable markup structure', () => {
    const result = {
      documentUri: htmlUri,
      status: 'failed',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [],
    } satisfies FrameworkAnalysisResult

    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toHaveProperty('elements')
    expect(snapshot).not.toHaveProperty('externalStyleReferences')
    expect(snapshot).not.toHaveProperty('externalTemplateReferences')
    expectDeepFrozen(snapshot)
  })

  it('preserves explicitly empty markup and external stylesheet references', () => {
    const result = {
      documentUri: htmlUri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [],
      externalStyleReferences: [],
      externalTemplateReferences: [],
      elements: [],
    } satisfies FrameworkAnalysisResult

    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expectDeepFrozen(snapshot)
  })
})

describe('location-aware styling snapshots', () => {
  const componentUri = 'file:///Button.vue'
  const offset = 100

  function mapLocation(location: SourceLocation): SourceLocation {
    if (location.uri !== cssUri) {
      return location
    }

    return createLocation(
      componentUri,
      location.range.start.offset + offset,
      location.range.end.offset + offset,
    )
  }

  function createMappingFixture(): StylingAnalysisResult {
    const result = createStylingResult()
    const rule = result.rules[0]
    const definition = result.classDefinitions[0]
    const diagnostic = result.diagnostics[0]
    const selector = rule?.selectors[0]
    const declaration = rule?.declarations[0]

    if (!rule || !definition || !diagnostic || !selector || !declaration) {
      throw new Error('Expected styling findings')
    }

    const provenance = {
      kind: 'generated' as const,
      generator: 'example',
      originalLocations: [createLocation(cssUri, 0, 7), createLocation(htmlUri, 10, 20)],
    }

    const scopes = [
      { kind: 'global' as const },
      {
        kind: 'component' as const,
        owner: createLocation(cssUri, 0, 50),
      },
      {
        kind: 'css-scope' as const,
        text: '.container',
        location: createLocation(cssUri, 0, 10),
      },
      {
        kind: 'shadow-root' as const,
        owner: createLocation(htmlUri, 0, 50),
      },
      { kind: 'shadow-root' as const },
      {
        kind: 'css-module' as const,
        moduleUri: cssUri,
      },
      { kind: 'unknown' as const },
    ]

    const mappedSelector = {
      ...selector,
      provenance,
    }

    const mappedDeclaration = {
      ...declaration,
      provenance,
    }

    const context = {
      selectors: [mappedSelector],
      selectorOrigin: rule.selectorOrigin,
      conditions: rule.conditions,
      scopes,
      layers: [
        {
          name: 'components',
          location: createLocation(cssUri, 0, 10),
        },
        {
          name: null,
          location: createLocation(cssUri, 10, 20),
        },
      ],
      nesting: [
        {
          selectors: [mappedSelector],
          location: createLocation(cssUri, 0, 42),
        },
      ],
      location: rule.location,
    }

    const reference = {
      name: '--brand',
      location: createLocation(cssUri, 20, 27),
      functionLocation: createLocation(cssUri, 16, 33),
      declaration: mappedDeclaration,
      context,
    }

    return {
      ...result,
      diagnostics: [
        {
          ...diagnostic,
          relatedLocations: [...diagnostic.relatedLocations, createLocation(htmlUri, 0, 10)],
        },
      ],
      rules: [
        {
          ...context,
          declarations: [mappedDeclaration],
          provenance,
        },
      ],
      classDefinitions: [
        {
          ...definition,
          scopes,
          provenance,
        },
      ],
      customProperties: {
        definitions: [
          {
            name: '--brand',
            location: declaration.propertyLocation,
            declaration: mappedDeclaration,
            context,
          },
        ],
        references: [
          reference,
          {
            ...reference,
            fallback: {
              text: 'red',
              location: createLocation(cssUri, 29, 32),
            },
          },
        ],
      },
    }
  }

  it('translates every nested source location', () => {
    const result = createMappingFixture()
    const original = JSON.stringify(result)

    const expected: unknown = JSON.parse(
      JSON.stringify(result, (_key, value: unknown) => {
        if (
          typeof value === 'object' &&
          value !== null &&
          'uri' in value &&
          'range' in value &&
          value.uri === cssUri
        ) {
          return mapLocation(value as SourceLocation)
        }

        return value
      }),
    )

    const snapshot = snapshotStylingResult(result, mapLocation)

    expect(snapshot).toEqual(expected)
    expect(JSON.stringify(result)).toBe(original)
    expectDeepFrozen(snapshot)
  })

  it('preserves locations belonging to other documents', () => {
    const snapshot = snapshotStylingResult(createMappingFixture(), mapLocation)

    expect(snapshot.diagnostics[0]?.relatedLocations).toContainEqual(createLocation(htmlUri, 0, 10))

    expect(snapshot.rules[0]?.provenance).toMatchObject({
      kind: 'generated',
      originalLocations: [createLocation(componentUri, 100, 107), createLocation(htmlUri, 10, 20)],
    })
  })

  it('does not implicitly change document or module identity', () => {
    const snapshot = snapshotStylingResult(createMappingFixture(), mapLocation)

    expect(snapshot.documentUri).toBe(cssUri)
    expect(snapshot.rules[0]?.scopes).toContainEqual({
      kind: 'css-module',
      moduleUri: cssUri,
    })
  })

  it('freezes locations returned by the mapper without freezing its input', () => {
    const location = createLocation(componentUri, 100, 107)
    const snapshot = snapshotStylingResult(createStylingResult(), () => location)

    expect(snapshot.rules[0]?.location).toEqual(location)
    expect(snapshot.rules[0]?.location).not.toBe(location)
    expect(Object.isFrozen(location)).toBe(false)
    expectDeepFrozen(snapshot)
  })

  it('preserves unavailable optional findings during translation', () => {
    const result: StylingAnalysisResult = {
      documentUri: cssUri,
      status: 'failed',
      diagnostics: [
        {
          code: 'example-failure',
          severity: 'error',
          message: 'Analysis failed',
          source: 'css',
        },
      ],
      rules: [],
      classDefinitions: [],
    }

    const snapshot = snapshotStylingResult(result, mapLocation)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toHaveProperty('customProperties')
    expect(snapshot).not.toHaveProperty('imports')
    expect(snapshot.diagnostics[0]).not.toHaveProperty('location')
    expect(snapshot.diagnostics[0]).not.toHaveProperty('relatedLocations')
    expectDeepFrozen(snapshot)
  })
})
