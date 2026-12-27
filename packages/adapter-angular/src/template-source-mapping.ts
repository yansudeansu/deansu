import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import {
  createEmbeddedSourceLocationMapper,
  createMappedSourceLocationMapper,
  createSourceLocationResolver,
} from '@deansu/core'
import type { InlineTemplate } from './inline-template.js'

export interface AngularTemplateSource {
  readonly document: SourceDocument
  location(start: number, end: number): SourceLocation
  read(start: number, end: number): string
}

export function createExternalTemplateSource(document: SourceDocument): AngularTemplateSource {
  return {
    document,
    location: createSourceLocationResolver(document),
    read(start, end) {
      return document.content.slice(start, end)
    },
  }
}

export function createInlineTemplateSource(
  document: SourceDocument,
  template: InlineTemplate,
): AngularTemplateSource {
  const { start, end } = template.contentLocation.range

  const fragment: SourceDocument = {
    uri: `deansu-angular-template:${encodeURIComponent(document.uri)}:${start.offset}:${end.offset}`,
    languageId: 'html',
    content: template.value,
  }

  const resolveLocation = createSourceLocationResolver(fragment)

  const mapLocation =
    template.mappedContent === undefined
      ? createEmbeddedSourceLocationMapper(document, fragment, template.contentLocation)
      : createMappedSourceLocationMapper(
          document,
          fragment,
          template.contentLocation,
          template.mappedContent,
        )

  return {
    document: fragment,
    location(start, end) {
      return mapLocation(resolveLocation(start, end))
    },
    read(start, end) {
      return fragment.content.slice(start, end)
    },
  }
}
