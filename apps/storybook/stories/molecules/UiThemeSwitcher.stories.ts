import { UiThemeSwitcher, type UiThemePreference, type UiThemeSwitcherProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { fn } from 'storybook/test'

interface ThemeSwitcherStoryArgs extends UiThemeSwitcherProps {
  readonly 'onUpdate:modelValue'?: (value: UiThemePreference) => void
}

const meta = {
  title: 'Molecules/Theme Switcher',
  component: UiThemeSwitcher,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A specialized segmented control for selecting light, system or dark appearance. Applying and persisting the selected theme is the responsibility of the consuming application.',
      },
    },
  },
  args: {
    modelValue: 'system',
    label: 'Theme',
    iconOnly: true,
    disabled: false,
    'onUpdate:modelValue': fn(),
  },
  argTypes: {
    modelValue: {
      control: 'inline-radio',
      options: ['light', 'system', 'dark'],
      description: 'Selected appearance preference.',
    },
    label: {
      control: 'text',
      description: 'Accessible name of the theme selection group.',
    },
    iconOnly: {
      control: 'boolean',
    },
    disabled: {
      control: 'boolean',
    },
    'onUpdate:modelValue': {
      control: false,
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<ThemeSwitcherStoryArgs>()

    function updateValue(value: UiThemePreference): void {
      updateArgs({ modelValue: value })
      args['onUpdate:modelValue']?.(value)
    }

    return {
      components: { UiThemeSwitcher },
      setup: () => ({ args, updateValue }),
      template: `
        <ui-theme-switcher
          :model-value="args.modelValue"
          :label="args.label"
          :icon-only="args.iconOnly"
          :disabled="args.disabled"
          @update:model-value="updateValue"
        />
      `,
    }
  },
} satisfies Meta<ThemeSwitcherStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const System: Story = {}

export const Light: Story = {
  args: {
    modelValue: 'light',
  },
}

export const Dark: Story = {
  args: {
    modelValue: 'dark',
  },
}

export const WithLabels: Story = {
  args: {
    iconOnly: false,
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
