import { isAbsolute, relative, sep } from 'node:path'

export function isPathWithin(rootPath: string, filePath: string): boolean {
  const relativePath = relative(rootPath, filePath)

  return !isAbsolute(relativePath) && relativePath !== '..' && !relativePath.startsWith(`..${sep}`)
}
