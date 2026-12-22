import type { AnalysisStatus } from '@deansu/contracts'
import { createDocumentAnalysisIndex, type DocumentAnalysisIndex } from '@deansu/core'

import { parseAnalysisArguments } from './analysis-arguments.js'
import { analyzeProject } from './project-analysis.js'
import { escapeTerminalText, formatJsonReport, formatTextReport } from './project-report.js'

export interface CliOptions {
  readonly version: string
  readonly writeOutput: (message: string) => void
  readonly writeError: (message: string) => void
}

export type CliExitCode = 0 | 1 | 2

export interface DeansuCli {
  readonly analysisIndex: DocumentAnalysisIndex
  readonly run: (args: readonly string[]) => Promise<CliExitCode>
}

const help = [
  'Deansu — Cross-framework CSS intelligence',
  '',
  'Usage: deansu [command]',
  '       deansu analyze <directory> [--json]',
  '',
  'Commands:',
  '  analyze        Analyze a local project',
  '  help           Show help',
  '  version        Show version',
  '',
  'Options:',
  '  -h, --help     Show help',
  '  -v, --version  Show version',
  '  --json         Output analysis as JSON',
  '',
  'Examples:',
  '  deansu analyze .',
  '  deansu analyze ./src --json',
].join('\n')

function analysisExitCode(status: AnalysisStatus): CliExitCode {
  switch (status) {
    case 'complete':
      return 0

    case 'failed':
      return 1

    case 'partial':
      return 2
  }
}

export function createCli(options: CliOptions): DeansuCli {
  const analysisIndex = createDocumentAnalysisIndex()

  function fail(message: string): CliExitCode {
    options.writeError(`Error: ${escapeTerminalText(message)}\nRun "deansu --help" for usage.`)

    return 1
  }

  async function runAnalysis(args: readonly string[]): Promise<CliExitCode> {
    const parsed = parseAnalysisArguments(args)

    if (parsed.kind === 'help') {
      options.writeOutput(help)

      return 0
    }

    if (parsed.kind === 'invalid') {
      return fail(parsed.message)
    }

    try {
      const result = await analyzeProject(parsed.directory, analysisIndex)

      options.writeOutput(
        parsed.format === 'json' ? formatJsonReport(result) : formatTextReport(result),
      )

      return analysisExitCode(result.status)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)

      options.writeError(`Error: ${escapeTerminalText(message)}`)

      return 1
    }
  }

  return {
    analysisIndex,

    async run(args) {
      const [command, ...remaining] = args

      if (command === 'analyze') {
        return runAnalysis(remaining)
      }

      if (remaining.length > 0) {
        return fail(
          `Unexpected arguments: ${remaining.map((argument) => JSON.stringify(argument)).join(' ')}`,
        )
      }

      switch (command) {
        case undefined:
        case 'help':
        case '-h':
        case '--help':
          options.writeOutput(help)
          return 0

        case 'version':
        case '-v':
        case '--version':
          options.writeOutput(options.version)
          return 0

        default:
          return fail(
            `Unknown ${command.startsWith('-') ? 'option' : 'command'}: ${JSON.stringify(command)}`,
          )
      }
    },
  }
}
