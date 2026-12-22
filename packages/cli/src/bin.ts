#!/usr/bin/env node

import process from 'node:process'

import manifest from '../package.json' with { type: 'json' }
import { createCli } from './cli.js'

const cli = createCli({
  version: manifest.version,
  writeOutput: (message) => process.stdout.write(`${message}\n`),
  writeError: (message) => process.stderr.write(`${message}\n`),
})

process.exitCode = await cli.run(process.argv.slice(2))
