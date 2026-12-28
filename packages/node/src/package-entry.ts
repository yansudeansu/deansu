import { exports as resolveExports } from 'resolve.exports'

import type { PackageSpecifier } from './package-specifier.js'

function isSafePackageTarget(target: unknown): target is string {
  return (
    typeof target === 'string' &&
    target.startsWith('./') &&
    !/[\s\\:?#%]/.test(target) &&
    target
      .slice(2)
      .split('/')
      .every(
        (segment) =>
          segment.length > 0 &&
          segment !== '.' &&
          segment !== '..' &&
          segment.toLowerCase() !== 'node_modules',
      )
  )
}

export function resolvePackageEntry(
  manifest: Readonly<Record<string, unknown>>,
  specifier: PackageSpecifier,
): string | undefined {
  if (Object.hasOwn(manifest, 'exports')) {
    try {
      const targets = resolveExports(
        {
          ...manifest,
          name: specifier.packageName,
        },
        specifier.subpath,
        { conditions: ['style'] },
      )

      return targets?.find(isSafePackageTarget)
    } catch {
      return undefined
    }
  }

  if (specifier.subpath !== '.') {
    return isSafePackageTarget(specifier.subpath) ? specifier.subpath : undefined
  }

  if (typeof manifest.style !== 'string') {
    return undefined
  }

  const target = manifest.style.startsWith('./') ? manifest.style : `./${manifest.style}`

  return isSafePackageTarget(target) ? target : undefined
}
