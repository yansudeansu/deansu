import { describe, expect, it, vi } from 'vitest'

import { createCli } from '../src/cli.js'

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

describe('createCli', () => {
  it.each([{ args: [] }, { args: ['help'] }, { args: ['-h'] }, { args: ['--help'] }])(
    'displays help for $args',
    ({ args }) => {
      const { cli, writeOutput, writeError } = createTestCli()

      expect(cli.run(args)).toBe(0)
      expect(writeOutput).toHaveBeenCalledWith(expect.stringContaining('Usage: deansu'))
      expect(writeError).not.toHaveBeenCalled()
    },
  )

  it.each(['version', '-v', '--version'])('displays the version for %s', (command) => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(cli.run([command])).toBe(0)
    expect(writeOutput).toHaveBeenCalledExactlyOnceWith('1.2.3')
    expect(writeError).not.toHaveBeenCalled()
  })

  it('reports an unknown command', () => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(cli.run(['unknown'])).toBe(1)
    expect(writeOutput).not.toHaveBeenCalled()

    expect(writeError).toHaveBeenCalledExactlyOnceWith(
      'Error: Unknown command: "unknown"\nRun "deansu --help" for usage.',
    )
  })

  it('reports an unknown option', () => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(cli.run(['--unknown'])).toBe(1)
    expect(writeOutput).not.toHaveBeenCalled()

    expect(writeError).toHaveBeenCalledExactlyOnceWith(
      'Error: Unknown option: "--unknown"\nRun "deansu --help" for usage.',
    )
  })

  it('rejects unexpected arguments', () => {
    const { cli, writeOutput, writeError } = createTestCli()

    expect(cli.run(['help', 'extra', '--unknown'])).toBe(1)
    expect(writeOutput).not.toHaveBeenCalled()

    expect(writeError).toHaveBeenCalledExactlyOnceWith(
      'Error: Unexpected arguments: "extra" "--unknown"\nRun "deansu --help" for usage.',
    )
  })

  it('escapes control characters in invalid arguments', () => {
    const { cli, writeError } = createTestCli()

    expect(cli.run(['\u001b[31m'])).toBe(1)

    expect(writeError).toHaveBeenCalledExactlyOnceWith(
      'Error: Unknown command: "\\u001b[31m"\nRun "deansu --help" for usage.',
    )
  })

  it('initializes an independent analysis index for each CLI instance', () => {
    const first = createTestCli().cli
    const second = createTestCli().cli

    expect(first.analysisIndex.size).toBe(0)
    expect(second.analysisIndex.size).toBe(0)
    expect(first.analysisIndex).not.toBe(second.analysisIndex)
  })
})
