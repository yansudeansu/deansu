import { expectTypeOf } from 'vitest'
import type {
  CssWideKeyword,
  CustomPropertyRegistration,
  CustomPropertyRegistrationDescriptor,
  CustomPropertyRegistrationFindings,
  DeclarationListAnalysisResult,
  DeclarationValueEvidence,
  ExternalTemplateAnalysisResult,
  FrameworkAnalysisResult,
  InlineStyleContent,
  InlineStyleDeclarationInput,
  InlineStyleDeclarationInputs,
  InlineStyleFinding,
  LanguageId,
  MappedSourceContent,
  MarkupAttributeEvidence,
  MarkupAttributesEvidence,
  MarkupElement,
  MarkupElementIdentity,
  MarkupStructuralEvidence,
  ModuleImportReference,
  SourceDocument,
  SourceLocation,
  StyleDeclaration,
  StylingAdapter,
  StylingAnalysisResult,
  UnresolvedDynamicImport,
} from '../src/index.js'

// Adapters can omit evidence they cannot supply.

expectTypeOf<Pick<FrameworkAnalysisResult, 'moduleImports' | 'inlineStyles'>>().toEqualTypeOf<{
  readonly moduleImports?: readonly ModuleImportReference[]
  readonly inlineStyles?: readonly InlineStyleFinding[]
}>()

expectTypeOf<Pick<ExternalTemplateAnalysisResult, 'inlineStyles'>>().toEqualTypeOf<{
  readonly inlineStyles?: readonly InlineStyleFinding[]
}>()

expectTypeOf<ModuleImportReference['dependencyKind']>().toEqualTypeOf<
  'side-effect' | 'binding' | 're-export' | 'type-specifier-dependent' | 'dynamic' | undefined
>()

expectTypeOf<Pick<FrameworkAnalysisResult, 'unresolvedDynamicImports'>>().toEqualTypeOf<{
  readonly unresolvedDynamicImports?: readonly UnresolvedDynamicImport[]
}>()

expectTypeOf<UnresolvedDynamicImport>().toEqualTypeOf<{
  readonly location: SourceLocation
  readonly argumentLocation: SourceLocation
}>()

// Markup identity and structural evidence.

expectTypeOf<
  Pick<MarkupElement, 'identity' | 'structuralEvidence' | 'attributeEvidence'>
>().toEqualTypeOf<{
  readonly identity?: MarkupElementIdentity
  readonly structuralEvidence?: MarkupStructuralEvidence
  readonly attributeEvidence?: MarkupAttributesEvidence
}>()

expectTypeOf<MarkupAttributesEvidence['attributes']>().toEqualTypeOf<
  readonly MarkupAttributeEvidence[]
>()

expectTypeOf<MarkupAttributeEvidence['values']>().toEqualTypeOf<readonly string[]>()

// Preserve authored content and normalized inputs independently.

expectTypeOf<Pick<InlineStyleFinding, 'content' | 'declarationInputs'>>().toEqualTypeOf<{
  readonly content?: InlineStyleContent
  readonly declarationInputs?: InlineStyleDeclarationInputs
}>()

expectTypeOf<InlineStyleContent>().toEqualTypeOf<{
  readonly languageId: LanguageId
  readonly location: SourceLocation
  readonly mappedContent?: MappedSourceContent
}>()

expectTypeOf<InlineStyleDeclarationInputs['declarations']>().toEqualTypeOf<
  readonly InlineStyleDeclarationInput[]
>()

expectTypeOf<InlineStyleDeclarationInput['important']>().toEqualTypeOf<boolean | undefined>()

// Optional declaration-list interpretation.

expectTypeOf<Pick<StylingAdapter, 'analyzeDeclarationList'>>().toEqualTypeOf<{
  readonly analyzeDeclarationList?: (
    document: SourceDocument,
  ) => DeclarationListAnalysisResult | Promise<DeclarationListAnalysisResult>
}>()

expectTypeOf<DeclarationListAnalysisResult['declarations']>().toEqualTypeOf<
  readonly StyleDeclaration[]
>()

// Declaration grammar and CSS-wide keyword evidence.

expectTypeOf<Pick<StyleDeclaration, 'valueEvidence' | 'cssWideKeyword'>>().toEqualTypeOf<{
  readonly valueEvidence?: DeclarationValueEvidence
  readonly cssWideKeyword?: CssWideKeyword
}>()

expectTypeOf<DeclarationValueEvidence>().toEqualTypeOf<
  'grammar-matched' | 'grammar-mismatch' | 'unresolved'
>()

expectTypeOf<CssWideKeyword>().toEqualTypeOf<
  'initial' | 'inherit' | 'unset' | 'revert' | 'revert-layer'
>()

// Registration discovery and descriptor evidence.

expectTypeOf<Pick<StylingAnalysisResult, 'customPropertyRegistrations'>>().toEqualTypeOf<{
  readonly customPropertyRegistrations?: CustomPropertyRegistrationFindings
}>()

expectTypeOf<CustomPropertyRegistrationFindings>().toEqualTypeOf<{
  readonly complete: boolean
  readonly registrations: readonly CustomPropertyRegistration[]
}>()

expectTypeOf<CustomPropertyRegistration['descriptors']>().toEqualTypeOf<
  readonly CustomPropertyRegistrationDescriptor[]
>()

expectTypeOf<CustomPropertyRegistration['placement']>().toEqualTypeOf<
  'stylesheet-root' | 'nested' | undefined
>()

expectTypeOf<CustomPropertyRegistrationDescriptor['important']>().toEqualTypeOf<
  boolean | undefined
>()
