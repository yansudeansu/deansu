import { UiFindingGroup, UiFindingSection, UiSourceLocation, UiText } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import './UiFindingGroup.stories.css'

const meta = {
  title: 'Molecules/Finding Group',
  component: UiFindingGroup,
  args: {
    label: '.card',
    summary: '2 def., 1 ref.',
    open: true,
    monospace: true,
  },
} satisfies Meta<typeof UiFindingGroup>

export default meta

type Story = StoryObj<typeof meta>

export const Class: Story = {
  render: (args) => ({
    components: {
      UiFindingGroup,
      UiFindingSection,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: `
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Definitions" :count="2">
            <ui-source-location label="Card.vue:12:1">
              <template #context>Component-scoped CSS</template>
            </ui-source-location>

            <ui-source-location label="global.css:3:1">
              <template #context>Global CSS</template>
            </ui-source-location>
          </ui-finding-section>

          <ui-finding-section label="References" :count="1">
            <ui-source-location label="Card.vue:6:19" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    `,
  }),
}

export const CustomProperty: Story = {
  args: {
    label: '--card-spacing',
    summary: '1 def., 1 ref.',
  },
  render: (args) => ({
    components: {
      UiFindingGroup,
      UiFindingSection,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: `
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Definitions" :count="1">
            <ui-text variant="code">--card-spacing: 1rem;</ui-text>
            <ui-source-location label="tokens.css:2:3" />
          </ui-finding-section>

          <ui-finding-section label="References" :count="1">
            <ui-text variant="code">
              padding: var(--card-spacing);
            </ui-text>
            <ui-source-location label="global.css:4:3" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    `,
  }),
}

export const Component: Story = {
  args: {
    label: 'Card',
    summary: '1 consumer',
    monospace: false,
  },
  render: (args) => ({
    components: {
      UiFindingGroup,
      UiFindingSection,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: `
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Source">
            <ui-source-location label="src/Card.vue" read-only />
          </ui-finding-section>

          <ui-finding-section label="Consumed by" :count="1">
            <ui-source-location label="App.vue:7:3" />
          </ui-finding-section>

          <ui-finding-section label="Styling context">
            <ui-text variant="label">Component-scoped CSS</ui-text>
            <ui-source-location label="Card.vue:11:1" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    `,
  }),
}
