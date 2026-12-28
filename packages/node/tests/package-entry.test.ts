import { describe, expect, it } from 'vitest'
import { resolvePackageEntry } from '../src/package-entry.js'

function resolve(manifest: Readonly<Record<string, unknown>>, subpath = '.') {
  return resolvePackageEntry(manifest, {
    packageName: '@example/styles',
    subpath,
  })
}

describe('resolvePackageEntry', () => {
  it('resolves a root export', () => {
    expect(resolve({ exports: './styles.css' })).toBe('./styles.css')
  })

  it('resolves explicit subpath exports', () => {
    expect(resolve({ exports: { './styles.css': './dist/styles.css' } }, './styles.css')).toBe(
      './dist/styles.css',
    )
  })

  it('resolves wildcard exports', () => {
    expect(resolve({ exports: { './tokens/*': './src/tokens/*.css' } }, './tokens/colors')).toBe(
      './src/tokens/colors.css',
    )
  })

  it('supports the style condition', () => {
    expect(
      resolve({
        exports: {
          style: './styles.css',
          import: './index.js',
          default: './fallback.js',
        },
      }),
    ).toBe('./styles.css')
  })

  it('preserves declared condition ordering', () => {
    expect(
      resolve({
        exports: {
          import: './import.css',
          style: './styles.css',
        },
      }),
    ).toBe('./import.css')
  })

  it('selects the first valid array target', () => {
    expect(
      resolve({
        exports: {
          '.': ['./first.css', './second.css'],
        },
      }),
    ).toBe('./first.css')
  })

  it('does not expose private subpaths', () => {
    expect(resolve({ exports: { '.': './styles.css' } }, './private.css')).toBeUndefined()
  })

  it('respects explicitly blocked exports', () => {
    expect(
      resolve(
        {
          exports: {
            './*': './src/*',
            './private.css': null,
          },
        },
        './private.css',
      ),
    ).toBeUndefined()
  })

  it('does not fall back when exports is null', () => {
    expect(resolve({ exports: null, style: 'styles.css' })).toBeUndefined()
  })

  it('supports direct subpaths without exports', () => {
    expect(resolve({}, './dist/styles.css')).toBe('./dist/styles.css')
  })

  it.each(['styles.css', './styles.css'])('supports the legacy style field %s', (style) => {
    expect(resolve({ style })).toBe('./styles.css')
  })

  it('does not use JavaScript entry fields as stylesheet fallbacks', () => {
    expect(resolve({ main: './index.js', module: './module.js' })).toBeUndefined()
  })

  it.each([
    '../outside.css',
    '/styles.css',
    './src/../../outside.css',
    './node_modules/styles.css',
    './NODE_MODULES/styles.css',
    './%2e%2e/styles.css',
    './styles.css?raw',
    './styles.css#fragment',
    './src//styles.css',
    './src/./styles.css',
    'https://example.com/styles.css',
  ])('rejects unsafe export target %s', (target) => {
    expect(resolve({ exports: target })).toBeUndefined()
  })
})
