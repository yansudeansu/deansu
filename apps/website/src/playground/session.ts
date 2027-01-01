import { computed, ref, shallowRef } from 'vue'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  getPlaygroundFiles,
  removePlaygroundItem,
  renamePlaygroundItem,
  setPlaygroundApplicationEntry,
  updatePlaygroundFile,
  type PlaygroundWorkspace,
} from './workspace.js'
import { buildPlaygroundEditorFiles, buildPlaygroundFileTree } from './workspace-presentation.js'

const workspace = shallowRef(createPlaygroundWorkspace())
const selected = ref<string | null>(null)
const active = ref<number | null>(null)
const expanded = ref<readonly string[]>([])
const openIds = ref<readonly number[]>([])
const editorRevision = ref(0)

const files = computed(() => getPlaygroundFiles(workspace.value))
const nodes = computed(() => buildPlaygroundFileTree(workspace.value))
const editorFiles = computed(() => buildPlaygroundEditorFiles(workspace.value, openIds.value))
const activeFile = computed(() => files.value.find((file) => file.id === active.value))

function revealItem(id: number): void {
  let item = workspace.value.items.find((candidate) => candidate.id === id)
  const parents = new Set(expanded.value)

  while (item && item.parentId !== null) {
    const parentId = item.parentId
    parents.add(String(parentId))
    item = workspace.value.items.find((candidate) => candidate.id === parentId)
  }

  expanded.value = [...parents]
}

function selectItem(id: string): void {
  const item = workspace.value.items.find((candidate) => String(candidate.id) === id)

  if (!item) {
    return
  }

  selected.value = id
  revealItem(item.id)

  if (item.kind === 'file') {
    if (!openIds.value.includes(item.id)) {
      openIds.value = [...openIds.value, item.id]
    }

    active.value = item.id
  }
}

function selectTab(id: number): void {
  selectItem(String(id))
}

function closeFile(id: number): void {
  const index = openIds.value.indexOf(id)

  if (index < 0) {
    return
  }

  openIds.value = openIds.value.filter((candidate) => candidate !== id)

  if (active.value === id) {
    active.value = openIds.value[index] ?? openIds.value[index - 1] ?? null

    if (active.value !== null) {
      selectTab(active.value)
    }
  }
}

function setApplicationEntry(
  id: Parameters<typeof setPlaygroundApplicationEntry>[1],
  profile?: Parameters<typeof setPlaygroundApplicationEntry>[2],
  origin?: Parameters<typeof setPlaygroundApplicationEntry>[3],
  contextId?: Parameters<typeof setPlaygroundApplicationEntry>[4],
): void {
  workspace.value = setPlaygroundApplicationEntry(workspace.value, id, profile, origin, contextId)
}

function updateContent(id: number, content: string): void {
  workspace.value = updatePlaygroundFile(workspace.value, id, content)
}

function createItem(kind: 'file' | 'folder', parentId: string | null, name: string): void {
  const id = workspace.value.nextId
  const parent = parentId === null ? null : Number(parentId)

  workspace.value =
    kind === 'file'
      ? addPlaygroundFile(workspace.value, parent, name)
      : addPlaygroundFolder(workspace.value, parent, name)

  selectItem(String(id))

  if (kind === 'folder') {
    expanded.value = [...new Set([...expanded.value, String(id)])]
  }
}

function renameItem(id: string, name: string): void {
  workspace.value = renamePlaygroundItem(workspace.value, Number(id), name)
}

function removeItem(id: string): void {
  workspace.value = removePlaygroundItem(workspace.value, Number(id))

  const remaining = new Set(workspace.value.items.map((item) => item.id))

  openIds.value = openIds.value.filter((itemId) => remaining.has(itemId))
  expanded.value = expanded.value.filter((itemId) => remaining.has(Number(itemId)))

  if (selected.value !== null && !remaining.has(Number(selected.value))) {
    selected.value = null
  }

  if (active.value !== null && !remaining.has(active.value)) {
    active.value = openIds.value[0] ?? null

    if (active.value !== null) {
      selectTab(active.value)
    }
  }
}

function replaceWorkspace(next: PlaygroundWorkspace): void {
  workspace.value = next
  selected.value = null
  active.value = null
  openIds.value = []
  expanded.value = next.items
    .filter((item) => item.kind === 'folder')
    .map((item) => String(item.id))

  editorRevision.value += 1

  const firstFile = getPlaygroundFiles(next)[0]

  if (firstFile) {
    selectTab(firstFile.id)
  }
}

export function usePlaygroundSession() {
  return {
    workspace,
    selected,
    active,
    expanded,
    editorRevision,
    files,
    nodes,
    editorFiles,
    activeFile,
    selectItem,
    selectTab,
    closeFile,
    setApplicationEntry,
    updateContent,
    createItem,
    renameItem,
    removeItem,
    replaceWorkspace,
  }
}
