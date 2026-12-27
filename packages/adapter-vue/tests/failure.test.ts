import { mapAttributeValue } from '@deansu/adapter-utils'
import type { SourceDocument } from '@deansu/contracts'
import { parse as parseRoot } from '@vue/compiler-dom'
import { parse } from '@vue/compiler-sfc'
import { describe, expect, it, vi } from 'vitest'
import { normalizeElements } from '../src/element.js'
import { vueAdapter } from '../src/index.js'
import { parseVueDocument } from '../src/parser.js'

vi.mock('@deansu/adapter-utils', { spy: true })
vi.mock('@vue/compiler-dom', { spy: true })
vi.mock('@vue/compiler-sfc', { spy: true })
vi.mock('../src/element.js', { spy: true })
vi.mock('../src/parser.js', { spy: true })

function createDocument(content = '<template><div class="card" /></template>'): SourceDocument {
  return {
    uri: 'file:///Example.vue',
    languageId: 'vue',
    content,
  }
}

function throwValue(value: unknown): never {
  throw value
}

describe('Vue adapter failure handling', () => {
  it.each([new Error('Unexpected parser failure'), 'Unexpected parser failure'])(
    'reports SFC parser exceptions: %s',
    async (error) => {
      vi.mocked(parse).mockImplementationOnce(() => throwValue(error))

      const document = createDocument()
      const result = await vueAdapter.analyze(document)

      expect(result).toEqual({
        documentUri: document.uri,
        status: 'failed',
        diagnostics: [
          {
            code: 'vue-parse-failed',
            severity: 'error',
            message: 'Unexpected parser failure',
            source: 'vue',
          },
        ],
        classReferences: [],
        styleBlocks: [],
      })
    },
  )

  it('reports root parser failures', async () => {
    vi.mocked(parseRoot).mockImplementationOnce(() =>
      throwValue(new Error('Unexpected root parser failure')),
    )

    const result = await vueAdapter.analyze(createDocument())

    expect(result.status).toBe('failed')
    expect(result.elements).toBeUndefined()
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-parse-failed',
        severity: 'error',
        message: 'Unexpected root parser failure',
      },
    ])
  })

  it.each([new Error('Unexpected normalization failure'), 'Unexpected normalization failure'])(
    'reports normalization exceptions: %s',
    async (error) => {
      vi.mocked(normalizeElements).mockImplementationOnce(() => throwValue(error))

      const result = await vueAdapter.analyze(createDocument())

      expect(result.status).toBe('failed')
      expect(result.elements).toBeUndefined()
      expect(result.classReferences).toEqual([])
      expect(result.styleBlocks).toEqual([])
      expect(result.diagnostics).toMatchObject([
        {
          code: 'vue-analysis-failed',
          severity: 'error',
          message: 'Unexpected normalization failure',
        },
      ])
    },
  )

  it('retains parser diagnostics when normalization fails', async () => {
    vi.mocked(normalizeElements).mockImplementationOnce(() =>
      throwValue(new Error('Unexpected normalization failure')),
    )

    const result = await vueAdapter.analyze(
      createDocument('<template><div class="card"></template>'),
    )

    expect(result.status).toBe('failed')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-parse-error',
        severity: 'error',
      },
      {
        code: 'vue-analysis-failed',
        severity: 'error',
        message: 'Unexpected normalization failure',
      },
    ])
  })

  it('reports missing class reference source mappings', async () => {
    vi.mocked(mapAttributeValue).mockReturnValueOnce({
      value: 'card',
      ranges: [],
    })

    const result = await vueAdapter.analyze(createDocument())

    expect(result.status).toBe('failed')
    expect(result.elements).toBeUndefined()
    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-analysis-failed',
        severity: 'error',
        message: 'Missing class reference source mapping',
      },
    ])
  })

  it.each(['different', 'card extra'])(
    'reports inconsistent class source mappings: %s',
    async (value) => {
      vi.mocked(mapAttributeValue).mockReturnValueOnce({
        value,
        ranges: [],
      })

      const result = await vueAdapter.analyze(
        createDocument('<template><div class="card" /></template>' + '<style>.card {}</style>'),
      )

      expect(result.status).toBe('partial')
      expect(result.elements).toHaveLength(1)
      expect(result.classReferences).toEqual([])
      expect(result.styleBlocks).toHaveLength(1)
      expect(result.diagnostics).toMatchObject([
        {
          code: 'vue-class-source-mismatch',
          severity: 'warning',
        },
      ])
    },
  )
})

describe('Vue parser diagnostic locations', () => {
  it.each([
    { start: Number.NaN, end: 0 },
    { start: 0, end: Number.NaN },
    { start: -1, end: 0 },
    { start: 2, end: 1 },
    { start: 0, end: 999 },
  ])('omits invalid diagnostic ranges: %o', async ({ start, end }) => {
    const actual = await vi.importActual<typeof import('@vue/compiler-sfc')>('@vue/compiler-sfc')

    vi.mocked(parse).mockImplementationOnce((content, options) => {
      const result = actual.parse(content, options)

      return {
        ...result,
        errors: [
          Object.assign(new Error('Invalid diagnostic location'), {
            loc: {
              start: { offset: start, line: 1, column: 1 },
              end: { offset: end, line: 1, column: 1 },
              source: '',
            },
          }),
        ],
      }
    })

    const result = await vueAdapter.analyze(createDocument())

    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual([
      {
        code: 'vue-parse-error',
        severity: 'error',
        message: 'Invalid diagnostic location',
        source: 'vue',
      },
    ])
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
  })
})

describe('Vue class reference locations', () => {
  it.each([true, false])(
    'reports missing class value locations with attribute location: %s',
    async (includeLocation) => {
      const actual = await vi.importActual<typeof import('../src/element.js')>('../src/element.js')

      vi.mocked(normalizeElements).mockImplementationOnce((children, source) =>
        actual.normalizeElements(children, source).map((element) => ({
          ...element,
          attributes: [
            {
              name: 'class',
              value: 'card',
              ...(includeLocation ? { location: source.location(15, 27) } : {}),
            },
          ],
        })),
      )

      const result = await vueAdapter.analyze(createDocument())

      expect(result.status).toBe('partial')
      expect(result.elements).toHaveLength(1)
      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toMatchObject([
        {
          code: 'vue-class-location-unavailable',
          severity: 'warning',
          source: 'vue',
        },
      ])

      if (includeLocation) {
        expect(result.diagnostics[0]?.location?.range.start.offset).toBe(15)
        expect(result.diagnostics[0]?.location?.range.end.offset).toBe(27)
      } else {
        expect(result.diagnostics[0]).not.toHaveProperty('location')
      }
    },
  )
})

describe('Incomplete Vue compiler metadata', () => {
  it('preserves styles when template structure is unavailable', async () => {
    const actual = await vi.importActual<typeof import('@vue/compiler-sfc')>('@vue/compiler-sfc')

    vi.mocked(parse).mockImplementationOnce((content, options) => {
      const result = actual.parse(content, options)
      const template = result.descriptor.template

      if (!template) {
        throw new Error('Expected a template descriptor')
      }

      const incompleteTemplate = { ...template }
      delete incompleteTemplate.ast

      return {
        ...result,
        descriptor: {
          ...result.descriptor,
          template: incompleteTemplate,
        },
      }
    })

    const result = await vueAdapter.analyze(
      createDocument('<template><div class="card" /></template>' + '<style>.card {}</style>'),
    )

    expect(result.status).toBe('partial')
    expect(result.elements).toBeUndefined()
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-template-structure-unavailable',
        severity: 'warning',
        source: 'vue',
      },
    ])
    expect(result.diagnostics[0]?.location).toBeDefined()
  })

  it('preserves markup when external stylesheet metadata is unavailable', async () => {
    const actual = await vi.importActual<typeof import('../src/parser.js')>('../src/parser.js')

    vi.mocked(parseVueDocument).mockImplementationOnce((document) => {
      const result = actual.parseVueDocument(document)

      if (!result.root) {
        throw new Error('Expected a parsed Vue root')
      }

      return {
        ...result,
        root: {
          ...result.root,
          children: [],
        },
      }
    })

    const result = await vueAdapter.analyze(
      createDocument(
        '<template><div class="card" /></template>' + '<style src="./theme.css"></style>',
      ),
    )

    expect(result.status, JSON.stringify(result.diagnostics, null, 2)).toBe('partial')
    expect(result.elements).toHaveLength(1)
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-style-source-unavailable',
        severity: 'warning',
        source: 'vue',
      },
    ])
    expect(result.diagnostics[0]?.location).toBeDefined()
  })
})

describe('Incomplete external template metadata', () => {
  it('preserves styles when external template metadata is unavailable', async () => {
    const actual = await vi.importActual<typeof import('../src/parser.js')>('../src/parser.js')

    vi.mocked(parseVueDocument).mockImplementationOnce((document) => {
      const result = actual.parseVueDocument(document)

      if (!result.root) {
        throw new Error('Expected a parsed Vue root')
      }

      return {
        ...result,
        root: {
          ...result.root,
          children: [],
        },
      }
    })

    const result = await vueAdapter.analyze(
      createDocument('<template src="./card.html" />' + '<style scoped>.card {}</style>'),
    )

    expect(result.status).toBe('partial')
    expect(result.elements).toBeUndefined()
    expect(result.classReferences).toEqual([])
    expect(result.externalTemplateReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-template-source-unavailable',
        severity: 'warning',
        source: 'vue',
      },
    ])
    expect(result.diagnostics[0]?.location).toBeDefined()
  })
})

describe('Vue external template failure handling', () => {
  const document: SourceDocument = {
    uri: 'file:///template.html',
    languageId: 'html',
    content: '<div class="card" />',
  }

  async function analyzeTemplate(target = document) {
    const owner = await vueAdapter.analyze(createDocument('<template src="./template.html" />'))

    const reference = owner.externalTemplateReferences?.[0]
    const analyzer = vueAdapter.externalTemplates

    if (!reference || !analyzer) {
      throw new Error('Expected external template analysis capability')
    }

    return analyzer.analyze(target, reference)
  }

  it.each([new Error('Unexpected template parser failure'), 'Unexpected template parser failure'])(
    'reports external template parser exceptions: %s',
    async (error) => {
      const actual = await vi.importActual<typeof import('@vue/compiler-dom')>('@vue/compiler-dom')

      const owner = await vueAdapter.analyze(createDocument('<template src="./template.html" />'))

      const reference = owner.externalTemplateReferences?.[0]
      const analyzer = vueAdapter.externalTemplates

      if (!reference || !analyzer) {
        throw new Error('Expected external template analysis capability')
      }

      vi.mocked(parseRoot).mockImplementationOnce((content, options) => {
        actual.parse(content, options)
        return throwValue(error)
      })

      const result = await analyzer.analyze(document, reference)

      expect(result).toEqual({
        documentUri: document.uri,
        status: 'failed',
        diagnostics: [
          {
            code: 'vue-parse-failed',
            severity: 'error',
            message: 'Unexpected template parser failure',
            source: 'vue',
          },
        ],
        classReferences: [],
      })
    },
  )

  it.each([new Error('Unexpected normalization failure'), 'Unexpected normalization failure'])(
    'reports external template normalization exceptions: %s',
    async (error) => {
      vi.mocked(normalizeElements).mockImplementationOnce(() => throwValue(error))

      const result = await analyzeTemplate()

      expect(result.status).toBe('failed')
      expect(result.elements).toBeUndefined()
      expect(result.classReferences).toEqual([])
      expect(result.diagnostics).toMatchObject([
        {
          code: 'vue-analysis-failed',
          severity: 'error',
          message: 'Unexpected normalization failure',
        },
      ])
    },
  )

  it('retains parser diagnostics when external template normalization fails', async () => {
    vi.mocked(normalizeElements).mockImplementationOnce(() =>
      throwValue(new Error('Unexpected normalization failure')),
    )

    const result = await analyzeTemplate({
      ...document,
      content: '<div class="card">',
    })

    expect(result.status).toBe('failed')
    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-parse-error',
        severity: 'error',
        location: { uri: document.uri },
      },
      {
        code: 'vue-analysis-failed',
        severity: 'error',
        message: 'Unexpected normalization failure',
      },
    ])
  })

  it('reports inconsistent external template class source mappings', async () => {
    vi.mocked(mapAttributeValue).mockReturnValueOnce({
      value: 'different',
      ranges: [],
    })

    const result = await analyzeTemplate()

    expect(result.status).toBe('partial')
    expect(result.elements).toHaveLength(1)
    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-class-source-mismatch',
        severity: 'warning',
        location: { uri: document.uri },
      },
    ])
  })
})
