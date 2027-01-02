import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

import { createCli } from '../src/cli.js'
import * as projectAnalysis from '../src/project-analysis.js'

const dashboard = fileURLToPath(
  new URL('../../../tests/fixtures/projects/dashboard/', import.meta.url),
)

function createTestCli() {
  const writeOutput = vi.fn<(message: string) => void>()
  const writeError = vi.fn<(message: string) => void>()

  const cli = createCli({
    version: '1.2.3',
    writeOutput,
    writeError,
  })

  return { cli, writeOutput, writeError }
}

describe('analyze command', () => {
  it.each(['--help', '-h'])('displays analysis help for %s', async (option) => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(await cli.run(['analyze', option])).toBe(0)

    expect(writeOutput).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('deansu analyze <directory> [--json]'),
    )

    expect(writeError).not.toHaveBeenCalled()
  })

  it('requires a project directory', async () => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(await cli.run(['analyze'])).toBe(1)
    expect(writeOutput).not.toHaveBeenCalled()

    expect(writeError).toHaveBeenCalledExactlyOnceWith(
      'Error: Expected a project directory\nRun "deansu --help" for usage.',
    )
  })

  it('rejects unknown analysis options', async () => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(await cli.run(['analyze', '.', '--unknown'])).toBe(1)
    expect(writeOutput).not.toHaveBeenCalled()

    expect(writeError).toHaveBeenCalledExactlyOnceWith(
      'Error: Unknown option: "--unknown"\nRun "deansu --help" for usage.',
    )
  })

  it('analyzes a representative project and writes a human-readable report', async () => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(await cli.run(['analyze', dashboard])).toBe(0)

    expect(writeOutput).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Documents: 5 (5 complete, 0 partial, 0 failed)'),
    )

    const output = writeOutput.mock.calls[0]?.[0]

    expect(output).toContain('Status: complete')
    expect(output).toContain('Potential style conflicts (inferred): 85')
    expect(writeError).not.toHaveBeenCalled()
  })

  it('writes a single structured JSON report without additional output', async () => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(await cli.run(['analyze', '--json', dashboard])).toBe(0)
    expect(writeOutput).toHaveBeenCalledTimes(1)
    expect(writeError).not.toHaveBeenCalled()

    const output = writeOutput.mock.calls[0]?.[0] ?? ''

    expect(JSON.parse(output)).toMatchObject({
      schemaVersion: 3,
      status: 'complete',
      diagnostics: [],
      summary: {
        documents: {
          total: 5,
          complete: 5,
          partial: 0,
          failed: 0,
        },
        styleRules: 27,
        customProperties: {
          dependencies: 19,
        },
        potentialStyleConflicts: 85,
      },
    })
  })

  it.each([
    ['js', 'jsx', 'javascript', 'javascriptreact'],
    ['ts', 'tsx', 'typescript', 'typescriptreact'],
  ])(
    'analyzes authored %s bootstrap and %s component sources',
    async (scriptExtension, componentExtension, scriptLanguage, componentLanguage) => {
      const { cli, writeOutput, writeError } = createTestCli()
      const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-script-'))

      try {
        await Promise.all([
          writeFile(
            join(directory, `launch.${scriptExtension}`),
            [
              "import { createRoot } from 'react-dom/client'",
              `import { Card } from './Card.${componentExtension}'`,
              "import './theme.css'",
              "createRoot(document.getElementById('root')).render(Card())",
            ].join('\n'),
            'utf8',
          ),
          writeFile(
            join(directory, `Card.${componentExtension}`),
            'export function Card() { return <article className="card">Example</article> }',
            'utf8',
          ),
          writeFile(join(directory, 'theme.css'), '.card { color: red; }', 'utf8'),
        ])

        expect(await cli.run(['analyze', directory, '--json'])).toBe(0)
        expect(writeOutput).toHaveBeenCalledTimes(1)
        expect(writeError).not.toHaveBeenCalled()

        const output = JSON.parse(writeOutput.mock.calls[0]?.[0] ?? '')

        expect(output).toMatchObject({
          schemaVersion: 3,
          status: 'complete',
          diagnostics: [],
          summary: {
            documents: {
              total: 3,
              complete: 3,
              partial: 0,
              failed: 0,
            },
            styleRules: 1,
            classes: {
              definitions: 1,
              references: 1,
            },
          },
        })

        expect(output.documents).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              uri: expect.stringMatching(`/launch\\.${scriptExtension}$`),
              languageId: scriptLanguage,
              status: 'complete',
              standalone: expect.objectContaining({
                adapterId: 'script',
                effective: true,
              }),
            }),
            expect.objectContaining({
              uri: expect.stringMatching(`/Card\\.${componentExtension}$`),
              languageId: componentLanguage,
              status: 'complete',
              standalone: expect.objectContaining({
                adapterId: 'script',
                effective: true,
              }),
            }),
          ]),
        )

        expect(output.findings.classes.relationships).toHaveLength(1)
      } finally {
        await rm(directory, { recursive: true, force: true })
      }
    },
  )

  it('returns exit code 2 while preserving partial analysis results', async () => {
    const { cli, writeOutput, writeError } = createTestCli()
    const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-partial-'))

    try {
      await writeFile(join(directory, 'styles.css'), '.broken { color red; height: 1px; }', 'utf8')

      expect(await cli.run(['analyze', directory, '--json'])).toBe(2)
      expect(writeOutput).toHaveBeenCalledTimes(1)
      expect(writeError).not.toHaveBeenCalled()

      const output = writeOutput.mock.calls[0]?.[0] ?? ''

      expect(JSON.parse(output)).toMatchObject({
        status: 'partial',
        diagnostics: [
          {
            code: 'css-syntax-error',
            severity: 'error',
          },
        ],
        summary: {
          documents: {
            total: 1,
            partial: 1,
          },
          styleRules: 1,
        },
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('returns exit code 1 with a structured report for a failed project', async () => {
    const { cli, writeOutput, writeError } = createTestCli()
    const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-failed-'))

    try {
      const missing = join(directory, 'missing')

      expect(await cli.run(['analyze', missing, '--json'])).toBe(1)
      expect(writeOutput).toHaveBeenCalledTimes(1)
      expect(writeError).not.toHaveBeenCalled()

      const output = writeOutput.mock.calls[0]?.[0] ?? ''

      expect(JSON.parse(output)).toMatchObject({
        status: 'failed',
        documents: [],
        diagnostics: [
          {
            code: 'cli-unreadable-directory',
            severity: 'error',
          },
        ],
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('reports excluded resources in a partial project report', async () => {
    const { cli, writeOutput, writeError } = createTestCli()
    const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-excluded-'))

    try {
      await Promise.all([
        writeFile(join(directory, 'main.css'), '@import "./excluded.css"; .available {}', 'utf8'),
        writeFile(join(directory, 'excluded.css'), '.excluded {}', 'utf8'),
        writeFile(join(directory, '.gitignore'), 'excluded.css\n', 'utf8'),
      ])

      expect(await cli.run(['analyze', directory, '--json'])).toBe(2)
      expect(writeOutput).toHaveBeenCalledTimes(1)
      expect(writeError).not.toHaveBeenCalled()

      const output = writeOutput.mock.calls[0]?.[0] ?? ''

      expect(JSON.parse(output)).toMatchObject({
        status: 'partial',
        diagnostics: [
          {
            code: 'core-resource-excluded',
            severity: 'warning',
          },
        ],
        summary: {
          documents: {
            total: 1,
            complete: 1,
          },
        },
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('returns a failed project report for invalid configuration', async () => {
    const { cli, writeOutput, writeError } = createTestCli()
    const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-config-'))

    try {
      await Promise.all([
        writeFile(join(directory, 'styles.css'), '.available {}', 'utf8'),
        writeFile(
          join(directory, 'deansu.config.json'),
          JSON.stringify({ discovery: { maxFileBytes: 0 } }),
          'utf8',
        ),
      ])

      expect(await cli.run(['analyze', directory, '--json'])).toBe(1)
      expect(writeOutput).toHaveBeenCalledTimes(1)
      expect(writeError).not.toHaveBeenCalled()

      const output = writeOutput.mock.calls[0]?.[0] ?? ''

      expect(JSON.parse(output)).toMatchObject({
        status: 'failed',
        documents: [],
        diagnostics: [
          {
            code: 'cli-invalid-configuration',
            severity: 'error',
          },
        ],
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it.each([{}, { moduleStylesheetProfile: 'retained-static-imports' }])(
    'reports unsupported analysis configuration: %j',
    async (analysis) => {
      const { cli, writeOutput, writeError } = createTestCli()
      const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-analysis-config-'))

      try {
        await Promise.all([
          writeFile(join(directory, 'styles.css'), '.available {}', 'utf8'),
          writeFile(join(directory, 'deansu.config.json'), JSON.stringify({ analysis }), 'utf8'),
        ])

        expect(await cli.run(['analyze', directory, '--json'])).toBe(1)
        expect(writeOutput).toHaveBeenCalledTimes(1)
        expect(writeError).not.toHaveBeenCalled()

        const output = writeOutput.mock.calls[0]?.[0] ?? ''

        expect(JSON.parse(output)).toMatchObject({
          status: 'failed',
          documents: [],
          diagnostics: [
            {
              code: 'cli-invalid-configuration',
              severity: 'error',
              source: 'cli',
              message: 'Unknown configuration property: analysis',
            },
          ],
        })
      } finally {
        await rm(directory, { recursive: true, force: true })
      }
    },
  )

  it('preserves available analysis when an ignore file cannot be loaded', async () => {
    const { cli, writeOutput, writeError } = createTestCli()
    const directory = await mkdtemp(join(tmpdir(), 'deansu-cli-ignore-'))

    try {
      await Promise.all([
        writeFile(join(directory, 'styles.css'), '.available {}', 'utf8'),
        writeFile(join(directory, '.gitignore'), ' '.repeat(1024 * 1024 + 1), 'utf8'),
      ])

      expect(await cli.run(['analyze', directory, '--json'])).toBe(2)
      expect(writeOutput).toHaveBeenCalledTimes(1)
      expect(writeError).not.toHaveBeenCalled()

      const output = writeOutput.mock.calls[0]?.[0] ?? ''

      expect(JSON.parse(output)).toMatchObject({
        status: 'partial',
        diagnostics: [
          {
            code: 'cli-invalid-gitignore',
            severity: 'warning',
          },
        ],
        summary: {
          documents: {
            total: 1,
            complete: 1,
          },
        },
      })
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('reports unexpected analysis failures on standard error', async () => {
    const { cli, writeOutput, writeError } = createTestCli()

    vi.spyOn(projectAnalysis, 'analyzeProject').mockRejectedValueOnce(
      new Error('\u001b[31mAnalysis failed'),
    )

    expect(await cli.run(['analyze', dashboard])).toBe(1)
    expect(writeOutput).not.toHaveBeenCalled()

    expect(writeError).toHaveBeenCalledExactlyOnceWith('Error: \\u001b[31mAnalysis failed')
  })

  it('handles non-Error analysis failures', async () => {
    const { cli, writeOutput, writeError } = createTestCli()

    vi.spyOn(projectAnalysis, 'analyzeProject').mockRejectedValueOnce('Analysis failed')

    expect(await cli.run(['analyze', dashboard])).toBe(1)
    expect(writeOutput).not.toHaveBeenCalled()
    expect(writeError).toHaveBeenCalledExactlyOnceWith('Error: Analysis failed')
  })
})
