import { parse } from '@babel/parser'
import type { AnalysisDiagnostic } from '@deansu/contracts'
import type { SFCDescriptor } from '@vue/compiler-sfc'
import type { VueSource } from './source.js'

interface VueScript {
  readonly ast: ReturnType<typeof parse>
  readonly source: Pick<VueSource, 'location'>
}

interface VueScriptParseResult {
  readonly scripts: readonly VueScript[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

/**
 * Parses supported authored inline scripts independently.
 * Script-relative locations are mapped back into the original SFC.
 *
 * External scripts are not acquired or interpreted here.
 */
export function parseVueScripts(
  descriptor: SFCDescriptor,
  source: VueSource,
): VueScriptParseResult {
  const scripts: VueScript[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  for (const script of [descriptor.script, descriptor.scriptSetup]) {
    if (!script || Object.hasOwn(script.attrs, 'src')) {
      continue
    }

    const language = script.lang?.toLowerCase() ?? 'js'

    if (!['js', 'jsx', 'ts', 'tsx'].includes(language)) {
      continue
    }

    try {
      const ast = parse(script.content, {
        sourceType: 'module',
        attachComment: false,
        plugins:
          language === 'tsx'
            ? ['typescript', 'jsx']
            : language === 'ts'
              ? ['typescript']
              : language === 'jsx'
                ? ['jsx']
                : [],
      })

      const offset = script.loc.start.offset

      scripts.push({
        ast,
        source: {
          location: (start, end) => source.location(offset + start, offset + end),
        },
      })
    } catch (error) {
      diagnostics.push({
        code: 'vue-script-import-discovery-unavailable',
        severity: 'warning',
        message: error instanceof Error ? error.message : String(error),
        source: 'vue',
        location: source.location(script.loc.start.offset, script.loc.end.offset),
      })
    }
  }

  return { scripts, diagnostics }
}
