import type { SourceDocument } from '@deansu/contracts'

export const cssEntryUri = 'playground:///index.css'

export type PlaygroundLanguage = 'html' | 'css'

/**
 * A virtual source file with an identity that survives renaming.
 */
export interface PlaygroundFile extends SourceDocument {
  readonly id: number
  readonly languageId: PlaygroundLanguage
}

/**
 * An in-memory project with stable file identities.
 */
export interface PlaygroundWorkspace {
  readonly files: readonly PlaygroundFile[]
  readonly nextFileId: number
}

/**
 * Creates an empty HTML and CSS workspace.
 */
export function createPlaygroundWorkspace(): PlaygroundWorkspace {
  return {
    files: [
      {
        id: 1,
        uri: 'playground:///index.html',
        languageId: 'html',
        content: '',
      },
      {
        id: 2,
        uri: cssEntryUri,
        languageId: 'css',
        content: '',
      },
    ],
    nextFileId: 3,
  }
}

/**
 * Updates a file without modifying the previous workspace.
 */
export function updatePlaygroundFile(
  workspace: PlaygroundWorkspace,
  id: number,
  content: string,
): PlaygroundWorkspace {
  const file = workspace.files.find((item) => item.id === id)

  if (!file) {
    throw new Error(`Unknown playground file: ${id}`)
  }

  if (file.content === content) {
    return workspace
  }

  return {
    ...workspace,
    files: workspace.files.map((item) => (item.id === id ? { ...item, content } : item)),
  }
}

export type PlaygroundFileDirection = 'left' | 'right'

function requireStylesheet(workspace: PlaygroundWorkspace, id: number): PlaygroundFile {
  const file = workspace.files.find((item) => item.id === id)

  if (!file) {
    throw new Error(`Unknown playground file: ${id}`)
  }

  if (file.languageId !== 'css') {
    throw new Error('The HTML entry point cannot be changed')
  }

  return file
}

function requireNonEntryStylesheet(workspace: PlaygroundWorkspace, id: number): PlaygroundFile {
  const file = requireStylesheet(workspace, id)

  if (file.uri === cssEntryUri) {
    throw new Error('The CSS entry point cannot be renamed or removed')
  }

  return file
}

/**
 * Returns the URI of a supported virtual stylesheet filename.
 */
export function playgroundStylesheetUri(name: string): string | undefined {
  return /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.css$/.test(name)
    ? `playground:///${name}`
    : undefined
}

function stylesheetUri(workspace: PlaygroundWorkspace, name: string, excludedId?: number): string {
  const uri = playgroundStylesheetUri(name)

  if (!uri) {
    throw new Error('Enter a valid CSS filename')
  }

  const duplicate = workspace.files.some(
    (file) => file.id !== excludedId && file.uri.toLowerCase() === uri.toLowerCase(),
  )

  if (duplicate) {
    throw new Error('A file with this name already exists')
  }

  return uri
}

/**
 * Appends an empty stylesheet to the workspace.
 */
export function addPlaygroundStylesheet(
  workspace: PlaygroundWorkspace,
  name: string,
): PlaygroundWorkspace {
  const file: PlaygroundFile = {
    id: workspace.nextFileId,
    uri: stylesheetUri(workspace, name),
    languageId: 'css',
    content: '',
  }

  return {
    files: [...workspace.files, file],
    nextFileId: workspace.nextFileId + 1,
  }
}

/**
 * Renames a stylesheet while preserving its editor identity.
 */
export function renamePlaygroundStylesheet(
  workspace: PlaygroundWorkspace,
  id: number,
  name: string,
): PlaygroundWorkspace {
  const file = requireNonEntryStylesheet(workspace, id)
  const uri = stylesheetUri(workspace, name, id)

  if (file.uri === uri) {
    return workspace
  }

  return {
    ...workspace,
    files: workspace.files.map((item) => (item.id === id ? { ...item, uri } : item)),
  }
}

/**
 * Removes a stylesheet while preserving the CSS entry point.
 */
export function removePlaygroundStylesheet(
  workspace: PlaygroundWorkspace,
  id: number,
): PlaygroundWorkspace {
  requireNonEntryStylesheet(workspace, id)

  return {
    ...workspace,
    files: workspace.files.filter((file) => file.id !== id),
  }
}

/**
 * Moves a stylesheet one position within the stylesheet order.
 */
export function movePlaygroundStylesheet(
  workspace: PlaygroundWorkspace,
  id: number,
  direction: PlaygroundFileDirection,
): PlaygroundWorkspace {
  const file = requireStylesheet(workspace, id)
  const index = workspace.files.indexOf(file)
  const destination = index + (direction === 'left' ? -1 : 1)
  const neighbour = workspace.files[destination]

  if (neighbour?.languageId !== 'css') {
    return workspace
  }

  const files = [...workspace.files]

  files[index] = neighbour
  files[destination] = file

  return {
    ...workspace,
    files,
  }
}
