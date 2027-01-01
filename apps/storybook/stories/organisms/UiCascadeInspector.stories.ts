import { UiCascadeInspector } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import {
  cardCascadeTargets,
  cardCascadeTargetsWithReferences,
  cardCascadeTargetsWithSubstitution,
} from '../fixtures/card-cascade.js'
import './UiCascadeInspector.stories.css'

const meta = {
  title: 'Organisms/Cascade Inspector',
  component: UiCascadeInspector,
  args: {
    targets: cardCascadeTargets,
    modelValue: 'card',
    disabled: false,
    readOnly: false,
  },
  render: (args) => ({
    components: { UiCascadeInspector },
    setup() {
      const selected = ref(args.modelValue)

      return { args, selected }
    },
    template: `
      <div class="cascade-inspector-story">
        <ui-cascade-inspector
          v-model="selected"
          :targets="args.targets"
          :disabled="args.disabled"
          :read-only="args.readOnly"
        />
      </div>
    `,
  }),
} satisfies Meta<typeof UiCascadeInspector>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const ChildElement: Story = {
  args: { modelValue: 'title' },
}

export const Empty: Story = {
  args: { targets: [], modelValue: null },
}

export const Disabled: Story = {
  args: { disabled: true },
}

export const ReadOnly: Story = {
  args: { readOnly: true },
}

export const EducationalReferences: Story = {
  args: { targets: cardCascadeTargetsWithReferences },
}

export const SubstitutedValue: Story = {
  args: {
    targets: cardCascadeTargetsWithSubstitution,
  },
}
