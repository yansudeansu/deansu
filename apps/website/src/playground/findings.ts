import type { SourceLocation } from '@deansu/contracts'

interface NamedOccurrence {
  readonly name: string
  readonly location: SourceLocation
}

export interface PlaygroundFindingGroup {
  readonly name: string
  readonly definitions: readonly SourceLocation[]
  readonly references: readonly SourceLocation[]
}

interface MutableFindingGroup {
  readonly name: string
  readonly definitions: SourceLocation[]
  readonly references: SourceLocation[]
}

export function groupPlaygroundOccurrences(
  definitions: readonly NamedOccurrence[],
  references: readonly NamedOccurrence[],
): readonly PlaygroundFindingGroup[] {
  const groups = new Map<string, MutableFindingGroup>()

  function getGroup(name: string): MutableFindingGroup {
    const existing = groups.get(name)

    if (existing) {
      return existing
    }

    const group: MutableFindingGroup = {
      name,
      definitions: [],
      references: [],
    }

    groups.set(name, group)

    return group
  }

  for (const definition of definitions) {
    getGroup(definition.name).definitions.push(definition.location)
  }

  for (const reference of references) {
    getGroup(reference.name).references.push(reference.location)
  }

  return [...groups.values()].sort((left, right) => left.name.localeCompare(right.name))
}

export function getPlaygroundFilename(uri: string): string {
  return uri.split('/').at(-1) ?? uri
}

export function formatPlaygroundLocation(location: SourceLocation): string {
  const { line, column } = location.range.start

  return `${getPlaygroundFilename(location.uri)}:${line + 1}:${column + 1}`
}
