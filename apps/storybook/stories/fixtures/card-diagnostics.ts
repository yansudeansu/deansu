import type { UiDiagnostic, UiDiagnosticSeveritySummary } from '@deansu/ui'
import type { UiSourceEditorFile } from '@deansu/ui/editor'
import { exampleFiles } from './card-workspace.js'

export const problematicCardFiles = exampleFiles.map((file) => {
  switch (file.id) {
    case 3:
      return {
        ...file,
        content: "@import './global.css';\n\n" + file.content,
      }
    case 4:
      return {
        ...file,
        content: "@import './theme.css';\n" + file.content,
      }
    default:
      return file
  }
})

export const cleanCardFiles = exampleFiles.map((file) =>
  file.id === 3
    ? {
        ...file,
        content: file.content.replace(
          '--card-spacing: 1rem;',
          '--card-spacing: 1rem;\n  --card-color: #222;',
        ),
      }
    : file,
)

function source(files: readonly UiSourceEditorFile[], id: number, text: string) {
  const file = files.find((item) => item.id === id)

  if (!file) {
    throw new Error(`Unknown fixture file: ${id}`)
  }

  const start = file.content.indexOf(text)

  if (start < 0) {
    throw new Error(`Unknown fixture source: ${text}`)
  }

  const lines = file.content.slice(0, start).split('\n')
  const line = lines.length
  const column = (lines.at(-1)?.length ?? 0) + 1
  const folder = id <= 2 ? 'src' : 'styles'

  return {
    documentUri: `playground:///${folder}/${file.label}`,
    label: `${file.label}:${line}:${column}`,
    start,
    end: start + text.length,
  }
}

export const diagnosticSummaries: readonly UiDiagnosticSeveritySummary[] = [
  { severity: 'error', label: 'Errors' },
  { severity: 'warning', label: 'Warnings' },
  { severity: 'info', label: 'Information' },
  { severity: 'hint', label: 'Hints' },
]

export const cardDiagnostics: readonly UiDiagnostic[] = [
  {
    id: 'card-color',
    severity: 'warning',
    severityLabel: 'Warning',
    title: 'Potentially unresolved custom property',
    description: 'No matching definition of --card-color was found.',
    source: source(exampleFiles, 2, 'var(--card-color)'),
  },
]

export const problematicCardDiagnostics: readonly UiDiagnostic[] = [
  {
    id: 'missing-theme',
    severity: 'warning',
    severityLabel: 'Warning',
    title: 'Missing stylesheet',
    description: 'Resource missing: ./theme.css',
    source: source(problematicCardFiles, 4, "@import './theme.css';"),
  },
  {
    id: 'resource-cycle',
    severity: 'warning',
    severityLabel: 'Warning',
    title: 'Potential resource cycle',
    description: 'global.css → tokens.css → global.css',
    source: source(problematicCardFiles, 3, "@import './global.css';"),
    relatedLocations: [source(problematicCardFiles, 4, "@import './tokens.css';")],
  },
  ...cardDiagnostics,
]
