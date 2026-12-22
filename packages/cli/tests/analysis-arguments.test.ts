import { describe, expect, it } from 'vitest'

import { parseAnalysisArguments } from '../src/analysis-arguments.js'

describe('parseAnalysisArguments', () => {
  it.each([
    {
      args: ['.'],
      directory: '.',
      format: 'text',
    },
    {
      args: ['./my project'],
      directory: './my project',
      format: 'text',
    },
    {
      args: ['./src', '--json'],
      directory: './src',
      format: 'json',
    },
    {
      args: ['--json', './src'],
      directory: './src',
      format: 'json',
    },
    {
      args: ['--', '-project'],
      directory: '-project',
      format: 'text',
    },
    {
      args: ['--json', '--', '--project'],
      directory: '--project',
      format: 'json',
    },
    {
      args: ['--', '--json'],
      directory: '--json',
      format: 'text',
    },
  ])('parses $args', ({ args, directory, format }) => {
    expect(parseAnalysisArguments(args)).toEqual({
      kind: 'run',
      directory,
      format,
    })
  })

  it.each(['--help', '-h'])('recognizes the help option %s', (option) => {
    expect(parseAnalysisArguments([option])).toEqual({
      kind: 'help',
    })
  })

  it.each([[], ['--json'], [''], ['--']])('rejects a missing project directory: %j', (...args) => {
    expect(parseAnalysisArguments(args)).toEqual({
      kind: 'invalid',
      message: 'Expected a project directory',
    })
  })

  it.each(['--format', '--unknown', '-x'])('rejects unknown analysis options: %s', (option) => {
    expect(parseAnalysisArguments(['.', option])).toEqual({
      kind: 'invalid',
      message: `Unknown option: ${JSON.stringify(option)}`,
    })
  })

  it('rejects repeated JSON options', () => {
    expect(parseAnalysisArguments(['.', '--json', '--json'])).toEqual({
      kind: 'invalid',
      message: 'Option --json may only be specified once',
    })
  })

  it('rejects unexpected positional arguments', () => {
    expect(parseAnalysisArguments(['.', './other'])).toEqual({
      kind: 'invalid',
      message: 'Unexpected arguments: "./other"',
    })
  })

  it('rejects additional literal arguments after the option delimiter', () => {
    expect(parseAnalysisArguments(['.', '--', 'other'])).toEqual({
      kind: 'invalid',
      message: 'Unexpected arguments: "other"',
    })
  })

  it('rejects help combined with analysis arguments', () => {
    expect(parseAnalysisArguments(['--help', '.'])).toEqual({
      kind: 'invalid',
      message: 'Unknown option: "--help"',
    })
  })
})
