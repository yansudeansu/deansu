import { describe, expect, it, vi } from 'vitest'
import { createLocalResourceResolver, type ResourceUriNormalizer } from '../src/index.js'

const { URL } = globalThis as typeof globalThis & {
  readonly URL: new (
    specifier: string,
    baseUri: string,
  ) => {
    readonly href: string
  }
}

const normalizeUri: ResourceUriNormalizer = (specifier, baseUri) => {
  try {
    return new URL(specifier, baseUri).href
  } catch {
    return undefined
  }
}

const rootUri = 'file:///project'
const importerUri = 'file:///project/src/App.vue'

function createResolver(root = rootUri) {
  return createLocalResourceResolver({
    rootUri: root,
    normalizeUri,
  })
}

describe('createLocalResourceResolver', () => {
  it.each([
    ['theme.css', 'file:///project/src/theme.css'],
    ['./theme.css', 'file:///project/src/theme.css'],
    ['./styles/theme.css', 'file:///project/src/styles/theme.css'],
    ['../theme.css', 'file:///project/theme.css'],
    ['../styles/theme.scss', 'file:///project/styles/theme.scss'],
    ['./styles/../theme.css', 'file:///project/src/theme.css'],
    ['./theme.module.css', 'file:///project/src/theme.module.css'],
    ['./theme.less', 'file:///project/src/theme.less'],
    ['./template.html', 'file:///project/src/template.html'],
    ['./Theme.css', 'file:///project/src/Theme.css'],
    ['./theme', 'file:///project/src/theme'],
  ])('resolves %s to %s', (specifier, expected) => {
    expect(createResolver()(specifier, importerUri)).toEqual({ kind: 'resolved', uri: expected })
  })

  it('accepts a project root with a trailing slash', () => {
    expect(createResolver('file:///project/')('./theme.css', importerUri)).toEqual({
      kind: 'resolved',
      uri: 'file:///project/src/theme.css',
    })
  })

  it('supports virtual project documents', () => {
    const resolve = createResolver('playground:///workspace')

    expect(resolve('../styles/theme.scss', 'playground:///workspace/src/App.vue')).toEqual({
      kind: 'resolved',
      uri: 'playground:///workspace/styles/theme.scss',
    })
  })

  it('supports a virtual root directory', () => {
    const resolve = createResolver('playground:///')

    expect(resolve('./theme.css', 'playground:///App.vue')).toEqual({
      kind: 'resolved',
      uri: 'playground:///theme.css',
    })
  })

  it('supports project directories containing encoded spaces', () => {
    const resolve = createResolver('file:///my%20project')

    expect(resolve('./theme.css', 'file:///my%20project/App.vue')).toEqual({
      kind: 'resolved',
      uri: 'file:///my%20project/theme.css',
    })
  })

  it.each([
    '',
    ' ',
    ' theme.css',
    'theme.css ',
    './my theme.css',
    './my\ttheme.css',
    './my\ntheme.css',
    '/styles/theme.css',
    '//example.com/theme.css',
    'https://example.com/theme.css',
    'http://example.com/theme.css',
    'file:///project/theme.css',
    'data:text/css,body{}',
    'javascript:example',
    'C:/project/theme.css',
    'C:\\project\\theme.css',
    '..\\theme.css',
    './theme.css?inline',
    './theme.css#fragment',
    './my%20theme.css',
    '%2e%2e/theme.css',
    './%2foutside.css',
    './%5coutside.css',
    '@/styles/theme.css',
    '~package/theme.css',
    '../../outside.css',
    '../../project-other/theme.css',
    './',
    '../',
  ])('rejects unsupported reference %j', (specifier) => {
    expect(createResolver()(specifier, importerUri)).toEqual({ kind: 'unsupported' })
  })

  it.each([
    'file:///outside/App.vue',
    'file:///project-other/App.vue',
    'file:///project/src/../../App.vue',
    'https://example.com/project/App.vue',
    'playground:///project/App.vue',
    'file:///project/src/',
    'file:///project/src/App.vue?query',
    'file:///project/src/App.vue#fragment',
  ])('rejects an unsupported importer %s', (importer) => {
    expect(createResolver()('./theme.css', importer)).toEqual({ kind: 'unsupported' })
  })

  it('rejects a root that cannot be normalized', () => {
    expect(() =>
      createLocalResourceResolver({
        rootUri: 'invalid',
        normalizeUri: () => undefined,
      }),
    ).toThrow('Invalid project root URI')
  })

  it.each(['file:///project?query', 'file:///project#fragment'])(
    'rejects a root containing a query or fragment: %s',
    (root) => {
      expect(() => createResolver(root)).toThrow('Invalid project root URI')
    },
  )

  it('rejects a normalized root without a trailing slash', () => {
    expect(() =>
      createLocalResourceResolver({
        rootUri,
        normalizeUri: () => 'file:///project',
      }),
    ).toThrow('Invalid project root URI')
  })

  it('rejects an importer that cannot be normalized', () => {
    const resolve = createLocalResourceResolver({
      rootUri,
      normalizeUri: (specifier, baseUri) =>
        specifier === importerUri ? undefined : normalizeUri(specifier, baseUri),
    })

    expect(resolve('./theme.css', importerUri)).toEqual({ kind: 'unsupported' })
  })

  it('rejects a target that cannot be normalized', () => {
    const resolve = createLocalResourceResolver({
      rootUri,
      normalizeUri: (specifier, baseUri) =>
        specifier === './theme.css' ? undefined : normalizeUri(specifier, baseUri),
    })

    expect(resolve('./theme.css', importerUri)).toEqual({ kind: 'unsupported' })
  })

  it('rejects a normalized target containing a query or fragment', () => {
    const resolve = createLocalResourceResolver({
      rootUri,
      normalizeUri: (specifier, baseUri) =>
        specifier === './theme.css'
          ? 'file:///project/theme.css?query'
          : normalizeUri(specifier, baseUri),
    })

    expect(resolve('./theme.css', importerUri)).toEqual({ kind: 'unsupported' })
  })

  it('does not normalize unsupported specifiers', () => {
    const normalize = vi.fn(normalizeUri)
    const resolve = createLocalResourceResolver({
      rootUri,
      normalizeUri: normalize,
    })

    normalize.mockClear()

    expect(resolve('https://example.com/theme.css', importerUri)).toEqual({ kind: 'unsupported' })
    expect(normalize).not.toHaveBeenCalled()
  })
})
