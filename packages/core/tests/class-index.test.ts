import type { ClassDefinition, ClassReference } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import {
  createClassIndex,
  type ClassDocumentFindings,
  type NamedClassReference,
} from '../src/index.js'

function createLocation(uri: string, start: number, end: number) {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function createDefinition(name: string, uri: string, start = 0): ClassDefinition {
  const location = createLocation(uri, start, start + name.length + 1)

  return {
    name,
    location,
    selectorLocation: location,
    scopes: [{ kind: 'global' }],
    provenance: { kind: 'authored' },
  }
}

function createReference(
  name: string,
  uri: string,
  start = 0,
  kind: NamedClassReference['kind'] = 'static',
): NamedClassReference {
  return {
    kind,
    name,
    location: createLocation(uri, start, start + name.length),
  }
}

function createFindings(
  documentUri: string,
  classDefinitions: readonly ClassDefinition[] = [],
  classReferences: readonly ClassReference[] = [],
): ClassDocumentFindings {
  return { documentUri, classDefinitions, classReferences }
}

const stylesUri = 'file:///styles.css'
const themeUri = 'file:///theme.css'
const htmlUri = 'file:///index.html'

describe('createClassIndex', () => {
  it('creates an empty index', () => {
    const index = createClassIndex()

    expect(index.size).toBe(0)
    expect(index.list()).toEqual([])
    expect(index.get(stylesUri)).toBeUndefined()
    expect(index.has(stylesUri)).toBe(false)
    expect(index.findDefinitions('button')).toEqual([])
    expect(index.findReferences('button')).toEqual([])
    expect(index.remove(stylesUri)).toBe(false)
  })

  it('registers findings by document URI', () => {
    const index = createClassIndex()
    const findings = createFindings(stylesUri, [createDefinition('button', stylesUri)])

    index.register(findings)

    expect(index.size).toBe(1)
    expect(index.has(stylesUri)).toBe(true)
    expect(index.get(stylesUri)).toEqual(findings)
    expect(index.list()).toEqual([findings])
    expect(index.findDefinitions('button')).toEqual(findings.classDefinitions)
  })

  it('finds class definitions and references across documents', () => {
    const index = createClassIndex()

    const first = createDefinition('button', stylesUri)
    const second = createDefinition('button', stylesUri, 20)
    const third = createDefinition('button', themeUri)

    const reference = createReference('button', htmlUri, 12)
    const possible = createReference('button', 'file:///component.vue', 24, 'possible')

    index.register(createFindings(stylesUri, [first, second]))
    index.register(createFindings(themeUri, [third]))
    index.register(createFindings(htmlUri, [], [reference]))
    index.register(createFindings(possible.location.uri, [], [possible]))

    expect(index.size).toBe(4)
    expect(index.findDefinitions('button')).toEqual([first, second, third])
    expect(index.findReferences('button')).toEqual([reference, possible])
  })

  it('matches class names exactly', () => {
    const index = createClassIndex()

    const lowercase = createDefinition('button', stylesUri)
    const uppercase = createDefinition('Button', stylesUri, 20)
    const escaped = createDefinition('foo:bar', stylesUri, 40)

    const reference = createReference('Button', htmlUri)
    const escapedReference = createReference('foo:bar', htmlUri, 20)

    index.register(createFindings(stylesUri, [lowercase, uppercase, escaped]))
    index.register(createFindings(htmlUri, [], [reference, escapedReference]))

    expect(index.findDefinitions('button')).toEqual([lowercase])
    expect(index.findDefinitions('Button')).toEqual([uppercase])
    expect(index.findDefinitions('foo:bar')).toEqual([escaped])
    expect(index.findDefinitions('BUTTON')).toEqual([])

    expect(index.findReferences('button')).toEqual([])
    expect(index.findReferences('Button')).toEqual([reference])
    expect(index.findReferences('foo:bar')).toEqual([escapedReference])
  })

  it('preserves unresolved references without indexing them by name', () => {
    const index = createClassIndex()

    const unresolved: ClassReference = {
      kind: 'unresolved',
      expression: 'button',
      location: createLocation(htmlUri, 10, 16),
    }

    const findings = createFindings(htmlUri, [], [unresolved])

    index.register(findings)

    expect(index.get(htmlUri)).toEqual(findings)
    expect(index.findReferences('button')).toEqual([])
  })

  it('replaces findings without leaving stale definitions or references', () => {
    const index = createClassIndex()
    const uri = 'file:///component.vue'

    const original = createFindings(
      uri,
      [createDefinition('old', uri)],
      [createReference('old', uri, 20)],
    )

    const replacement = createFindings(
      uri,
      [createDefinition('new', uri)],
      [createReference('new', uri, 20)],
    )

    index.register(original)
    index.register(replacement)

    expect(index.size).toBe(1)
    expect(index.get(uri)).toEqual(replacement)
    expect(index.findDefinitions('old')).toEqual([])
    expect(index.findReferences('old')).toEqual([])
    expect(index.findDefinitions('new')).toEqual(replacement.classDefinitions)
    expect(index.findReferences('new')).toEqual(replacement.classReferences)
  })

  it('preserves lookup order when replacing findings for an existing name', () => {
    const index = createClassIndex()

    const first = createDefinition('button', stylesUri)
    const second = createDefinition('button', themeUri)
    const replacement = createDefinition('button', stylesUri, 30)

    index.register(createFindings(stylesUri, [first]))
    index.register(createFindings(themeUri, [second]))
    index.register(createFindings(stylesUri, [replacement]))

    expect(index.findDefinitions('button')).toEqual([replacement, second])
    expect(index.list().map((findings) => findings.documentUri)).toEqual([stylesUri, themeUri])
  })

  it('supports replacing findings with an empty document', () => {
    const index = createClassIndex()
    const uri = 'file:///component.vue'

    index.register(
      createFindings(uri, [createDefinition('button', uri)], [createReference('button', uri, 20)]),
    )

    const replacement = createFindings(uri)

    index.register(replacement)

    expect(index.size).toBe(1)
    expect(index.get(uri)).toEqual(replacement)
    expect(index.findDefinitions('button')).toEqual([])
    expect(index.findReferences('button')).toEqual([])
  })

  it('removes document findings without removing other documents', () => {
    const index = createClassIndex()

    const first = createDefinition('button', stylesUri)
    const second = createDefinition('button', themeUri)
    const reference = createReference('button', htmlUri)

    index.register(createFindings(stylesUri, [first]))
    index.register(createFindings(themeUri, [second]))
    index.register(createFindings(htmlUri, [], [reference]))

    expect(index.remove(stylesUri)).toBe(true)
    expect(index.get(stylesUri)).toBeUndefined()
    expect(index.has(stylesUri)).toBe(false)
    expect(index.size).toBe(2)
    expect(index.findDefinitions('button')).toEqual([second])
    expect(index.findReferences('button')).toEqual([reference])

    expect(index.remove(htmlUri)).toBe(true)
    expect(index.findReferences('button')).toEqual([])
    expect(index.findDefinitions('button')).toEqual([second])

    expect(index.remove(themeUri)).toBe(true)
    expect(index.findDefinitions('button')).toEqual([])
    expect(index.size).toBe(0)
    expect(index.list()).toEqual([])
  })

  it('appends removed documents when re-registering them', () => {
    const index = createClassIndex()

    const first = createDefinition('button', stylesUri)
    const second = createDefinition('button', themeUri)

    index.register(createFindings(stylesUri, [first]))
    index.register(createFindings(themeUri, [second]))
    index.remove(stylesUri)
    index.register(createFindings(stylesUri, [first]))

    expect(index.findDefinitions('button')).toEqual([second, first])
    expect(index.list().map((findings) => findings.documentUri)).toEqual([themeUri, stylesUri])
  })

  it('protects indexed class names from external mutations', () => {
    const index = createClassIndex()

    const definition = { ...createDefinition('button', stylesUri) }
    const reference = { ...createReference('button', htmlUri) }

    index.register(createFindings(stylesUri, [definition]))
    index.register(createFindings(htmlUri, [], [reference]))

    definition.name = 'modified'
    reference.name = 'modified'

    expect(index.findDefinitions('button')).toEqual([createDefinition('button', stylesUri)])
    expect(index.findReferences('button')).toEqual([createReference('button', htmlUri)])

    expect(index.findDefinitions('modified')).toEqual([])
    expect(index.findReferences('modified')).toEqual([])

    expect(Object.isFrozen(index.findDefinitions('button')[0])).toBe(true)
    expect(Object.isFrozen(index.findReferences('button')[0])).toBe(true)
  })

  it('returns independent lookup and document list snapshots', () => {
    const index = createClassIndex()

    const first = createDefinition('button', stylesUri)
    const second = createDefinition('button', themeUri)
    const reference = createReference('button', htmlUri)

    const findings = createFindings(stylesUri, [first])

    index.register(findings)

    const definitions = index.findDefinitions('button')
    const references = index.findReferences('button')
    const documents = index.list()

    index.register(createFindings(themeUri, [second]))
    index.register(createFindings(htmlUri, [], [reference]))

    expect(definitions).toEqual([first])
    expect(references).toEqual([])
    expect(documents).toEqual([findings])

    expect(index.findDefinitions('button')).toEqual([first, second])
    expect(index.findReferences('button')).toEqual([reference])
  })

  it('creates independent index instances', () => {
    const first = createClassIndex()
    const second = createClassIndex()

    first.register(createFindings(stylesUri, [createDefinition('button', stylesUri)]))

    expect(first.size).toBe(1)
    expect(second.size).toBe(0)
    expect(second.findDefinitions('button')).toEqual([])
  })

  it('supports findings from non-file document URIs', () => {
    const index = createClassIndex()
    const uri = 'untitled:Untitled-1'
    const definition = createDefinition('button', uri)

    index.register(createFindings(uri, [definition]))

    expect(index.has(uri)).toBe(true)
    expect(index.findDefinitions('button')).toEqual([definition])
  })
})
