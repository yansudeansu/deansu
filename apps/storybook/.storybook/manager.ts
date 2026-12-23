import { addons, type State } from 'storybook/manager-api'

addons.setConfig({
  layoutCustomisations: {
    showPanel(state: State, defaultValue: boolean) {
      if (state.storyId?.startsWith('foundations-') || state.storyId?.startsWith('welcome-')) {
        return false
      }

      return defaultValue
    },
  },
})
