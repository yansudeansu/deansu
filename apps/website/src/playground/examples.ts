import type { PlaygroundWorkspace } from './workspace.js'

export type PlaygroundExampleFramework = 'html' | 'vue' | 'react' | 'angular' | 'svelte'

export const playgroundExampleFrameworks: readonly {
  readonly value: PlaygroundExampleFramework
  readonly label: string
}[] = [
  { value: 'html', label: 'HTML' },
  { value: 'vue', label: 'Vue' },
  { value: 'react', label: 'React' },
  { value: 'angular', label: 'Angular' },
  { value: 'svelte', label: 'Svelte' },
]

export async function loadPlaygroundExample(
  framework: PlaygroundExampleFramework,
): Promise<PlaygroundWorkspace> {
  const { createCardExample } = await import('./card-example.js')

  return createCardExample(framework)
}
