import {
  UiCascadeInspector,
  UiDiagnosticsPanel,
  UiButton,
  UiDependencyGraph,
  UiSourceLocation,
  UiFindingsExplorer,
  UiDialog,
  UiEmptyState,
  UiFileExplorer,
  UiIcon,
  UiInspectorPanel,
  UiText,
  UiWorkspaceLayout,
  UiWorkspaceStatusBar,
  UiWorkspaceToolbar,
  type UiDiagnosticSource,
  type UiFileTreeNode,
  type UiSegmentedControlOption,
} from '@deansu/ui'
import { UiSourceEditor, type UiSourceEditorFile } from '@deansu/ui/editor'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { exampleFiles, exampleNodes } from '../fixtures/card-workspace.js'
import {
  graphNodes,
  graphEdges,
  graphNodeSources,
  graphRelationshipSources,
} from '../fixtures/card-graph.js'
import { cardExplorerCategories } from '../fixtures/card-explorer.js'
import { cardCascadeTargets } from '../fixtures/card-cascade.js'
import { cardDiagnostics, diagnosticSummaries } from '../fixtures/card-diagnostics.js'
import './UiWorkspaceLayout.stories.css'

type View = 'explorer' | 'cascade' | 'diagnostics' | 'graph'

interface StoryProps {
  readonly empty: boolean
}

const options: readonly UiSegmentedControlOption<View>[] = [
  { value: 'explorer', label: 'Explorer' },
  { value: 'cascade', label: 'Cascade' },
  { value: 'diagnostics', label: 'Diagnostics' },
  { value: 'graph', label: 'Graph' },
]

const meta = {
  title: 'Templates/Workspace Layout',
  component: UiWorkspaceLayout,
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    empty: false,
  },
  render: (args) => ({
    components: {
      UiCascadeInspector,
      UiDiagnosticsPanel,
      UiButton,
      UiDependencyGraph,
      UiSourceLocation,
      UiFindingsExplorer,
      UiDialog,
      UiEmptyState,
      UiFileExplorer,
      UiIcon,
      UiInspectorPanel: UiInspectorPanel<View>,
      UiSourceEditor,
      UiText,
      UiWorkspaceLayout,
      UiWorkspaceStatusBar,
      UiWorkspaceToolbar,
    },
    setup() {
      const nodes = ref<readonly UiFileTreeNode[]>(args.empty ? [] : exampleNodes)
      const documents = ref<readonly UiSourceEditorFile[]>(args.empty ? [] : exampleFiles)
      const selected = ref<string | null>(args.empty ? null : '1')
      const active = ref<number | null>(args.empty ? null : 1)
      const expanded = ref<readonly string[]>(args.empty ? [] : ['src', 'styles'])
      const openIds = ref<readonly number[]>(args.empty ? [] : [1, 2])
      const view = ref<View>('explorer')
      const inspectorExpanded = ref(false)
      const graphSelection = ref<string | null>(null)
      const cascadeTarget = ref<string | null>('card')
      const confirmation = ref(false)
      const operation = ref<'reset' | 'example'>('reset')
      const editor = useTemplateRef<InstanceType<typeof UiSourceEditor>>('editor')

      const files = computed(() =>
        openIds.value.flatMap((id) => documents.value.filter((file) => file.id === id)),
      )

      const activeFile = computed(() => documents.value.find((file) => file.id === active.value))

      function selectFile(id: string): void {
        selected.value = id

        const file = documents.value.find((item) => String(item.id) === id)

        if (!file) {
          return
        }

        if (!openIds.value.includes(file.id)) {
          openIds.value = [...openIds.value, file.id]
        }

        active.value = file.id
      }

      function selectTab(id: number): void {
        active.value = id
        selected.value = String(id)
      }

      function closeFile(id: number): void {
        const index = openIds.value.indexOf(id)

        openIds.value = openIds.value.filter((item) => item !== id)

        if (active.value === id) {
          active.value = openIds.value[index] ?? openIds.value[index - 1] ?? null

          selected.value = active.value === null ? null : String(active.value)
        }
      }

      function updateContent(id: number, content: string): void {
        documents.value = documents.value.map((file) =>
          file.id === id ? { ...file, content } : file,
        )
      }

      async function navigateSource(source: UiDiagnosticSource): Promise<void> {
        const original = exampleFiles.find((file) => source.documentUri.endsWith('/' + file.label))

        if (!original) {
          return
        }

        const file = documents.value.find((item) => item.id === original.id)

        if (!file || file.content !== original.content) {
          return
        }

        selectFile(String(file.id))
        await nextTick()
        if (source.start !== undefined && source.end !== undefined) {
          editor.value?.selectRange(file.id, source.start, source.end)
        } else {
          editor.value?.focusFile(file.id)
        }
      }

      function replaceWorkspace(): void {
        const loadExample = operation.value === 'example'

        nodes.value = loadExample ? exampleNodes : []
        documents.value = loadExample ? exampleFiles : []
        openIds.value = loadExample ? [1, 2] : []
        expanded.value = loadExample ? ['src', 'styles'] : []
        active.value = loadExample ? 1 : null
        selected.value = loadExample ? '1' : null
        view.value = 'explorer'
        inspectorExpanded.value = false
        graphSelection.value = null
        cascadeTarget.value = 'card'
        confirmation.value = false
      }

      function requestWorkspace(next: 'reset' | 'example'): void {
        operation.value = next

        if (documents.value.length) {
          confirmation.value = true
        } else {
          replaceWorkspace()
        }
      }

      return {
        nodes,
        documents,
        selected,
        active,
        activeFile,
        inspectorExpanded,
        expanded,
        files,
        view,
        options,
        graphNodes,
        graphEdges,
        graphNodeSources,
        graphRelationshipSources,
        graphSelection,
        cascadeTarget,
        cardCascadeTargets,
        cardDiagnostics,
        diagnosticSummaries,
        navigateSource,
        cardExplorerCategories,
        confirmation,
        operation,
        selectFile,
        selectTab,
        closeFile,
        updateContent,
        replaceWorkspace,
        requestWorkspace,
      }
    },
    template: `
      <div class="workspace-layout-story">
        <ui-workspace-layout
          class="workspace-layout-story__layout"
          :inspector-expanded="inspectorExpanded"
        >
          <template #toolbar>
            <ui-workspace-toolbar heading="Workspace" :level="2">
              <template #actions>
                <ui-button
                  variant="ghost"
                  size="sm"
                  @click="requestWorkspace('reset')"
                >
                  <ui-icon name="plus" size="sm" />
                  New workspace
                </ui-button>

                <ui-button
                  variant="outline"
                  size="sm"
                  @click="requestWorkspace('example')"
                >
                  <ui-icon name="folder-open" size="sm" />
                  Load example
                </ui-button>
              </template>
            </ui-workspace-toolbar>
          </template>

          <template #sidebar>
            <ui-file-explorer
              :model-value="selected"
              v-model:expanded="expanded"
              :nodes="nodes"
              label="Files"
              :level="3"
              @update:model-value="selectFile"
            />
          </template>

          <ui-source-editor
            ref="editor"
            :files="files"
            :model-value="active"
            heading="Source editor"
            :level="3"
            @update:model-value="selectTab"
            @update:content="updateContent"
            @close="closeFile"
          >
            <template #empty-actions>
              <ui-button
                v-if="!documents.length"
                variant="outline"
                size="sm"
                @click="requestWorkspace('example')"
              >
                Load example
              </ui-button>
            </template>
          </ui-source-editor>

          <template #inspector>
            <ui-inspector-panel
              v-model="view"
              @update:model-value="inspectorExpanded = false"
              heading="Analysis"
              :level="3"
              :options="options"
              label="Analysis view"
              :status="documents.length ? 'Example findings' : 'No documents'"
            >


              <template #default="{ view: current }">
                <ui-empty-state
                  v-if="!documents.length"
                  heading="No findings yet"
                  :level="4"
                  description="Add source files to begin analysis."
                />

                <ui-findings-explorer
                  v-else-if="current === 'explorer'"
                  :categories="cardExplorerCategories"
                  :level="4"
                  @navigate="navigateSource"
                />

                <ui-cascade-inspector
                  v-else-if="current === 'cascade'"
                  v-model="cascadeTarget"
                  :targets="cardCascadeTargets"
                  @navigate="navigateSource"
                />

                <ui-diagnostics-panel
                  v-else-if="current === 'diagnostics'"
                  :diagnostics="cardDiagnostics"
                  :summaries="diagnosticSummaries"
                  :level="4"
                  @navigate="navigateSource"
                />

                <ui-dependency-graph
                  v-else
                  v-model="graphSelection"
                  v-model:expanded="inspectorExpanded"
                  expandable
                  :nodes="graphNodes"
                  :edges="graphEdges"
                  label="Example dependency graph"
                >
                  <template #node-details="{ node }">
                    <ui-source-location
                      v-for="source in graphNodeSources[node.id] ?? []"
                      :key="source.label"
                      :label="source.label"
                      @navigate="navigateSource(source)"
                    >
                      <template v-if="source.context" #context>
                        {{ source.context }}
                      </template>
                    </ui-source-location>
                  </template>

                  <template #relationship-details="{ relationship }">
                    <ui-source-location
                      v-for="source in graphRelationshipSources[relationship.edge.id] ?? []"
                      :key="source.label"
                      :label="source.label"
                      @navigate="navigateSource(source)"
                    >
                      <template v-if="source.context" #context>
                        {{ source.context }}
                      </template>
                    </ui-source-location>
                  </template>
                </ui-dependency-graph>
              </template>
            </ui-inspector-panel>
          </template>

          <template #status>
            <ui-workspace-status-bar>
              <ui-text as="span" variant="caption" tone="secondary">
                {{ documents.length }} files
              </ui-text>

              <ui-text
                v-if="activeFile"
                as="span"
                variant="caption"
                tone="secondary"
              >
                {{ activeFile.language.toUpperCase() }}
              </ui-text>

              <ui-text as="span" variant="caption" tone="secondary">
                {{ documents.length ? 'Example findings' : 'No documents' }}
              </ui-text>

              <template #trailing>
                <ui-text as="span" variant="caption" tone="secondary">
                  Local analysis, no code execution
                </ui-text>
              </template>
            </ui-workspace-status-bar>
          </template>
        </ui-workspace-layout>

        <ui-dialog
          v-model:open="confirmation"
          heading="Replace workspace?"
          description="The current files and edits will be discarded."
        >
          <template #actions>
            <ui-button variant="outline" @click="confirmation = false">
              Cancel
            </ui-button>

            <ui-button variant="danger" @click="replaceWorkspace">
              {{ operation === 'reset' ? 'New workspace' : 'Load example' }}
            </ui-button>
          </template>
        </ui-dialog>
      </div>
    `,
  }),
} satisfies Meta<StoryProps>

export default meta

type Story = StoryObj<StoryProps>

export const Default: Story = {}

export const Empty: Story = {
  args: { empty: true },
}
