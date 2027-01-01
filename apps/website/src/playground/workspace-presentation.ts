import type { DocumentAnalysis } from '@deansu/core'
import type { UiFileTreeNode } from '@deansu/ui'
import type { UiCodeEditorLanguage, UiSourceEditorFile } from '@deansu/ui/editor'
import { getPlaygroundFiles, type PlaygroundWorkspace } from './workspace.js'

export function buildPlaygroundFileTree(workspace: PlaygroundWorkspace): readonly UiFileTreeNode[] {
  function build(parentId: number | null): readonly UiFileTreeNode[] {
    return workspace.items
      .filter((item) => item.parentId === parentId)
      .sort((left, right) => {
        if (left.kind !== right.kind) {
          return left.kind === 'folder' ? -1 : 1
        }

        return left.name.localeCompare(right.name)
      })
      .map((item) =>
        item.kind === 'folder'
          ? {
              id: String(item.id),
              label: item.name,
              kind: 'folder',
              children: build(item.id),
            }
          : {
              id: String(item.id),
              label: item.name,
              kind: 'file',
            },
      )
  }

  return build(null)
}

function editorLanguage(languageId: string): UiCodeEditorLanguage {
  switch (languageId) {
    case 'html':
    case 'css':
    case 'javascript':
    case 'typescript':
    case 'vue':
    case 'svelte':
      return languageId
    case 'javascriptreact':
      return 'jsx'
    case 'typescriptreact':
      return 'tsx'
    default:
      return 'text'
  }
}

export function buildPlaygroundEditorFiles(
  workspace: PlaygroundWorkspace,
  openFileIds: readonly number[],
): readonly UiSourceEditorFile[] {
  const files = new Map(getPlaygroundFiles(workspace).map((file) => [file.id, file]))

  return openFileIds.flatMap((id) => {
    const file = files.get(id)

    return file
      ? [
          {
            id: file.id,
            label: file.name,
            content: file.content,
            language: editorLanguage(file.languageId),
          },
        ]
      : []
  })
}

export function presentPlaygroundLanguage(languageId: string, analysis?: DocumentAnalysis): string {
  switch (languageId) {
    case 'javascriptreact':
    case 'typescriptreact':
      return 'React'
    case 'typescript':
      return analysis?.kind === 'framework' &&
        analysis.result.componentDeclarations?.some(
          (declaration) => (declaration.frameworkId ?? analysis.adapterId) === 'angular',
        )
        ? 'Angular'
        : 'TypeScript'
    case 'javascript':
      return 'JavaScript'
    case 'vue':
      return 'Vue'
    case 'svelte':
      return 'Svelte'
    case 'html':
      return 'HTML'
    case 'css':
      return 'CSS'
    case 'scss':
      return 'SCSS'
    case 'sass':
      return 'Sass'
    case 'less':
      return 'Less'
    default:
      return 'Plain text'
  }
}
