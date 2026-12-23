import { createApp } from 'vue'
import '@deansu/ui/styles.css'
import App from './App.vue'
import { createWebsiteRouter } from './router/index.js'

export const app = createApp(App).use(createWebsiteRouter())

app.mount('#app')
