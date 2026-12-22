import type {
  CustomPropertyContext,
  CustomPropertyDefinition,
  CustomPropertyReference,
  StyleDeclaration,
} from '@deansu/contracts'

export function createLocation(uri: string, start: number, end: number) {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

export function createContext(uri: string): CustomPropertyContext {
  return {
    selectors: [],
    conditions: [],
    scopes: [{ kind: 'global' }],
    layers: [],
    nesting: [],
    selectorOrigin: 'authored',
    location: createLocation(uri, 0, 1000),
  }
}

export function createDeclaration(uri: string, property: string, value: string, offset = 0) {
  const valueStart = offset + property.length + 2

  return {
    property,
    value,
    important: false,
    location: createLocation(uri, offset, valueStart + value.length),
    propertyLocation: createLocation(uri, offset, offset + property.length),
    valueLocation: createLocation(uri, valueStart, valueStart + value.length),
    provenance: { kind: 'authored' as const },
  } satisfies StyleDeclaration
}

export function createDefinition(
  uri: string,
  name: string,
  value = 'red',
  offset = 0,
  context = createContext(uri),
): CustomPropertyDefinition {
  const declaration = createDeclaration(uri, name, value, offset)

  return {
    name,
    location: declaration.propertyLocation,
    declaration,
    context,
  }
}

export function createReference(
  name: string,
  declaration: StyleDeclaration,
  options: {
    readonly context?: CustomPropertyContext
    readonly valueOffset?: number
    readonly fallback?: string
  } = {},
): CustomPropertyReference {
  const uri = declaration.location.uri
  const offset =
    (declaration.valueLocation?.range.start.offset ?? declaration.location.range.start.offset) +
    (options.valueOffset ?? 0)

  const nameStart = offset + 4
  const nameEnd = nameStart + name.length
  const fallbackStart = nameEnd + 1
  const fallbackEnd = fallbackStart + (options.fallback?.length ?? 0)

  return {
    name,
    location: createLocation(uri, nameStart, nameEnd),
    functionLocation: createLocation(
      uri,
      offset,
      options.fallback === undefined ? nameEnd + 1 : fallbackEnd + 1,
    ),
    ...(options.fallback !== undefined
      ? {
          fallback: {
            text: options.fallback,
            location: createLocation(uri, fallbackStart, fallbackEnd),
          },
        }
      : {}),
    declaration,
    context: options.context ?? createContext(uri),
  }
}
