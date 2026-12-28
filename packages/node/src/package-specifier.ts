export interface PackageSpecifier {
  readonly packageName: string
  readonly subpath: string
}

const packageNamePattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/

export function parsePackageSpecifier(specifier: string): PackageSpecifier | undefined {
  if (
    specifier.length === 0 ||
    /[\s\\:?#%]/.test(specifier) ||
    specifier.startsWith('.') ||
    specifier.startsWith('/') ||
    specifier.startsWith('~')
  ) {
    return undefined
  }

  const segments = specifier.split('/')

  if (
    segments.some(
      (segment) =>
        segment.length === 0 || segment === '.' || segment === '..' || segment === 'node_modules',
    )
  ) {
    return undefined
  }

  const first = segments[0]

  if (first === undefined) {
    return undefined
  }

  let packageName: string
  let subpath: readonly string[]

  if (first.startsWith('@')) {
    const name = segments[1]

    if (
      !packageNamePattern.test(first.slice(1)) ||
      name === undefined ||
      !packageNamePattern.test(name)
    ) {
      return undefined
    }

    packageName = `${first}/${name}`
    subpath = segments.slice(2)
  } else {
    if (!packageNamePattern.test(first)) {
      return undefined
    }

    packageName = first
    subpath = segments.slice(1)
  }

  return {
    packageName,
    subpath: subpath.length === 0 ? '.' : `./${subpath.join('/')}`,
  }
}
