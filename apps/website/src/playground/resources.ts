import { createLocalResourceResolver } from '@deansu/core'
import { playgroundRootUri } from './workspace.js'

export const resolvePlaygroundResource = createLocalResourceResolver({
  rootUri: playgroundRootUri,
  normalizeUri(specifier, baseUri) {
    try {
      return new URL(specifier, baseUri).href
    } catch {
      return undefined
    }
  },
})
