import './UiInspectorPanel.stories.css'
import {
  UiCascadeInspector,
  UiDiagnosticsPanel,
  UiFindingsExplorer,
  UiEmptyState,
  UiInspectorPanel,
  type UiInspectorPanelProps,
} from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { ref } from 'vue'
import { cardExplorerCategories } from '../fixtures/card-explorer.js'
import { cardCascadeTargets } from '../fixtures/card-cascade.js'
import { cardDiagnostics, diagnosticSummaries } from '../fixtures/card-diagnostics.js'

type View = 'explorer' | 'cascade' | 'diagnostics' | 'graph'

interface StoryProps extends UiInspectorPanelProps<View> {
  readonly empty?: boolean
}

const meta = {
  title: 'Organisms/Inspector Panel',
  component: UiInspectorPanel<View>,
  parameters: {
    layout: 'padded',
  },
  args: {
    heading: 'Analysis',
    level: 2,
    label: 'Analysis view',
    modelValue: 'explorer',
    options: [
      { value: 'explorer', label: 'Explorer' },
      { value: 'cascade', label: 'Cascade' },
      { value: 'diagnostics', label: 'Diagnostics' },
      { value: 'graph', label: 'Graph' },
    ],
    status: '4 documents, 3 style rules',
    busy: false,
    empty: false,
  },
  render: (args) => ({
    components: {
      UiCascadeInspector,
      UiDiagnosticsPanel,
      UiFindingsExplorer,
      UiEmptyState,
      UiInspectorPanel: UiInspectorPanel<View>,
    },
    setup() {
      const selection = ref(args.modelValue)
      const cascadeTarget = ref<string | null>('card')

      return {
        args,
        selection,
        cardExplorerCategories,
        cascadeTarget,
        cardCascadeTargets,
        cardDiagnostics,
        diagnosticSummaries,
      }
    },
    template: `
      <div class="inspector-panel-story">
        <ui-inspector-panel
          v-model="selection"
          :heading="args.heading"
          :level="args.level"
          :label="args.label"
          :options="args.options"
          :status="args.status ?? ''"
          :busy="args.busy ?? false"
        >
          <template #default="{ view }">
            <ui-empty-state
              v-if="args.empty"
              heading="No findings yet"
              :level="3"
              description="Add source files to begin analysis."
            />

            <ui-findings-explorer
                  v-else-if="view === 'explorer'"
                  :categories="cardExplorerCategories"
                  :level="3"

                />

            <ui-cascade-inspector
              v-else-if="view === 'cascade'"
              v-model="cascadeTarget"
              :targets="cardCascadeTargets"
            />

            <ui-diagnostics-panel
                  v-else-if="view === 'diagnostics'"
                  :diagnostics="cardDiagnostics"
                  :summaries="diagnosticSummaries"
                  :level="3"
                />

            <ui-empty-state
              v-else
              heading="Dependency graph"
              :level="3"
              description="Graph content is supplied by the consumer."
            />
          </template>
        </ui-inspector-panel>
      </div>
    `,
  }),
} satisfies Meta<StoryProps>

export default meta

type Story = StoryObj<StoryProps>

export const Explorer: Story = {}

export const Cascade: Story = {
  args: { modelValue: 'cascade', status: 'Inferred results' },
}

export const Diagnostics: Story = {
  args: { modelValue: 'diagnostics', status: '1 warning' },
}

export const Graph: Story = {
  args: { modelValue: 'graph', status: '' },
}

export const Empty: Story = {
  args: { empty: true, status: 'No documents' },
}

export const Updating: Story = {
  args: {
    busy: true,
    status: 'Updating analysis. Showing previous results.',
  },
}

export const ViewNavigation: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const explorer = canvas.getByRole('radio', { name: 'Explorer' })

    explorer.focus()
    await userEvent.keyboard('{ArrowRight}')

    await expect(canvas.getByRole('radio', { name: 'Cascade' })).toBeChecked()

    await expect(canvas.getByText('article.card')).toBeVisible()
  },
}
