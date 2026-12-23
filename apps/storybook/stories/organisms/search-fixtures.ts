import type { UiSearchResult } from '@deansu/ui'

export const documentationResults: readonly UiSearchResult[] = [
  {
    id: 'introduction',
    title: 'Introduction',
    description: 'Learn what Deansu does and how to get started.',
    group: 'Getting started',
  },
  {
    id: 'installation',
    title: 'Installation',
    description: 'Install the Deansu command-line tools.',
    group: 'Getting started',
  },
  {
    id: 'analyzing-a-project',
    title: 'Analyzing a project',
    description: 'Discover CSS declarations and references across source documents.',
    group: 'CLI',
  },
  {
    id: 'class-usages',
    title: 'Finding class usages',
    description: 'Discover where CSS classes are defined and referenced.',
    group: 'Guides',
  },
  {
    id: 'custom-properties',
    title: 'Custom properties',
    description: 'Trace CSS variable references and dependencies.',
    group: 'Guides',
  },
  {
    id: 'style-conflicts',
    title: 'Style conflicts',
    description: 'Investigate potentially conflicting CSS declarations.',
    group: 'Guides',
  },
]

export function filterSearchResults(
  results: readonly UiSearchResult[],
  query: string,
): readonly UiSearchResult[] {
  const normalizedQuery = query.trim().toLowerCase()

  if (!normalizedQuery) {
    return []
  }

  return results.filter((result) =>
    [result.title, result.description, result.group].some((value) =>
      value?.toLowerCase().includes(normalizedQuery),
    ),
  )
}
