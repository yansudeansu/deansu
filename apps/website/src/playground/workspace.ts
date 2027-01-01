import type { SourceDocument } from '@deansu/contracts'
import {
  getSourceLanguageId,
  remapApplicationEntryId,
  type ContextualStylesheetOptions,
} from '@deansu/core'

export const playgroundRootUri = 'playground:///'

interface PlaygroundItemBase {
  readonly id: number
  readonly parentId: number | null
  readonly name: string
}

export interface PlaygroundFile extends PlaygroundItemBase, SourceDocument {
  readonly kind: 'file'
}

export interface PlaygroundFolder extends PlaygroundItemBase {
  readonly kind: 'folder'
}

export type PlaygroundItem = PlaygroundFile | PlaygroundFolder

export interface PlaygroundWorkspace {
  readonly items: readonly PlaygroundItem[]
  readonly nextId: number
  readonly applicationEntryId?: number
  readonly applicationContextId?: NonNullable<ContextualStylesheetOptions['applicationContextId']>
  /** Discovered selections require current authored entry evidence. */
  readonly applicationEntryOrigin?: 'discovered'
  readonly moduleStylesheetProfile?: NonNullable<
    ContextualStylesheetOptions['moduleStylesheetProfile']
  >
}

export function createPlaygroundWorkspace(): PlaygroundWorkspace {
  return {
    items: [],
    nextId: 1,
  }
}

export function getPlaygroundFiles(workspace: PlaygroundWorkspace): readonly PlaygroundFile[] {
  return workspace.items.filter((item): item is PlaygroundFile => item.kind === 'file')
}

function requireItem(workspace: PlaygroundWorkspace, id: number): PlaygroundItem {
  const item = workspace.items.find((candidate) => candidate.id === id)

  if (!item) {
    throw new Error('Workspace item not found.')
  }

  return item
}

/**
 * Selects an application entry independently of editor selection.
 * Discovered selections are subject to entry evidence revalidation.
 * Pass null to explicitly clear the stylesheet profile.
 */
export function setPlaygroundApplicationEntry(
  workspace: PlaygroundWorkspace,
  id: number | undefined,
  moduleStylesheetProfile: ContextualStylesheetOptions['moduleStylesheetProfile'] | null = id ===
  workspace.applicationEntryId
    ? workspace.moduleStylesheetProfile
    : undefined,
  origin: PlaygroundWorkspace['applicationEntryOrigin'] = id === workspace.applicationEntryId
    ? workspace.applicationEntryOrigin
    : undefined,
  contextId: ContextualStylesheetOptions['applicationContextId'] = id ===
  workspace.applicationEntryId
    ? workspace.applicationContextId
    : undefined,
): PlaygroundWorkspace {
  const {
    applicationEntryId,
    applicationContextId,
    applicationEntryOrigin,
    moduleStylesheetProfile: previousProfile,
    ...rest
  } = workspace

  const profile = moduleStylesheetProfile ?? undefined

  if (
    applicationEntryId === id &&
    applicationContextId === contextId &&
    previousProfile === profile &&
    applicationEntryOrigin === origin
  ) {
    return workspace
  }

  if (id === undefined) {
    return rest
  }

  if (requireItem(workspace, id).kind !== 'file') {
    throw new Error('The application entry must be a file.')
  }

  return {
    ...rest,
    applicationEntryId: id,
    ...(contextId === undefined ? {} : { applicationContextId: contextId }),
    ...(origin === undefined ? {} : { applicationEntryOrigin: origin }),
    ...(profile === undefined ? {} : { moduleStylesheetProfile: profile }),
  }
}

export function getPlaygroundApplicationEntryUri(
  workspace: PlaygroundWorkspace,
): string | undefined {
  return getPlaygroundFiles(workspace).find(({ id }) => id === workspace.applicationEntryId)?.uri
}

function validateName(
  workspace: PlaygroundWorkspace,
  parentId: number | null,
  name: string,
  excludedId?: number,
): void {
  if (!/^[a-zA-Z0-9._-]+$/.test(name) || name === '.' || name === '..') {
    throw new Error('Use letters, numbers, dots, hyphens or underscores.')
  }

  if (parentId !== null && requireItem(workspace, parentId).kind !== 'folder') {
    throw new Error('The parent item must be a folder.')
  }

  if (
    workspace.items.some(
      (item) =>
        item.parentId === parentId &&
        item.id !== excludedId &&
        item.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error('An item with this name already exists.')
  }
}

export function getPlaygroundItemPath(workspace: PlaygroundWorkspace, id: number): string {
  const item = requireItem(workspace, id)

  return item.parentId === null
    ? item.name
    : `${getPlaygroundItemPath(workspace, item.parentId)}/${item.name}`
}

function getLanguageId(name: string): string {
  return (
    getSourceLanguageId(name) ?? (name.toLowerCase().endsWith('.js') ? 'javascript' : 'plaintext')
  )
}

function refreshFileUris(workspace: PlaygroundWorkspace): PlaygroundWorkspace {
  return {
    ...workspace,
    items: workspace.items.map((item) => {
      if (item.kind === 'folder') {
        return item
      }

      const uri = `${playgroundRootUri}${getPlaygroundItemPath(workspace, item.id)}`
      const languageId = getLanguageId(item.name)

      return item.uri === uri && item.languageId === languageId
        ? item
        : { ...item, uri, languageId }
    }),
  }
}

export function addPlaygroundFile(
  workspace: PlaygroundWorkspace,
  parentId: number | null,
  name: string,
  content = '',
): PlaygroundWorkspace {
  validateName(workspace, parentId, name)

  const parentPath = parentId === null ? '' : `${getPlaygroundItemPath(workspace, parentId)}/`

  const file: PlaygroundFile = {
    id: workspace.nextId,
    parentId,
    name,
    kind: 'file',
    uri: `${playgroundRootUri}${parentPath}${name}`,
    languageId: getLanguageId(name),
    content,
  }

  return {
    ...workspace,
    items: [...workspace.items, file],
    nextId: workspace.nextId + 1,
  }
}

export function addPlaygroundFolder(
  workspace: PlaygroundWorkspace,
  parentId: number | null,
  name: string,
): PlaygroundWorkspace {
  validateName(workspace, parentId, name)

  return {
    ...workspace,
    items: [
      ...workspace.items,
      {
        id: workspace.nextId,
        parentId,
        name,
        kind: 'folder',
      },
    ],
    nextId: workspace.nextId + 1,
  }
}

export function updatePlaygroundFile(
  workspace: PlaygroundWorkspace,
  id: number,
  content: string,
): PlaygroundWorkspace {
  const file = requireItem(workspace, id)

  if (file.kind !== 'file') {
    throw new Error('Only files have editable content.')
  }

  if (file.content === content) {
    return workspace
  }

  return {
    ...workspace,
    items: workspace.items.map((item) => (item.id === id ? { ...file, content } : item)),
  }
}

export function renamePlaygroundItem(
  workspace: PlaygroundWorkspace,
  id: number,
  name: string,
): PlaygroundWorkspace {
  const item = requireItem(workspace, id)

  validateName(workspace, item.parentId, name, id)

  if (item.name === name) {
    return workspace
  }

  const renamed = refreshFileUris({
    ...workspace,
    items: workspace.items.map((candidate) =>
      candidate.id === id ? { ...candidate, name } : candidate,
    ),
  })

  if (workspace.applicationContextId === undefined) {
    return renamed
  }

  const previousFiles = new Map(getPlaygroundFiles(workspace).map((file) => [file.id, file]))
  const renamedUris = new Map<string, string>()

  for (const file of getPlaygroundFiles(renamed)) {
    const previous = previousFiles.get(file.id)

    if (previous !== undefined && previous.uri !== file.uri) {
      renamedUris.set(previous.uri, file.uri)
    }
  }

  return {
    ...renamed,
    applicationContextId: remapApplicationEntryId(workspace.applicationContextId, renamedUris),
  }
}

export function removePlaygroundItem(
  workspace: PlaygroundWorkspace,
  id: number,
): PlaygroundWorkspace {
  requireItem(workspace, id)

  const removed = new Set<number>()

  function collect(itemId: number): void {
    removed.add(itemId)

    for (const item of workspace.items) {
      if (item.parentId === itemId) {
        collect(item.id)
      }
    }
  }

  collect(id)

  const next = {
    ...workspace,
    items: workspace.items.filter((item) => !removed.has(item.id)),
  }

  return workspace.applicationEntryId !== undefined && removed.has(workspace.applicationEntryId)
    ? setPlaygroundApplicationEntry(next, undefined)
    : next
}
