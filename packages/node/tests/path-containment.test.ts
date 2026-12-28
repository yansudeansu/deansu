import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isPathWithin } from '../src/path-containment.js'

const root = resolve('workspace')

describe('isPathWithin', () => {
  it.each([
    '.',
    'packages/ui',
    'packages/ui/dist/styles.css',
    'node_modules/.pnpm/package/node_modules/package',
    'packages/../apps/site',
    '..styles/theme.css',
  ])('accepts contained path %s', (path) => {
    expect(isPathWithin(root, resolve(root, path))).toBe(true)
  })

  it.each([
    '..',
    '../workspace-other/styles.css',
    '../outside/styles.css',
    'packages/../../outside.css',
  ])('rejects external path %s', (path) => {
    expect(isPathWithin(root, resolve(root, path))).toBe(false)
  })
})
