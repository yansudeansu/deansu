import type { SourceLocation } from '@deansu/contracts'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { analyzeDiscoveredProject, analyzeProject } from '../src/project-analysis.js'
import type { ProjectAnalysisDiagnostic } from '../src/project-analysis-result.js'
import { escapeTerminalText, formatJsonReport, formatTextReport } from '../src/project-report.js'

const rootUri = 'file:///project'

async function createReport(diagnostics: readonly ProjectAnalysisDiagnostic[] = []) {
  return analyzeDiscoveredProject({
    rootUri,
    documents: [],
    diagnostics,
    isExcluded: () => false,
    isExplicitlyExcluded: () => false,
    resources: { workspace: true, dependencies: true },
    maxFileBytes: 1048576,
    respectGitignore: true,
  })
}

function createLocation(uri: string, line: number, column: number): SourceLocation {
  return {
    uri,
    range: {
      start: { line, column, offset: 10 },
      end: { line, column: column + 1, offset: 11 },
    },
  }
}

describe('escapeTerminalText', () => {
  it('preserves ordinary Unicode text', () => {
    expect(escapeTerminalText('Example 🎨 こんにちは')).toBe('Example 🎨 こんにちは')
  })

  it('escapes control characters and bidirectional formatting controls', () => {
    expect(escapeTerminalText('\u001b[31m\r\n\u009b\u202e\u2028')).toBe(
      '\\u001b[31m\\u000d\\u000a\\u009b\\u202e\\u2028',
    )
  })
})

describe('formatTextReport', () => {
  it('formats an empty project summary', async () => {
    const result = await createReport()
    const output = formatTextReport(result)

    expect(output).toContain('Deansu project analysis')
    expect(output).toContain(`Project: ${rootUri}`)
    expect(output).toContain('Status: complete')
    expect(output).toContain('Documents: 0 (0 complete, 0 partial, 0 failed)')
    expect(output).toContain('Diagnostics: 0 (0 errors, 0 warnings, 0 info, 0 hints)')
    expect(output).toContain('Style rules: 0')
    expect(output).toContain('Embedded stylesheet blocks: 0')
    expect(output).toContain('Potential style conflicts (inferred): 0')
    expect(output).not.toContain('Diagnostic details:')
  })

  it('distinguishes source evidence from inferred findings', async () => {
    const result = await analyzeDiscoveredProject({
      rootUri,
      diagnostics: [],
      isExcluded: () => false,
      isExplicitlyExcluded: () => false,
      resources: { workspace: true, dependencies: true },
      maxFileBytes: 1048576,
      respectGitignore: true,
      documents: [
        {
          uri: `${rootUri}/styles.css`,
          languageId: 'css',
          content: `
:root { --accent: red; }
.button { color: var(--accent); }
.button { color: blue; }
`,
        },
        {
          uri: `${rootUri}/index.html`,
          languageId: 'html',
          content:
            '<!doctype html><html><head><title>Test</title></head><body><button class="button">Example</button></body></html>',
        },
      ],
    })

    const output = formatTextReport(result)

    expect(output).toContain('Relationships: 2')
    expect(output).toContain('Source evidence: 2')
    expect(output).toContain('Inferred evidence: 0')
    expect(output).toContain('Runtime evidence: 0')
    expect(output).toContain('Potential dependencies: 1')
    expect(output).toContain('Potential style conflicts (inferred): 1')
    expect(output).toContain(
      'Class relationships identify shared names, not confirmed selector matches.',
    )
    expect(output).toContain(
      'Potential findings do not establish runtime applicability or cascade winners.',
    )
  })

  it('reports contextual Vue template findings', async () => {
    const directory = fileURLToPath(
      new URL('../../../tests/fixtures/projects/vue-project', import.meta.url),
    )

    const result = await analyzeProject(directory)
    const output = formatTextReport(result)

    expect(output).toContain('Status: complete')
    expect(output).toContain('Documents: 5 (5 complete, 0 partial, 0 failed)')
    expect(output).toContain('Embedded stylesheet blocks: 1')
    expect(output).toContain('Declarations: 1')
    expect(output).toContain('Static: 4')
    expect(output).toContain('Possible: 1')
    expect(output).toContain('Resolved: 5')
    expect(output).toContain('Contextual template interpretations: 1')
    expect(output).not.toContain('Diagnostic details:')
    expect(output).not.toContain('not analyzed')
  })

  it('reports dynamic React findings and unsupported resources', async () => {
    const directory = fileURLToPath(
      new URL('../../../tests/fixtures/projects/react', import.meta.url),
    )

    const result = await analyzeProject(directory)
    const output = formatTextReport(result)

    expect(output).toContain('Status: partial')
    expect(output).toContain('Declarations: 4')
    expect(output).toContain('Static: 6')
    expect(output).toContain('Possible: 8')
    expect(output).toContain('Unresolved: 1')
    expect(output).toContain('Resolved: 2')
    expect(output).toContain('[core-resource-unsupported-language]')
    expect(output).toContain('Unsupported stylesheet language (scss)')
    expect(output).not.toContain('[core-resource-missing]')
  })

  it('formats diagnostic positions using one-based lines and columns', async () => {
    const uri = `${rootUri}/styles.css`

    const result = await createReport([
      {
        uri,
        code: 'example-error',
        severity: 'error',
        source: 'test',
        message: 'Example diagnostic',
        location: createLocation(uri, 4, 7),
        relatedLocations: [createLocation(`${rootUri}/other.css`, 0, 1)],
      },
    ])

    const output = formatTextReport(result)

    expect(output).toContain('Diagnostic details:')
    expect(output).toContain(`error [example-error] ${uri}:5:8`)
    expect(output).toContain('Example diagnostic')
    expect(output).toContain(`Related: ${rootUri}/other.css:1:2`)
  })

  it('formats diagnostics without source locations', async () => {
    const uri = `${rootUri}/large.css`

    const result = await createReport([
      {
        uri,
        code: 'cli-file-too-large',
        severity: 'warning',
        source: 'cli',
        message: 'Source file is too large',
      },
    ])

    const output = formatTextReport(result)

    expect(output).toContain(`warning [cli-file-too-large] ${uri}`)
    expect(output).toContain('Source file is too large')
    expect(output).not.toContain('Related:')
  })

  it('escapes untrusted diagnostic messages', async () => {
    const result = await createReport([
      {
        uri: `${rootUri}/styles.css`,
        code: 'example-warning',
        severity: 'warning',
        source: 'test',
        message: '\u001b[31mMessage\r\n\u009b\u202e',
      },
    ])

    const output = formatTextReport(result)

    expect(output).toContain('\\u001b[31mMessage\\u000d\\u000a\\u009b\\u202e')
    expect(output).not.toContain('\u001b')
    expect(output).not.toContain('\u009b')
    expect(output).not.toContain('\u202e')
  })
})

describe('formatJsonReport', () => {
  it('serializes the complete structured report', async () => {
    const result = await createReport()
    const output = formatJsonReport(result)

    expect(JSON.parse(output)).toEqual({ ...result, schemaVersion: 3 })
    expect(output).toContain('"schemaVersion":3')
  })

  it('preserves zero-based positions and diagnostic content', async () => {
    const uri = `${rootUri}/styles.css`

    const result = await createReport([
      {
        uri,
        code: 'example-error',
        severity: 'error',
        source: 'test',
        message: '\u001b[31mExample\u009b\u202e',
        location: createLocation(uri, 4, 7),
      },
    ])

    const output = formatJsonReport(result)

    expect(JSON.parse(output)).toEqual({ ...result, schemaVersion: 3 })
    expect(output).toContain('"line":4')
    expect(output).toContain('"column":7')
    expect(output).toContain('\\u001b')
    expect(output).toContain('\\u009b')
    expect(output).toContain('\\u202e')
    expect(output).not.toContain('\u001b')
    expect(output).not.toContain('\u009b')
    expect(output).not.toContain('\u202e')
  })
})
