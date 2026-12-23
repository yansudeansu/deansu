import { UiFeatureGrid, type UiFeatureGridItem, type UiFeatureGridProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

const features: readonly UiFeatureGridItem[] = [
  {
    title: 'Class relationships',
    description: 'Discover class definitions and their references across source documents.',
  },
  {
    title: 'Custom properties',
    description: 'Trace variable references, dependencies and potential unresolved values.',
  },
  {
    title: 'Style conflicts',
    description: 'Identify potentially conflicting declarations and examine their source evidence.',
  },
]

const extendedFeatures: readonly UiFeatureGridItem[] = [
  ...features,
  {
    title: 'Project discovery',
    description: 'Discover supported source files throughout a project.',
  },
  {
    title: 'Source evidence',
    description: 'Inspect the source locations associated with analysis results.',
  },
  {
    title: 'JSON reporting',
    description: 'Generate structured analysis results for further processing.',
  },
]

const meta = {
  title: 'Organisms/Feature Grid',
  component: UiFeatureGrid,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A responsive section for presenting related features in a three-column grid that becomes a single column on smaller screens.',
      },
    },
  },
  args: {
    title: 'See how styles connect.',
    features,
  },
  argTypes: {
    title: {
      control: 'text',
    },
    features: {
      control: 'object',
      description: 'Feature entries containing a title and description.',
    },
  },
} satisfies Meta<UiFeatureGridProps>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Extended: Story = {
  args: {
    features: extendedFeatures,
  },
}
