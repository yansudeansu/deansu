import { describe, expect, it } from 'vitest'

import {
  createExclusionMatcher,
  createExplicitExclusionMatcher,
  isDefaultExcluded,
} from '../src/exclusions.js'

describe('createExclusionMatcher', () => {
  it.each([
    'node_modules',
    '.git',
    '.hg',
    '.svn',
    'dist',
    'build',
    'out',
    'coverage',
    '.turbo',
    '.cache',
    '.next',
    '.nuxt',
    '.output',
    'storybook-static',
  ])('excludes the default directory %s at any depth', (directory) => {
    const isExcluded = createExclusionMatcher()

    expect(isExcluded(directory)).toBe(true)
    expect(isExcluded(`packages/app/${directory}`)).toBe(true)
    expect(isExcluded(`.hidden/${directory}`)).toBe(true)
  })

  it.each([
    'src',
    'styles',
    'src/button.css',
    'src/index.html',
    '.config',
    'src/distribution',
    'src/rebuild',
    'src/node_modules.css',
  ])('preserves ordinary project paths: %s', (path) => {
    expect(createExclusionMatcher()(path)).toBe(false)
  })

  it('supports custom file exclusion patterns', () => {
    const isExcluded = createExclusionMatcher(['**/*.test.css'])

    expect(isExcluded('button.test.css')).toBe(true)
    expect(isExcluded('src/button.test.css')).toBe(true)
    expect(isExcluded('src/button.css')).toBe(false)
  })

  it('supports project-relative exclusion patterns', () => {
    const isExcluded = createExclusionMatcher(['generated'])

    expect(isExcluded('generated')).toBe(true)
    expect(isExcluded('src/generated')).toBe(false)
  })

  it('supports matching entire directory names at any depth', () => {
    const isExcluded = createExclusionMatcher(['**/generated'])

    expect(isExcluded('generated')).toBe(true)
    expect(isExcluded('src/generated')).toBe(true)
    expect(isExcluded('src/generated.css')).toBe(false)
  })

  it('excludes subtree roots as well as their descendants', () => {
    const isExcluded = createExclusionMatcher(['generated/**'])

    expect(isExcluded('generated')).toBe(true)
    expect(isExcluded('generated/theme.css')).toBe(true)
    expect(isExcluded('generated/nested/index.html')).toBe(true)
    expect(isExcluded('src/generated')).toBe(false)
  })

  it('supports nested subtree exclusions', () => {
    const isExcluded = createExclusionMatcher(['**/generated/**'])

    expect(isExcluded('generated')).toBe(true)
    expect(isExcluded('src/generated')).toBe(true)
    expect(isExcluded('src/generated/theme.css')).toBe(true)
    expect(isExcluded('src/theme.css')).toBe(false)
  })

  it('supports multiple exclusion patterns', () => {
    const isExcluded = createExclusionMatcher(['**/*.test.css', 'examples/**'])

    expect(isExcluded('src/button.test.css')).toBe(true)
    expect(isExcluded('examples')).toBe(true)
    expect(isExcluded('examples/index.html')).toBe(true)
    expect(isExcluded('src/button.css')).toBe(false)
  })

  it('preserves default exclusions when custom patterns are provided', () => {
    const isExcluded = createExclusionMatcher(['examples/**'])

    expect(isExcluded('node_modules')).toBe(true)
    expect(isExcluded('.git')).toBe(true)
    expect(isExcluded('examples')).toBe(true)
    expect(isExcluded('src')).toBe(false)
  })

  it('captures an independent snapshot of exclusion patterns', () => {
    const exclusions = ['examples/**']
    const isExcluded = createExclusionMatcher(exclusions)

    exclusions.push('src/**')

    expect(isExcluded('examples')).toBe(true)
    expect(isExcluded('src')).toBe(false)
  })
})

describe('isDefaultExcluded', () => {
  it('identifies built-in exclusions independently', () => {
    expect(isDefaultExcluded('packages/ui/dist')).toBe(true)
    expect(isDefaultExcluded('apps/site/node_modules')).toBe(true)
    expect(isDefaultExcluded('packages/ui/src')).toBe(false)
  })
})

describe('createExplicitExclusionMatcher', () => {
  it('does not implicitly exclude build output or dependencies', () => {
    const isExcluded = createExplicitExclusionMatcher()

    expect(isExcluded('packages/ui/dist')).toBe(false)
    expect(isExcluded('apps/site/node_modules')).toBe(false)
  })

  it('allows explicitly excluding build output and dependencies', () => {
    const isExcluded = createExplicitExclusionMatcher(['**/dist/**', '**/node_modules/**'])

    expect(isExcluded('packages/ui/dist')).toBe(true)
    expect(isExcluded('packages/ui/dist/styles.css')).toBe(true)
    expect(isExcluded('apps/site/node_modules')).toBe(true)
    expect(isExcluded('packages/ui/src/styles.css')).toBe(false)
  })
})
