import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { resolve } from 'node:path'
import process from 'node:process'

const root = resolve(import.meta.dirname, '..')
const branch = process.env.VERCEL_GIT_COMMIT_REF
const head = process.env.VERCEL_GIT_COMMIT_SHA

function shouldBuild() {
  if (!branch || !head || ['master', 'develop'].includes(branch)) {
    return true
  }

  try {
    const base =
      process.env.VERCEL_GIT_PREVIOUS_SHA ||
      execFileSync('git', ['merge-base', 'origin/develop', head], {
        cwd: root,
        encoding: 'utf8',
      }).trim()

    const result = JSON.parse(
      execFileSync(process.execPath, ['scripts/affected-previews.mjs', base, head], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          DEANSU_STANDALONE_TURBO: process.env.DEANSU_STANDALONE_TURBO ?? 'true',
        },
      }),
    )

    return result.website !== false
  } catch {
    console.warn('Unable to determine affected website status; allowing build')
    return true
  }
}

const build = shouldBuild()

console.log(build ? 'Website build required' : 'Website build not required')
process.exitCode = build ? 1 : 0
