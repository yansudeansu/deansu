export { parseScriptDocument } from './parser.js'
export type { ScriptParseOptions, ScriptParseResult } from './parser.js'
export { discoverScriptImportEvidence } from './import-evidence.js'
export type { ScriptImportEvidence } from './import-evidence.js'
export { composeScriptAnalysis } from './composition.js'
export type {
  ScriptCompositionResult,
  ScriptInterpretation,
  ScriptInterpreter,
} from './composition.js'
export { createScriptAdapter } from './adapter.js'
export { discoverBootstrapEntries } from './bootstrap.js'
export { findConflictingModuleBindings } from './module-bindings.js'
