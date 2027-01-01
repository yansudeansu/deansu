import type {
  ExternalTemplateAnalysisResult,
  FrameworkAnalysisResult,
  SelectorTest,
  SourceLocation,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import {
  snapshotExternalTemplateResult,
  snapshotFrameworkResult,
  snapshotStylingResult,
} from '../src/analysis-snapshot.js'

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
    combinators: [
      {
        name: '>',
        location: createLocation(cssUri, 26, 27),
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

describe('Recursive selector snapshots', () => {
  function createFunctionalResult() {
    const result = createStylingResult()
    const selector = result.rules[0]?.selectors[0]
    const compound = selector?.pattern[0]

    if (!compound) {
      throw new Error('Expected selector pattern')
    }

    const leaf = { kind: 'class' as const, name: 'disabled' }
    const leafTests: SelectorTest[] = [leaf]
    const leafCompound = {
      combinator: null,
      tests: leafTests,
    }
    const leafPattern = [leafCompound]
    const alternatives = [
      leafPattern,
      [
        {
          combinator: null,
          tests: [{ kind: 'class', name: 'hidden' }] as SelectorTest[],
        },
      ],
    ]
    const inner = {
      kind: 'functional' as const,
      name: 'is' as const,
      selectors: alternatives,
    }
    const outerTests: SelectorTest[] = [inner]
    const outerPattern = [
      {
        combinator: null,
        tests: outerTests,
      },
    ]
    const outer = {
      kind: 'functional' as const,
      name: 'not' as const,
      selectors: [outerPattern],
    }

    compound.tests.push(outer)

    return {
      result,
      leaf,
      leafTests,
      leafPattern,
      alternatives,
      outerTests,
      outerPattern,
      outer,
    }
  }

  it('preserves and deeply freezes nested functional selectors', () => {
    const { result, outer } = createFunctionalResult()
    const snapshot = snapshotStylingResult(result)
    const pattern = snapshot.rules[0]?.selectors[0]?.pattern
    const functional = pattern?.[0]?.tests[1]

    expect(snapshot).toEqual(result)
    expect(functional).toEqual(outer)
    expect(functional).not.toBe(outer)
    expectDeepFrozen(snapshot)
  })

  it('isolates nested selector evidence from adapter mutations', () => {
    const fixture = createFunctionalResult()
    const snapshot = snapshotStylingResult(fixture.result)
    const expected = createFunctionalResult().result

    fixture.leaf.name = 'changed'
    fixture.leafTests.push({ kind: 'hover' })
    fixture.leafPattern.length = 0
    fixture.alternatives.length = 0
    fixture.outerTests.length = 0
    fixture.outerPattern.length = 0
    fixture.outer.selectors.length = 0

    expect(snapshot).toEqual(expected)
    expectDeepFrozen(snapshot)
  })
})

describe('Structural selector snapshots', () => {
  function createStructuralResult() {
    const result = createStylingResult()
    const compound = result.rules[0]?.selectors[0]?.pattern[0]

    if (!compound) {
      throw new Error('Expected selector pattern')
    }

    const leaf = { kind: 'class' as const, name: 'disabled' }
    const leafTests: SelectorTest[] = [leaf]
    const leafPattern = [{ combinator: null, tests: leafTests }]
    const functional = {
      kind: 'functional' as const,
      name: 'not' as const,
      selectors: [leafPattern],
    }
    const filteredTests: SelectorTest[] = [functional]
    const filteredPattern = [{ combinator: null, tests: filteredTests }]
    const selection = {
      kind: 'filtered' as const,
      selectors: [filteredPattern],
    }
    const constraint = {
      kind: 'position' as const,
      direction: 'forward' as const,
      a: 2,
      b: 1,
    }
    const structural = {
      kind: 'structural' as const,
      selection,
      constraint,
    }

    compound.tests.push(structural)

    return {
      result,
      leaf,
      leafTests,
      leafPattern,
      functional,
      filteredTests,
      filteredPattern,
      selection,
      constraint,
      structural,
    }
  }

  it.each(['all', 'same-type'] as const)('preserves and freezes %s sibling selection', (kind) => {
    const result = createStylingResult()
    const compound = result.rules[0]?.selectors[0]?.pattern[0]

    if (!compound) {
      throw new Error('Expected selector pattern')
    }

    const structural = {
      kind: 'structural' as const,
      selection: { kind },
      constraint: { kind: 'only' as const },
    }

    compound.tests.push(structural)

    const snapshot = snapshotStylingResult(result)
    const cached = snapshot.rules[0]?.selectors[0]?.pattern?.[0]?.tests[1]

    expect(snapshot).toEqual(result)
    expect(cached).toEqual(structural)
    expect(cached).not.toBe(structural)
    expectDeepFrozen(snapshot)
    expect(Object.isFrozen(structural.selection)).toBe(false)
    expect(Object.isFrozen(structural.constraint)).toBe(false)
  })

  it('preserves and deeply freezes filtered structural selectors', () => {
    const fixture = createStructuralResult()
    const snapshot = snapshotStylingResult(fixture.result)
    const cached = snapshot.rules[0]?.selectors[0]?.pattern?.[0]?.tests[1]

    expect(snapshot).toEqual(fixture.result)
    expect(cached).toEqual(fixture.structural)
    expect(cached).not.toBe(fixture.structural)
    expectDeepFrozen(snapshot)
  })

  it('isolates structural selector evidence from adapter mutations', () => {
    const fixture = createStructuralResult()
    const snapshot = snapshotStylingResult(fixture.result)
    const expected = createStructuralResult().result

    expect(Object.isFrozen(fixture.selection)).toBe(false)
    expect(Object.isFrozen(fixture.constraint)).toBe(false)
    expect(Object.isFrozen(fixture.leaf)).toBe(false)

    fixture.constraint.a = 3
    fixture.constraint.b = 5
    fixture.leaf.name = 'changed'
    fixture.leafTests.push({ kind: 'hover' })
    fixture.leafPattern.length = 0
    fixture.functional.selectors.length = 0
    fixture.filteredTests.length = 0
    fixture.filteredPattern.length = 0
    fixture.selection.selectors.length = 0

    expect(snapshot).toEqual(expected)
    expectDeepFrozen(snapshot)
  })
})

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

describe('Stylesheet discovery snapshots', () => {
  function createMappedStylesheetResult() {
    const uri = 'file:///card.component.ts'
    const component = createLocation(uri, 0, 120)

    return {
      documentUri: uri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [
        {
          languageId: 'css',
          location: createLocation(uri, 30, 37),
          component,
          mappedContent: {
            value: '.a',
            ranges: [
              { startOffset: 0, endOffset: 1 },
              { startOffset: 1, endOffset: 7 },
            ],
          },
          scopes: [{ kind: 'unknown' }],
        },
      ],
      externalStyleReferences: [
        {
          specifier: './card.css',
          languageId: 'css',
          location: createLocation(uri, 50, 75),
          specifierLocation: createLocation(uri, 60, 70),
          component,
          scopes: [{ kind: 'unknown' }],
        },
      ],
    } satisfies FrameworkAnalysisResult
  }

  it('preserves and deeply freezes mapped content and component ownership', () => {
    const result = createMappedStylesheetResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.styleBlocks[0]?.mappedContent).not.toBe(result.styleBlocks[0]?.mappedContent)
    expect(snapshot.styleBlocks[0]?.component).not.toBe(result.styleBlocks[0]?.component)
    expect(snapshot.externalStyleReferences?.[0]?.component).not.toBe(
      result.externalStyleReferences[0]?.component,
    )
    expectDeepFrozen(snapshot)
  })

  it('isolates stylesheet snapshots from subsequent adapter mutations', () => {
    const result = createMappedStylesheetResult()
    const expected = createMappedStylesheetResult()
    const snapshot = snapshotFrameworkResult(result)

    const block = result.styleBlocks[0]
    const reference = result.externalStyleReferences[0]
    const range = block?.mappedContent.ranges[0]

    if (!block || !reference || !range) {
      throw new Error('Expected mapped stylesheet findings')
    }

    expect(Object.isFrozen(block.mappedContent)).toBe(false)
    expect(Object.isFrozen(block.mappedContent.ranges)).toBe(false)
    expect(Object.isFrozen(range)).toBe(false)
    expect(Object.isFrozen(block.component)).toBe(false)
    expect(Object.isFrozen(reference.component)).toBe(false)

    range.endOffset = 2
    block.mappedContent.value = 'changed'
    block.mappedContent.ranges.length = 0

    block.component = createLocation(result.documentUri, 0, 1)
    reference.component = createLocation(result.documentUri, 1, 2)

    result.styleBlocks.length = 0
    result.externalStyleReferences.length = 0

    expect(snapshot).toEqual(expected)
    expectDeepFrozen(snapshot)
  })

  it('preserves absent mapped content and stylesheet ownership', () => {
    const result = createFrameworkResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.styleBlocks[0]).not.toHaveProperty('mappedContent')
    expect(snapshot.styleBlocks[0]).not.toHaveProperty('component')
    expect(snapshot.externalStyleReferences?.[0]).not.toHaveProperty('component')
    expectDeepFrozen(snapshot)
  })

  it('preserves explicitly empty mapped content', () => {
    const result = {
      documentUri: htmlUri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [
        {
          languageId: 'css',
          location: createLocation(htmlUri, 30, 32),
          mappedContent: {
            value: '',
            ranges: [],
          },
          scopes: [],
        },
      ],
    } satisfies FrameworkAnalysisResult

    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.styleBlocks[0]?.mappedContent).toEqual({
      value: '',
      ranges: [],
    })
    expectDeepFrozen(snapshot)
  })
})

describe('Stylesheet applicability snapshots', () => {
  function createApplicability() {
    return {
      conditions: [
        {
          kind: 'media' as const,
          text: 'print',
          mediaType: 'print' as const,
          location: createLocation(htmlUri, 10, 15),
        },
      ],
      limitations: [
        {
          kind: 'disabled' as const,
          reason: 'Authored disabled attribute',
          location: createLocation(htmlUri, 16, 24),
        },
      ],
    }
  }

  function createApplicabilityResult() {
    const result = createFrameworkResult()

    return {
      ...result,
      styleBlocks: result.styleBlocks.map((block) => ({
        ...block,
        applicability: createApplicability(),
      })),
      externalStyleReferences: result.externalStyleReferences.map((reference) => ({
        ...reference,
        applicability: createApplicability(),
      })),
    } satisfies FrameworkAnalysisResult
  }

  it('preserves and deeply freezes stylesheet applicability evidence', () => {
    const result = createApplicabilityResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.styleBlocks[0]?.applicability).not.toBe(result.styleBlocks[0]?.applicability)
    expect(snapshot.externalStyleReferences?.[0]?.applicability).not.toBe(
      result.externalStyleReferences[0]?.applicability,
    )
    expectDeepFrozen(snapshot)
  })

  it('isolates applicability snapshots from subsequent adapter mutations', () => {
    const result = createApplicabilityResult()
    const expected = createApplicabilityResult()
    const snapshot = snapshotFrameworkResult(result)

    for (const stylesheet of [...result.styleBlocks, ...result.externalStyleReferences]) {
      const applicability = stylesheet.applicability
      const condition = applicability.conditions[0]
      const limitation = applicability.limitations[0]

      if (!condition || !limitation) {
        throw new Error('Expected stylesheet applicability evidence')
      }

      expect(Object.isFrozen(applicability)).toBe(false)
      expect(Object.isFrozen(condition)).toBe(false)
      expect(Object.isFrozen(limitation)).toBe(false)
      expect(Object.isFrozen(condition.location)).toBe(false)
      expect(Object.isFrozen(limitation.location)).toBe(false)

      condition.text = 'changed'
      condition.location = createLocation(htmlUri, 0, 1)
      limitation.reason = 'Changed limitation'
      limitation.location = createLocation(htmlUri, 1, 2)

      applicability.conditions.length = 0
      applicability.limitations.length = 0
    }

    expect(snapshot).toEqual(expected)
    expectDeepFrozen(snapshot)
  })

  it('preserves absent stylesheet applicability evidence', () => {
    const result = createFrameworkResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.styleBlocks[0]).not.toHaveProperty('applicability')
    expect(snapshot.externalStyleReferences?.[0]).not.toHaveProperty('applicability')
    expectDeepFrozen(snapshot)
  })

  it('preserves explicitly empty stylesheet applicability evidence', () => {
    const result = createApplicabilityResult()

    for (const stylesheet of [...result.styleBlocks, ...result.externalStyleReferences]) {
      stylesheet.applicability.conditions.length = 0
      stylesheet.applicability.limitations.length = 0
    }

    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.styleBlocks[0]?.applicability).toEqual({
      conditions: [],
      limitations: [],
    })
    expect(snapshot.externalStyleReferences?.[0]?.applicability).toEqual({
      conditions: [],
      limitations: [],
    })
    expectDeepFrozen(snapshot)
  })
})

describe('Resource resolution limitation snapshots', () => {
  function createResolutionLimitation() {
    return {
      reason: 'Authored resource resolution is unsupported',
      location: createLocation(htmlUri, 10, 25),
    }
  }

  function createResolutionLimitationResult() {
    const result = createFrameworkResult()

    return {
      ...result,
      styleBlocks: result.styleBlocks.map((block) => ({
        ...block,
        resolutionLimitation: createResolutionLimitation(),
      })),
      externalStyleReferences: result.externalStyleReferences.map((reference) => ({
        ...reference,
        resolutionLimitation: createResolutionLimitation(),
      })),
    } satisfies FrameworkAnalysisResult
  }

  it('preserves and deeply freezes embedded stylesheet resolution limitations', () => {
    const result = createResolutionLimitationResult()
    const snapshot = snapshotFrameworkResult(result)

    const limitation = snapshot.styleBlocks[0]?.resolutionLimitation

    expect(limitation).toBeDefined()
    expect(limitation).toEqual(result.styleBlocks[0]?.resolutionLimitation)
    expect(limitation).not.toBe(result.styleBlocks[0]?.resolutionLimitation)
    expectDeepFrozen(limitation)
  })

  it('preserves and deeply freezes external stylesheet resolution limitations', () => {
    const result = createResolutionLimitationResult()
    const snapshot = snapshotFrameworkResult(result)

    const limitation = snapshot.externalStyleReferences?.[0]?.resolutionLimitation

    expect(limitation).toBeDefined()
    expect(limitation).toEqual(result.externalStyleReferences[0]?.resolutionLimitation)
    expect(limitation).not.toBe(result.externalStyleReferences[0]?.resolutionLimitation)
    expectDeepFrozen(limitation)
  })

  it('isolates resolution limitation snapshots from subsequent adapter mutations', () => {
    const result = createResolutionLimitationResult()
    const expected = createResolutionLimitationResult()
    const snapshot = snapshotFrameworkResult(result)

    for (const stylesheet of [...result.styleBlocks, ...result.externalStyleReferences]) {
      const limitation = stylesheet.resolutionLimitation

      expect(Object.isFrozen(limitation)).toBe(false)
      expect(Object.isFrozen(limitation.location)).toBe(false)

      limitation.reason = 'Changed resolution limitation'
      limitation.location = createLocation(htmlUri, 0, 1)
    }

    expect(snapshot).toEqual(expected)
    expectDeepFrozen(snapshot)
  })

  it.each(['relative-url', 'module'] as const)(
    'preserves authored stylesheet resolution mode %s',
    (resolutionMode) => {
      const original = createFrameworkResult()

      const result = {
        ...original,
        externalStyleReferences: original.externalStyleReferences.map((reference) => ({
          ...reference,
          resolutionMode,
        })),
      } satisfies FrameworkAnalysisResult

      const snapshot = snapshotFrameworkResult(result)

      expect(snapshot.externalStyleReferences).toEqual(result.externalStyleReferences)

      for (const reference of snapshot.externalStyleReferences ?? []) {
        expect(reference.resolutionMode).toBe(resolutionMode)
        expect(Object.isFrozen(reference)).toBe(true)
      }

      expectDeepFrozen(snapshot)
    },
  )

  it('isolates stylesheet resolution modes from subsequent adapter mutations', () => {
    const original = createFrameworkResult()

    const result = {
      ...original,
      externalStyleReferences: original.externalStyleReferences.map((reference) => ({
        ...reference,
        resolutionMode: 'relative-url' as 'relative-url' | 'module',
      })),
    } satisfies FrameworkAnalysisResult

    const snapshot = snapshotFrameworkResult(result)

    for (const reference of result.externalStyleReferences) {
      reference.resolutionMode = 'module'
    }

    expect(snapshot.externalStyleReferences?.[0]?.resolutionMode).toBe('relative-url')
    expect(result.externalStyleReferences[0]?.resolutionMode).toBe('module')
    expectDeepFrozen(snapshot)
  })

  it('preserves absent stylesheet resolution semantics', () => {
    const result = createFrameworkResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.externalStyleReferences?.[0]).not.toHaveProperty('resolutionMode')
    expectDeepFrozen(snapshot)
  })

  it('preserves absent resource resolution limitation evidence', () => {
    const result = createFrameworkResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.styleBlocks[0]).not.toHaveProperty('resolutionLimitation')
    expect(snapshot.externalStyleReferences?.[0]).not.toHaveProperty('resolutionLimitation')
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

describe('Framework discovery snapshots', () => {
  function createDiscoveryResult() {
    const uri = 'file:///Component.tsx'
    const location = (start: number, end: number) => createLocation(uri, start, end)

    const component = location(0, 120)
    const element = location(30, 115)

    return {
      documentUri: uri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [],
      elements: [
        {
          origin: 'authored',
          structure: 'template',
          tagName: 'StatusCard',
          location: element,
          component,
          attributes: [],
          structuralEvidence: {
            presence: 'unknown' as 'unknown' | 'established',
            multiplicity: 'unknown' as 'unknown' | 'single',
            parent: 'unknown' as 'unknown' | 'established',
            children: 'unknown' as 'unknown' | 'established',
          },
          classEvidence: {
            established: ['card'],
            possible: ['active'],
            complete: false as boolean,
          },
          dynamicAttributes: [
            {
              kind: 'expression',
              name: 'active',
              expression: 'enabled',
              location: location(42, 58),
              nameLocation: location(42, 48),
              expressionLocation: location(50, 57),
            },
            {
              kind: 'spread',
              expression: 'props',
              location: location(59, 69),
              expressionLocation: location(63, 68),
            },
            {
              kind: 'dynamic-name',
              nameExpression: 'attributeName',
              expression: 'value',
              location: location(42, 69),
              nameLocation: location(42, 55),
              expressionLocation: location(56, 61),
            },
            {
              kind: 'class-toggle',
              name: 'active',
              expression: 'enabled',
              truthiness: 'unknown' as 'truthy' | 'falsy' | 'unknown',
              location: location(42, 69),
              nameLocation: location(42, 48),
              expressionLocation: location(50, 57),
            },
          ],
          children: [],
        },
      ],
      componentDeclarations: [
        {
          name: 'Component',
          location: component,
          nameLocation: location(9, 18),
          evidence: {
            kind: 'inferred',
            reason: 'Authored JSX return expression',
            locations: [element],
          },
        },
        {
          location: location(121, 160),
          evidence: {
            kind: 'inferred',
            reason: 'Anonymous component declaration',
            locations: [location(140, 155)],
          },
        },
      ],
      componentReferences: [
        {
          name: 'StatusCard',
          location: element,
          nameLocation: location(31, 41),
          component,
          evidence: {
            kind: 'source',
            reason: 'Authored component reference',
            locations: [location(31, 41)],
          },
        },
        {
          name: 'Other',
          location: location(161, 170),
          nameLocation: location(162, 167),
          evidence: {
            kind: 'source',
            reason: 'Unowned component reference',
            locations: [location(162, 167)],
          },
        },
      ],
      inlineStyles: [
        {
          location: location(70, 110),
          element,
          component,
          entries: [
            {
              kind: 'static',
              property: 'color',
              value: 'red',
              location: location(78, 90),
              propertyLocation: location(78, 83),
              valueLocation: location(85, 90),
            },
            {
              kind: 'unresolved',
              property: 'opacity',
              expression: 'active',
              location: location(91, 106),
              propertyLocation: location(91, 98),
              valueLocation: location(100, 106),
            },
            {
              kind: 'unresolved',
              expression: '...styles',
              location: location(107, 116),
            },
          ],
        },
        {
          location: location(180, 190),
          element: location(171, 195),
          entries: [],
        },
      ],
    } satisfies FrameworkAnalysisResult
  }

  it('preserves and deeply freezes framework discovery findings', () => {
    const result = createDiscoveryResult()
    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toBe(result)
    expect(snapshot.elements).not.toBe(result.elements)
    expect(snapshot.componentDeclarations).not.toBe(result.componentDeclarations)
    expect(snapshot.componentReferences).not.toBe(result.componentReferences)
    expect(snapshot.inlineStyles).not.toBe(result.inlineStyles)

    expectDeepFrozen(snapshot)

    expect(snapshot.componentDeclarations?.[1]).not.toHaveProperty('name')
    expect(snapshot.componentDeclarations?.[1]).not.toHaveProperty('nameLocation')
    expect(snapshot.componentReferences?.[1]).not.toHaveProperty('component')
    expect(snapshot.inlineStyles?.[1]).not.toHaveProperty('component')
  })

  it('isolates discovery snapshots from subsequent adapter mutations', () => {
    const result = createDiscoveryResult()
    const expected = createDiscoveryResult()
    const snapshot = snapshotFrameworkResult(result)

    const element = result.elements[0]
    const declaration = result.componentDeclarations[0]
    const reference = result.componentReferences[0]
    const finding = result.inlineStyles[0]

    if (!element || !declaration || !reference || !finding) {
      throw new Error('Expected framework discovery findings')
    }

    expect(Object.isFrozen(element)).toBe(false)
    expect(Object.isFrozen(element.structuralEvidence)).toBe(false)
    expect(Object.isFrozen(element.classEvidence)).toBe(false)
    expect(Object.isFrozen(element.classEvidence.established)).toBe(false)
    expect(Object.isFrozen(element.classEvidence.possible)).toBe(false)
    expect(Object.isFrozen(declaration.evidence)).toBe(false)
    expect(Object.isFrozen(finding.entries)).toBe(false)

    for (const attribute of element.dynamicAttributes) {
      attribute.expression = 'changed'
      attribute.expressionLocation = createLocation(result.documentUri, 0, 1)

      if ('nameLocation' in attribute) {
        attribute.nameLocation = createLocation(result.documentUri, 0, 1)
      }

      if (attribute.kind === 'dynamic-name') {
        attribute.nameExpression = 'changedName'
      }

      if (attribute.kind === 'class-toggle') {
        attribute.name = 'changedClass'
        attribute.truthiness = 'falsy'
      }
    }

    for (const entry of finding.entries) {
      entry.location = createLocation(result.documentUri, 0, 1)

      if ('property' in entry) {
        entry.property = 'changed'
        entry.propertyLocation = createLocation(result.documentUri, 0, 1)
        entry.valueLocation = createLocation(result.documentUri, 0, 1)
      }
    }

    declaration.evidence.reason = 'Changed declaration evidence'
    declaration.evidence.locations.length = 0

    reference.name = 'Changed'
    reference.evidence.locations.length = 0

    element.dynamicAttributes.length = 0
    element.structuralEvidence.presence = 'established'
    element.structuralEvidence.multiplicity = 'single'
    element.structuralEvidence.parent = 'established'
    element.structuralEvidence.children = 'established'
    element.classEvidence.established.length = 0
    element.classEvidence.possible.push('changed')
    element.classEvidence.complete = true
    finding.entries.length = 0

    result.elements.length = 0
    result.componentDeclarations.length = 0
    result.componentReferences.length = 0
    result.inlineStyles.length = 0

    expect(snapshot).toEqual(expected)
    expectDeepFrozen(snapshot)
  })

  describe('External template framework provenance', () => {
    it('attributes all contextual finding types and nested markup without mutation', () => {
      const discovery = createDiscoveryResult()
      const location = createLocation(htmlUri, 0, 10)

      const leaf = {
        origin: 'authored' as const,
        tagName: 'span',
        location,
        attributes: [],
        children: [],
      }

      const element = {
        ...leaf,
        tagName: 'template',
        children: [leaf],
        templateContent: [leaf],
      }

      const reference = {
        kind: 'static' as const,
        name: 'card',
        location,
      }

      const result = {
        documentUri: htmlUri,
        status: 'complete',
        diagnostics: [],
        classReferences: [reference],
        componentReferences: discovery.componentReferences,
        inlineStyles: discovery.inlineStyles,
        elements: [element],
      } satisfies ExternalTemplateAnalysisResult

      const original = JSON.stringify(result)

      const snapshot = snapshotExternalTemplateResult(result, 'angular')
      const other = snapshotExternalTemplateResult(result, 'other')

      expect(snapshot.classReferences).toEqual([{ ...reference, frameworkId: 'angular' }])

      expect(snapshot.componentReferences).toEqual(
        result.componentReferences.map((finding) => ({
          ...finding,
          frameworkId: 'angular',
        })),
      )

      expect(snapshot.inlineStyles).toEqual(
        result.inlineStyles.map((finding) => ({
          ...finding,
          frameworkId: 'angular',
        })),
      )

      expect(snapshot.elements).toEqual([
        {
          ...element,
          frameworkId: 'angular',
          children: [{ ...leaf, frameworkId: 'angular' }],
          templateContent: [{ ...leaf, frameworkId: 'angular' }],
        },
      ])

      expect(other.elements?.[0]?.frameworkId).toBe('other')
      expect(snapshot.elements?.[0]?.frameworkId).toBe('angular')

      expect(JSON.stringify(result)).toBe(original)
      expect(Object.isFrozen(element)).toBe(false)
      expect(Object.isFrozen(leaf)).toBe(false)
      expectDeepFrozen(snapshot)
      expectDeepFrozen(other)
    })

    it('preserves absent optional findings during attribution', () => {
      const result = {
        documentUri: htmlUri,
        status: 'complete',
        diagnostics: [],
        classReferences: [],
      } satisfies ExternalTemplateAnalysisResult

      const snapshot = snapshotExternalTemplateResult(result, 'angular')

      expect(snapshot).toEqual(result)
      expect(snapshot).not.toHaveProperty('componentReferences')
      expect(snapshot).not.toHaveProperty('inlineStyles')
      expect(snapshot).not.toHaveProperty('elements')
      expectDeepFrozen(snapshot)
    })

    it('preserves explicitly empty optional findings during attribution', () => {
      const result = {
        documentUri: htmlUri,
        status: 'complete',
        diagnostics: [],
        classReferences: [],
        componentReferences: [],
        inlineStyles: [],
        elements: [],
      } satisfies ExternalTemplateAnalysisResult

      const snapshot = snapshotExternalTemplateResult(result, 'angular')

      expect(snapshot).toEqual(result)
      expect(snapshot.componentReferences).not.toBe(result.componentReferences)
      expect(snapshot.inlineStyles).not.toBe(result.inlineStyles)
      expect(snapshot.elements).not.toBe(result.elements)
      expectDeepFrozen(snapshot)
    })
  })

  it('preserves and deeply freezes external template component references', () => {
    const discovery = createDiscoveryResult()
    const result = {
      documentUri: discovery.documentUri,
      status: discovery.status,
      diagnostics: [],
      classReferences: [],
      componentReferences: discovery.componentReferences,
    } satisfies ExternalTemplateAnalysisResult

    const snapshot = snapshotExternalTemplateResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toBe(result)
    expect(snapshot.componentReferences).not.toBe(result.componentReferences)
    expect(snapshot.componentReferences?.[1]).not.toHaveProperty('component')
    expectDeepFrozen(snapshot)
  })

  it('isolates external template snapshots from adapter mutations', () => {
    const discovery = createDiscoveryResult()
    const expected = createDiscoveryResult().componentReferences
    const result = {
      documentUri: discovery.documentUri,
      status: discovery.status,
      diagnostics: [],
      classReferences: [],
      componentReferences: discovery.componentReferences,
    } satisfies ExternalTemplateAnalysisResult

    const snapshot = snapshotExternalTemplateResult(result)
    const reference = result.componentReferences[0]

    if (!reference) {
      throw new Error('Expected component reference')
    }

    expect(Object.isFrozen(reference)).toBe(false)
    expect(Object.isFrozen(reference.evidence)).toBe(false)

    reference.name = 'Changed'
    reference.location = createLocation(result.documentUri, 0, 1)
    reference.evidence.reason = 'Changed evidence'
    reference.evidence.locations.length = 0
    result.componentReferences.length = 0

    expect(snapshot.componentReferences).toEqual(expected)
    expectDeepFrozen(snapshot)
  })

  it('preserves absent external template component references', () => {
    const result = {
      documentUri: htmlUri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
    } satisfies ExternalTemplateAnalysisResult

    const snapshot = snapshotExternalTemplateResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toHaveProperty('componentReferences')
    expectDeepFrozen(snapshot)
  })

  it('preserves explicitly empty external template component references', () => {
    const result = {
      documentUri: htmlUri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      componentReferences: [],
    } satisfies ExternalTemplateAnalysisResult

    const snapshot = snapshotExternalTemplateResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.componentReferences).not.toBe(result.componentReferences)
    expectDeepFrozen(snapshot)
  })

  it('preserves absent optional discovery findings', () => {
    const result = {
      documentUri: 'file:///Component.tsx',
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [],
    } satisfies FrameworkAnalysisResult

    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot).not.toHaveProperty('componentDeclarations')
    expect(snapshot).not.toHaveProperty('componentReferences')
    expect(snapshot).not.toHaveProperty('inlineStyles')
    expectDeepFrozen(snapshot)
  })

  it('preserves explicitly empty discovery findings', () => {
    const result = {
      documentUri: 'file:///Component.tsx',
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [],
      componentDeclarations: [],
      componentReferences: [],
      inlineStyles: [],
    } satisfies FrameworkAnalysisResult

    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.componentDeclarations).not.toBe(result.componentDeclarations)
    expect(snapshot.componentReferences).not.toBe(result.componentReferences)
    expect(snapshot.inlineStyles).not.toBe(result.inlineStyles)
    expectDeepFrozen(snapshot)
  })
})

describe('External template dynamic attribute snapshots', () => {
  it('preserves and isolates dynamic attribute names and class toggles', () => {
    const location = createLocation(htmlUri, 0, 10)
    const dynamicName = {
      kind: 'dynamic-name' as const,
      nameExpression: 'attributeName',
      expression: 'value',
      location,
      nameLocation: location,
      expressionLocation: location,
    }
    const classToggle = {
      kind: 'class-toggle' as const,
      name: 'active',
      expression: 'enabled',
      truthiness: 'unknown' as 'truthy' | 'falsy' | 'unknown',
      location,
      nameLocation: location,
      expressionLocation: location,
    }

    const result = {
      documentUri: htmlUri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      elements: [
        {
          origin: 'authored',
          structure: 'template',
          tagName: 'div',
          location,
          attributes: [],
          dynamicAttributes: [dynamicName, classToggle],
          classEvidence: {
            established: ['card'],
            possible: ['active'],
            complete: true as boolean,
          },
          children: [],
        },
      ],
    } satisfies ExternalTemplateAnalysisResult

    const snapshot = snapshotExternalTemplateResult(result)

    expect(snapshot).toEqual(result)
    expectDeepFrozen(snapshot)

    dynamicName.nameExpression = 'changedName'
    classToggle.name = 'changedClass'
    classToggle.truthiness = 'falsy'

    const element = result.elements[0]

    if (!element) {
      throw new Error('Expected external template element')
    }

    element.classEvidence.established.push('changed')
    element.classEvidence.possible.length = 0
    element.classEvidence.complete = false

    expect(snapshot.elements?.[0]?.classEvidence).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: true,
    })

    expect(snapshot.elements?.[0]?.dynamicAttributes).toEqual([
      { ...dynamicName, nameExpression: 'attributeName' },
      { ...classToggle, name: 'active', truthiness: 'unknown' },
    ])
  })
})

describe('Markup class evidence snapshots', () => {
  it.each([true, false])('preserves empty class evidence with completeness %s', (complete) => {
    const result = {
      documentUri: htmlUri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      styleBlocks: [],
      elements: [
        {
          origin: 'authored',
          tagName: 'div',
          location: createLocation(htmlUri, 0, 10),
          attributes: [],
          classEvidence: {
            established: [],
            possible: [],
            complete,
          },
          children: [],
        },
        {
          origin: 'authored',
          tagName: 'span',
          location: createLocation(htmlUri, 11, 20),
          attributes: [],
          children: [],
        },
      ],
    } satisfies FrameworkAnalysisResult

    const snapshot = snapshotFrameworkResult(result)

    expect(snapshot).toEqual(result)
    expect(snapshot.elements?.[0]?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete,
    })
    expect(snapshot.elements?.[1]).not.toHaveProperty('classEvidence')
    expectDeepFrozen(snapshot)
  })
})
