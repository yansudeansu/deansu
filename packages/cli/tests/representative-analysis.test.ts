import type { SourceLocation } from '@deansu/contracts'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { analyzeProject } from '../src/project-analysis.js'
import { formatJsonReport, type JsonProjectAnalysisReport } from '../src/project-report.js'

const fixturesDirectory = fileURLToPath(
  new URL('../../../tests/fixtures/projects/', import.meta.url),
)

async function readLocation(location: SourceLocation): Promise<string> {
  const content = await readFile(fileURLToPath(location.uri), 'utf8')

  return content.slice(location.range.start.offset, location.range.end.offset)
}

const projects = [
  {
    name: 'dashboard',
    className: 'button',
    expected: {
      styleRules: 27,
      embeddedStyleBlocks: 0,
      classes: {
        definitions: 28,
        references: 35,
        relationships: {
          total: 62,
          source: 62,
          inferred: 0,
          runtime: 0,
        },
      },
      customProperties: {
        definitions: 5,
        references: 19,
        dependencies: 19,
        potentiallyUnresolvedReferences: 0,
        potentialCycles: 0,
      },
      potentialStyleConflicts: 85,
    },
  },
  {
    name: 'editorial',
    className: 'article-title',
    expected: {
      styleRules: 29,
      embeddedStyleBlocks: 0,
      classes: {
        definitions: 24,
        references: 30,
        relationships: {
          total: 36,
          source: 36,
          inferred: 0,
          runtime: 0,
        },
      },
      customProperties: {
        definitions: 10,
        references: 31,
        dependencies: 30,
        potentiallyUnresolvedReferences: 1,
        potentialCycles: 0,
      },
      potentialStyleConflicts: 90,
    },
  },
] as const

describe.each(projects)('$name project analysis', ({ name, className, expected }) => {
  it('preserves expected findings, evidence, and source locations in JSON output', async () => {
    const directory = join(fixturesDirectory, name)
    const result = await analyzeProject(directory)
    const output = formatJsonReport(result)
    const report: JsonProjectAnalysisReport = JSON.parse(output)

    function restoreFindings(findings: JsonProjectAnalysisReport['findings']) {
      function restore(candidate: (typeof findings.potentialStyleConflicts)[number]['first']) {
        const rule = findings.styleRules[candidate.rule]
        const selector = rule?.selectors[candidate.selector]
        const declaration = rule?.declarations[candidate.declaration]

        if (!rule || !selector || !declaration) {
          throw new Error('Invalid style conflict candidate reference')
        }

        return { rule, selector, declaration }
      }

      return {
        ...findings,
        potentialStyleConflicts: findings.potentialStyleConflicts.map(
          ({ first, second, ...conflict }) => ({
            first: restore(first),
            second: restore(second),
            ...conflict,
          }),
        ),
      }
    }

    expect({
      ...report,
      schemaVersion: 2,
      findings: restoreFindings(report.findings),
      contextualFindings: restoreFindings(report.contextualFindings),
    }).toEqual(result)

    expect(report.schemaVersion).toBe(3)
    expect(formatJsonReport(result)).toBe(output)
    expect(output.length).toBeLessThan(JSON.stringify(result).length)
    expect(report.status).toBe('complete')
    expect(report.diagnostics).toEqual([])

    expect(report.summary).toEqual({
      documents: {
        total: 5,
        complete: 5,
        partial: 0,
        failed: 0,
      },
      diagnostics: {
        total: 0,
        error: 0,
        warning: 0,
        info: 0,
        hint: 0,
      },
      ...expected,
    })

    expect(
      report.findings.customProperties.dependencies.every(
        ({ evidence }) => evidence.kind === 'inferred',
      ),
    ).toBe(true)

    expect(
      report.findings.potentialStyleConflicts.every(({ evidence }) => evidence.kind === 'inferred'),
    ).toBe(true)

    const relationship = report.findings.classes.relationships.find(
      ({ definition, reference }) => definition.name === className && reference.name === className,
    )

    if (!relationship) {
      throw new Error(`Expected a relationship for ${className}`)
    }

    expect(relationship.evidence.kind).toBe('source')

    expect(await readLocation(relationship.definition.location)).toBe(`.${className}`)
    expect(await readLocation(relationship.reference.location)).toBe(className)

    report.documents.forEach((document) => {
      expect(document).not.toHaveProperty('content')
    })
  })
})

describe('editorial project unresolved references', () => {
  it('preserves potentially unresolved custom property references with fallbacks', async () => {
    const result = await analyzeProject(join(fixturesDirectory, 'editorial'))

    expect(result.status).toBe('complete')

    expect(result.findings.customProperties.potentiallyUnresolvedReferences).toMatchObject([
      {
        name: '--feature-accent',
        fallback: {
          text: ' var(--accent-color)',
        },
      },
    ])
  })
})
