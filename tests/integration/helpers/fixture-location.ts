import type { SourceLocation } from '../../../packages/contracts/src/index.js'
import type { FixtureProject } from './fixture-project.js'

export function readFixtureLocation(project: FixtureProject, location: SourceLocation): string {
  const document = project.documents.find(({ uri }) => uri === location.uri)

  if (!document) {
    throw new Error(`Unknown fixture document: ${location.uri}`)
  }

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}
