import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import DefaultLayout from '../layouts/DefaultLayout.vue'
import HomePage from '../pages/HomePage.vue'
import DocumentationPage from '../pages/DocumentationPage.vue'
import SandboxPage from '../pages/SandboxPage.vue'
import NotFoundPage from '../pages/NotFoundPage.vue'

export function createWebsiteRouter(
  history: RouterHistory = createWebHistory(import.meta.env.BASE_URL),
): Router {
  return createRouter({
    history,
    routes: [
      {
        path: '/',
        component: DefaultLayout,
        children: [
          {
            path: '',
            name: 'home',
            component: HomePage,
          },
          {
            path: 'docs',
            name: 'documentation',
            component: DocumentationPage,
          },
          {
            path: 'sandbox',
            name: 'sandbox',
            component: SandboxPage,
          },
          {
            path: ':pathMatch(.*)*',
            name: 'not-found',
            component: NotFoundPage,
          },
        ],
      },
    ],
  })
}
