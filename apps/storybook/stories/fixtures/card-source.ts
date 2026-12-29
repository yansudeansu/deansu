import type { UiFindingSource } from '@deansu/ui'
import { exampleFiles } from './card-workspace.js'

export function source(
  id: number,
  text: string,
  details: Pick<UiFindingSource, 'context' | 'excerpt'> = {},
  after = '',
): UiFindingSource {
  const file = exampleFiles.find((item) => item.id === id)

  if (!file) {
    throw new Error(`Unknown fixture file: ${id}`)
  }

  const anchor = after ? file.content.indexOf(after) : 0

  if (anchor < 0) {
    throw new Error(`Unknown fixture anchor: ${after}`)
  }

  const start = file.content.indexOf(text, anchor)

  if (start < 0) {
    throw new Error(`Unknown fixture source: ${text}`)
  }

  const lines = file.content.slice(0, start).split('\n')
  const folder = id <= 2 ? 'src' : 'styles'

  return {
    documentUri: `playground:///${folder}/${file.label}`,
    label: `${file.label}:${lines.length}:${(lines.at(-1)?.length ?? 0) + 1}`,
    start,
    end: start + text.length,
    ...details,
  }
}
