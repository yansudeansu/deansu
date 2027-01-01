import type { AnalysisDiagnostic, SourceDocument, StylingAnalysisResult } from '@deansu/contracts'
import { ident, walk, type Atrule, type StyleSheet } from 'css-tree'
import type { CssSourceReader } from './source.js'

type RegistrationFindings = NonNullable<StylingAnalysisResult['customPropertyRegistrations']>
type Registration = RegistrationFindings['registrations'][number]
type Descriptor = Registration['descriptors'][number]

function isRegistrationAtRule(node: Atrule): boolean {
  return ident.decode(node.name).toLowerCase() === 'property'
}

function getRegistrationName(node: Atrule): string | undefined {
  const prelude = node.prelude?.type === 'AtrulePrelude' ? node.prelude.children.toArray() : []

  const identifier = prelude[0]

  const decoded =
    prelude.length === 1 && identifier?.type === 'Identifier'
      ? ident.decode(identifier.name)
      : undefined

  return decoded?.startsWith('--') && decoded.length > 2 ? decoded : undefined
}

function hasCompleteDescriptorBlock(node: Atrule): boolean {
  return (
    Boolean(node.block) &&
    (node.block?.children.toArray() ?? []).every((child) => child.type === 'Declaration')
  )
}

/**
 * Establishes structural discovery, not registration validity.
 *
 * Registration descriptors are analyzed separately from ordinary
 * selector-matched declarations.
 */
export function isStructurallyDiscoveredCustomPropertyRegistration(node: Atrule): boolean {
  return (
    isRegistrationAtRule(node) &&
    getRegistrationName(node) !== undefined &&
    hasCompleteDescriptorBlock(node)
  )
}

/**
 * Discovers potential @property registrations from the existing parsed AST.
 *
 * Conditional, malformed and unsupported registrations are retained as
 * authored evidence rather than interpreted as effective registrations.
 */
export function discoverCustomPropertyRegistrations(
  stylesheet: StyleSheet,
  document: SourceDocument,
  source: CssSourceReader,
  diagnostics: readonly AnalysisDiagnostic[],
): RegistrationFindings {
  const registrations: Registration[] = []
  const rootNodes = new Set(stylesheet.children.toArray())

  walk(stylesheet, {
    visit: 'Atrule',
    enter(node) {
      if (node.type !== 'Atrule' || !isRegistrationAtRule(node)) {
        return
      }

      const name = getRegistrationName(node)

      const descriptors: Descriptor[] = []
      const children = node.block?.children.toArray() ?? []

      for (const child of children) {
        if (child.type !== 'Declaration') {
          continue
        }

        const location = source.read(child.value).location

        descriptors.push(
          Object.freeze({
            name: ident.decode(child.property).toLowerCase(),
            important: Boolean(child.important),
            value: document.content.slice(location.range.start.offset, location.range.end.offset),
            location: source.read(child).location,
          }),
        )
      }

      registrations.push(
        Object.freeze({
          ...(name === undefined ? {} : { name }),
          location: source.read(node).location,
          descriptors: Object.freeze(descriptors),
          placement: rootNodes.has(node) ? 'stylesheet-root' : 'nested',
          descriptorBlockComplete: hasCompleteDescriptorBlock(node),
        }),
      )
    },
  })

  // Unsupported registration semantics do not themselves establish
  // incomplete discovery. Other diagnostics remain conservative.
  const complete =
    registrations.every(({ name }) => name !== undefined) &&
    diagnostics.every(
      ({ code, location }) =>
        code === 'css-unsupported-at-rule' &&
        location !== undefined &&
        registrations.some(
          (registration) =>
            registration.location.uri === location.uri &&
            registration.location.range.start.offset === location.range.start.offset &&
            registration.location.range.end.offset === location.range.end.offset,
        ),
    )

  return Object.freeze({
    complete,
    registrations: Object.freeze(registrations),
  })
}
