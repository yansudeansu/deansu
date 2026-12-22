import { createDocumentAnalysisIndex, type DocumentAnalysisIndex } from '@deansu/core'

export interface CliOptions {
  readonly version: string
  readonly writeOutput: (message: string) => void
  readonly writeError: (message: string) => void
}

export type CliExitCode = 0 | 1

export interface DeansuCli {
  readonly analysisIndex: DocumentAnalysisIndex
  readonly run: (args: readonly string[]) => CliExitCode
}

const help = [
  'Deansu — Cross-framework CSS intelligence',
  '',
  'Usage: deansu [command]',
  '',
  'Commands:',
  '  help           Show help',
  '  version        Show version',
  '',
  'Options:',
  '  -h, --help     Show help',
  '  -v, --version  Show version',
].join('\n')

export function createCli(options: CliOptions): DeansuCli {
  const analysisIndex = createDocumentAnalysisIndex()

  function fail(message: string): CliExitCode {
    options.writeError(`Error: ${message}\nRun "deansu --help" for usage.`)

    return 1
  }

  return {
    analysisIndex,

    run(args) {
      const [command, ...remaining] = args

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
