import { extname } from 'node:path'
import { getSourceLanguageIdFromExtension, type SourceLanguageId } from '@deansu/core'

export function getSourceLanguageId(filePath: string): SourceLanguageId | undefined {
  return getSourceLanguageIdFromExtension(extname(filePath))
}
