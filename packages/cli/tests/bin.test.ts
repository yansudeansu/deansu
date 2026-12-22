import { beforeEach, describe, expect, it, vi } from 'vitest'

import manifest from '../package.json' with { type: 'json' }

const processMock = vi.hoisted(() => ({
  argv: ['node', 'deansu'],
  exitCode: -1,
  stdout: {
    write: vi.fn<(message: string) => boolean>(() => true),
  },
  stderr: {
    write: vi.fn<(message: string) => boolean>(() => true),
  },
}))

vi.mock('node:process', () => ({
  default: processMock,
}))

beforeEach(() => {
  vi.resetModules()

  processMock.argv = ['node', 'deansu']
  processMock.exitCode = -1
})

describe('CLI executable', () => {
  it('writes help to standard output and exits successfully', async () => {
    processMock.argv.push('--help')

    await import('../src/bin.js')

    expect(processMock.exitCode).toBe(0)
    expect(processMock.stdout.write).toHaveBeenCalledWith(expect.stringContaining('Usage: deansu'))
    expect(processMock.stderr.write).not.toHaveBeenCalled()
  })

  it('reads the version from the package manifest', async () => {
    processMock.argv.push('--version')

    await import('../src/bin.js')

    expect(processMock.exitCode).toBe(0)
    expect(processMock.stdout.write).toHaveBeenCalledExactlyOnceWith(`${manifest.version}\n`)
    expect(processMock.stderr.write).not.toHaveBeenCalled()
  })

  it('writes errors to standard error and sets a failing exit code', async () => {
    processMock.argv.push('--unknown')

    await import('../src/bin.js')

    expect(processMock.exitCode).toBe(1)
    expect(processMock.stdout.write).not.toHaveBeenCalled()

    expect(processMock.stderr.write).toHaveBeenCalledExactlyOnceWith(
      'Error: Unknown option: "--unknown"\nRun "deansu --help" for usage.\n',
    )
  })
})
