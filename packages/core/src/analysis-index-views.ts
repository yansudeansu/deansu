import type { ClassIndex } from './class-index.js'
import type { CustomPropertyIndex } from './custom-property-index.js'

export type ClassIndexView = Omit<ClassIndex, 'register' | 'remove'>

export type CustomPropertyIndexView = Omit<CustomPropertyIndex, 'register' | 'remove'>

export function createClassIndexView(index: ClassIndex): ClassIndexView {
  return Object.freeze({
    get size() {
      return index.size
    },

    get: index.get,
    has: index.has,
    list: index.list,
    findDefinitions: index.findDefinitions,
    findReferences: index.findReferences,
    findRelationshipsForDefinition: index.findRelationshipsForDefinition,
    findRelationshipsForReference: index.findRelationshipsForReference,
  })
}

export function createCustomPropertyIndexView(index: CustomPropertyIndex): CustomPropertyIndexView {
  return Object.freeze({
    get size() {
      return index.size
    },

    get: index.get,
    has: index.has,
    list: index.list,
    findDefinitions: index.findDefinitions,
    findReferences: index.findReferences,
    findReferencesInDeclaration: index.findReferencesInDeclaration,
    findReferencesInDefinition: index.findReferencesInDefinition,
    findDependenciesForReference: index.findDependenciesForReference,
    findDependenciesForDefinition: index.findDependenciesForDefinition,
    findPotentiallyUnresolvedReferences: index.findPotentiallyUnresolvedReferences,
  })
}
