import type { SourceDocument, SourceLocation } from '../../packages/contracts/src/index.js'
import { describe, expect, it, vi } from 'vitest'

import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import {
  analyzeCustomPropertyDependencies,
  createDocumentAnalysisIndex,
  detectPotentialStyleConflicts,
  traceCustomPropertyDependencies,
  type DocumentAnalysisIndex,
} from '../../packages/core/src/index.js'

function css(uri: string, content: string): SourceDocument {
  return {
    uri,
    languageId: 'css',
    content,
  }
}

function html(uri: string, body: string): SourceDocument {
  return {
    uri,
    languageId: 'html',
    content: `<!doctype html><html><head><title>Test</title></head><body>${body}</body></html>`,
  }
}

function sortByLocation<T extends { readonly location: SourceLocation }>(
  findings: readonly T[],
): readonly T[] {
  return findings.toSorted(
    (first, second) =>
      first.location.uri.localeCompare(second.location.uri) ||
      first.location.range.start.offset - second.location.range.start.offset ||
      first.location.range.end.offset - second.location.range.end.offset,
  )
}

async function expectFullReanalysis(
  incremental: DocumentAnalysisIndex,
  documents: readonly SourceDocument[],
): Promise<void> {
  const full = createDocumentAnalysisIndex()

  await Promise.all(
    documents.map((document) =>
      full.update(document, document.languageId === 'css' ? cssAdapter : htmlAdapter),
    ),
  )

  expect(incremental.size).toBe(full.size)
  expect(incremental.list()).toEqual(full.list())
  expect(incremental.classIndex.list()).toEqual(full.classIndex.list())
  expect(incremental.customPropertyIndex.list()).toEqual(full.customPropertyIndex.list())
  expect(incremental.listStyleRules()).toEqual(full.listStyleRules())

  const classNames = new Set(
    full.classIndex
      .list()
      .flatMap(({ classDefinitions, classReferences }) => [
        ...classDefinitions.map(({ name }) => name),
        ...classReferences.flatMap((reference) =>
          reference.kind === 'unresolved' ? [] : [reference.name],
        ),
      ]),
  )

  classNames.forEach((name) => {
    expect(sortByLocation(incremental.classIndex.findDefinitions(name))).toEqual(
      sortByLocation(full.classIndex.findDefinitions(name)),
    )

    expect(sortByLocation(incremental.classIndex.findReferences(name))).toEqual(
      sortByLocation(full.classIndex.findReferences(name)),
    )
  })

  expect(analyzeCustomPropertyDependencies(incremental.customPropertyIndex)).toEqual(
    analyzeCustomPropertyDependencies(full.customPropertyIndex),
  )

  expect(detectPotentialStyleConflicts(incremental.listStyleRules())).toEqual(
    detectPotentialStyleConflicts(full.listStyleRules()),
  )
}

describe('Incremental document indexing integration', () => {
  it('coordinates CSS and HTML analysis with existing relationship queries', async () => {
    const index = createDocumentAnalysisIndex()

    const tokens = css('file:///tokens.css', ':root { --brand: red; --accent: var(--brand); }')

    const styles = css('file:///styles.css', '.button { color: var(--accent); margin: 1rem; }')

    const theme = css('file:///theme.css', '.primary { margin-left: 2rem; }')

    const markup = html('file:///index.html', '<button class="button primary">Hello</button>')

    await index.update(tokens, cssAdapter)
    await index.update(styles, cssAdapter)
    await index.update(theme, cssAdapter)
    await index.update(markup, htmlAdapter)

    expect(index.size).toBe(4)

    expect(index.list().map(({ result }) => result.status)).toEqual([
      'complete',
      'complete',
      'complete',
      'complete',
    ])

    const [reference] = index.classIndex.findReferences('button')

    if (!reference) {
      throw new Error('Expected a class reference')
    }

    expect(index.classIndex.findRelationshipsForReference(reference)).toMatchObject([
      {
        definition: { name: 'button' },
        evidence: { kind: 'source' },
      },
    ])

    const [consumer] = index.customPropertyIndex.findReferences('--accent')

    if (!consumer) {
      throw new Error('Expected a custom property reference')
    }

    const trace = traceCustomPropertyDependencies(index.customPropertyIndex, consumer)

    expect(trace.dependencies.map(({ definition }) => definition.name)).toEqual([
      '--accent',
      '--brand',
    ])

    expect(trace.potentiallyUnresolvedReferences).toEqual([])
    expect(trace.potentialCycles).toEqual([])

    const conflicts = detectPotentialStyleConflicts(index.listStyleRules())

    expect(conflicts).toHaveLength(1)

    expect(conflicts[0]).toMatchObject({
      overlappingProperties: ['margin-left'],
      evidence: { kind: 'inferred' },
    })
  })

  it('reanalyzes only modified documents and preserves unchanged analysis identity', async () => {
    const index = createDocumentAnalysisIndex()

    const styling = {
      ...cssAdapter,
      analyze: vi.fn(cssAdapter.analyze),
    }

    const framework = {
      ...htmlAdapter,
      analyze: vi.fn(htmlAdapter.analyze),
    }

    const styles = css('file:///styles.css', '.button { color: red; }')
    const markup = html('file:///index.html', '<button class="button">Hello</button>')

    await index.update(styles, styling)
    await index.update(markup, framework)

    const originalStyles = index.get(styles.uri)
    const originalMarkup = index.get(markup.uri)

    const replacement = css(styles.uri, '.card { color: blue; }')

    await index.update(replacement, styling)

    expect(styling.analyze).toHaveBeenCalledTimes(2)
    expect(framework.analyze).toHaveBeenCalledTimes(1)

    expect(index.get(styles.uri)).not.toBe(originalStyles)
    expect(index.get(markup.uri)).toBe(originalMarkup)

    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
    expect(index.classIndex.findReferences('button')).toHaveLength(1)

    const update = await index.update({ ...markup }, framework)

    expect(update.kind).toBe('unchanged')
    expect(framework.analyze).toHaveBeenCalledTimes(1)

    await expectFullReanalysis(index, [replacement, markup])
  })

  it('updates decoded class relationships and preserves source locations', async () => {
    const index = createDocumentAnalysisIndex()

    const styles = css('file:///styles.css', String.raw`.foo\:bar { color: red; }`)

    const original = html('file:///index.html', '<div class="foo&#58;bar"></div>')

    await index.update(styles, cssAdapter)
    await index.update(original, htmlAdapter)

    const [definition] = index.classIndex.findDefinitions('foo:bar')
    const [reference] = index.classIndex.findReferences('foo:bar')

    if (!definition || !reference) {
      throw new Error('Expected decoded class findings')
    }

    expect(
      styles.content.slice(
        definition.location.range.start.offset,
        definition.location.range.end.offset,
      ),
    ).toBe(String.raw`.foo\:bar`)

    expect(
      original.content.slice(
        reference.location.range.start.offset,
        reference.location.range.end.offset,
      ),
    ).toBe('foo&#58;bar')

    expect(index.classIndex.findRelationshipsForDefinition(definition)).toHaveLength(1)

    const replacement = html(original.uri, '<div class="Foo&#58;bar"></div>')

    await index.update(replacement, htmlAdapter)

    expect(index.classIndex.findReferences('foo:bar')).toEqual([])
    expect(index.classIndex.findReferences('Foo:bar')).toHaveLength(1)
    expect(index.classIndex.findRelationshipsForDefinition(definition)).toEqual([])

    await expectFullReanalysis(index, [styles, replacement])
  })

  it('updates custom property dependency chains when definitions change', async () => {
    const index = createDocumentAnalysisIndex()

    const tokens = css('file:///tokens.css', ':root { --brand: red; }')
    const styles = css(
      'file:///styles.css',
      '.button { --accent: var(--brand); color: var(--accent); }',
    )

    await index.update(tokens, cssAdapter)
    await index.update(styles, cssAdapter)

    const unchanged = index.get(styles.uri)

    expect(analyzeCustomPropertyDependencies(index.customPropertyIndex).dependencies).toHaveLength(
      2,
    )

    const replacement = css(tokens.uri, ':root { --other: blue; }')

    await index.update(replacement, cssAdapter)

    expect(index.get(styles.uri)).toBe(unchanged)

    const analysis = analyzeCustomPropertyDependencies(index.customPropertyIndex)

    expect(analysis.dependencies.map(({ definition }) => definition.name)).toEqual(['--accent'])

    expect(analysis.potentiallyUnresolvedReferences.map(({ name }) => name)).toEqual(['--brand'])

    expect(index.customPropertyIndex.findDefinitions('--brand')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--other')).toHaveLength(1)

    await expectFullReanalysis(index, [replacement, styles])

    await index.update(tokens, cssAdapter)

    expect(
      analyzeCustomPropertyDependencies(index.customPropertyIndex).potentiallyUnresolvedReferences,
    ).toEqual([])

    await expectFullReanalysis(index, [tokens, styles])
  })

  it('updates potential style conflicts after replacement and removal', async () => {
    const index = createDocumentAnalysisIndex()

    const styles = css('file:///styles.css', '.button { margin: 1rem; }')
    const theme = css('file:///theme.css', '.primary { margin-left: 2rem; }')

    await index.update(styles, cssAdapter)
    await index.update(theme, cssAdapter)

    expect(detectPotentialStyleConflicts(index.listStyleRules())).toHaveLength(1)

    const replacement = css(theme.uri, '.primary { padding: 2rem; }')

    await index.update(replacement, cssAdapter)

    expect(detectPotentialStyleConflicts(index.listStyleRules())).toEqual([])

    await index.update(theme, cssAdapter)

    expect(detectPotentialStyleConflicts(index.listStyleRules())).toHaveLength(1)

    expect(index.remove(theme.uri)).toBe(true)

    expect(detectPotentialStyleConflicts(index.listStyleRules())).toEqual([])
    expect(index.classIndex.findDefinitions('primary')).toEqual([])

    await expectFullReanalysis(index, [styles])
  })

  it('preserves partial findings and removes them after a failed analysis', async () => {
    const index = createDocumentAnalysisIndex()

    const original = css('file:///styles.css', '.button { --brand: red; }')

    await index.update(original, cssAdapter)

    const partial = css(original.uri, '.broken { color red; height: 1px; }')

    await index.update(partial, cssAdapter)

    expect(index.get(original.uri)?.result.status).toBe('partial')
    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findDefinitions('broken')).toHaveLength(1)
    expect(index.customPropertyIndex.findDefinitions('--brand')).toEqual([])

    await expectFullReanalysis(index, [partial])

    await index.update(
      {
        ...partial,
        languageId: 'scss',
      },
      cssAdapter,
    )

    expect(index.get(original.uri)?.result.status).toBe('failed')
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)
    expect(index.listStyleRules()).toEqual([])

    await index.update(original, cssAdapter)

    expect(index.get(original.uri)?.result.status).toBe('complete')
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.customPropertyIndex.findDefinitions('--brand')).toHaveLength(1)

    await expectFullReanalysis(index, [original])
  })

  it('preserves embedded stylesheet findings without implicitly analyzing them', async () => {
    const index = createDocumentAnalysisIndex()

    const markup = html(
      'file:///index.html',
      '<style>.button { color: red; }</style><button class="button"></button>',
    )

    await index.update(markup, htmlAdapter)

    const analysis = index.get(markup.uri)

    if (analysis?.kind !== 'framework') {
      throw new Error('Expected a framework analysis')
    }

    expect(analysis.result.styleBlocks).toHaveLength(1)
    expect(index.classIndex.findReferences('button')).toHaveLength(1)
    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.listStyleRules()).toEqual([])

    await expectFullReanalysis(index, [markup])
  })

  it('remains consistent with full reanalysis after a sequence of document changes', async () => {
    const index = createDocumentAnalysisIndex()

    const tokens = css('file:///tokens.css', ':root { --brand: red; }')
    const styles = css('file:///styles.css', '.button { color: var(--brand); margin: 1rem; }')
    const markup = html('file:///index.html', '<button class="button">Hello</button>')
    const theme = css('file:///theme.css', '.primary { margin-left: 2rem; }')

    await index.update(tokens, cssAdapter)
    await index.update(styles, cssAdapter)
    await index.update(markup, htmlAdapter)
    await index.update(theme, cssAdapter)

    await expectFullReanalysis(index, [tokens, styles, markup, theme])

    const updatedTokens = css(tokens.uri, ':root { --brand: blue; }')
    const updatedStyles = css(styles.uri, '.card { color: var(--brand); padding: 1rem; }')
    const updatedMarkup = html(markup.uri, '<div class="card primary">Hello</div>')

    await index.update(updatedTokens, cssAdapter)
    await index.update(updatedStyles, cssAdapter)
    await index.update(updatedMarkup, htmlAdapter)

    await expectFullReanalysis(index, [updatedTokens, updatedStyles, updatedMarkup, theme])

    index.remove(theme.uri)

    const additional = css('file:///additional.css', '.primary { padding-left: 2rem; }')

    await index.update(additional, cssAdapter)

    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.classIndex.findReferences('button')).toEqual([])
    expect(index.has(theme.uri)).toBe(false)

    expect(detectPotentialStyleConflicts(index.listStyleRules())).toHaveLength(1)

    await expectFullReanalysis(index, [updatedTokens, updatedStyles, updatedMarkup, additional])
  })
})
