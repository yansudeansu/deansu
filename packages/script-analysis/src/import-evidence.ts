import { discoverLocalModuleImports, discoverStyleImports } from '@deansu/adapter-utils'
import type { File } from '@babel/parser'

type ImportSource = Parameters<typeof discoverStyleImports>[1]

export interface ScriptImportEvidence {
  readonly moduleImports: ReturnType<typeof discoverLocalModuleImports>
  readonly externalStyleReferences: ReturnType<typeof discoverStyleImports>
}

export function discoverScriptImportEvidence(
  ast: File,
  source: ImportSource,
): ScriptImportEvidence {
  return {
    moduleImports: discoverLocalModuleImports(ast, source),
    externalStyleReferences: discoverStyleImports(ast, source),
  }
}
