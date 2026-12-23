import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import { documentationArticles } from '../content/documentation/index.js'
import DefaultLayout from '../layouts/DefaultLayout.vue'
import DocumentationLayout from '../layouts/DocumentationLayout.vue'
import HomePage from '../pages/HomePage.vue'
import DocumentationPage from '../pages/DocumentationPage.vue'
import SandboxPage from '../pages/SandboxPage.vue'
import ChangelogPage from '../pages/ChangelogPage.vue'
import NotFoundPage from '../pages/NotFoundPage.vue'

export function createWebsiteRouter(
  history: RouterHistory = createWebHistory(import.meta.env.BASE_URL),
): Router {
  return createRouter({
    history,
    scrollBehavior(to, from, savedPosition) {
      if (savedPosition) {
        return savedPosition
      }

      if (to.path === from.path) {
        return false
      }

      return { top: 0, left: 0 }
    },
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
            component: DocumentationLayout,
            children: documentationArticles.map((article) => ({
              path: article.path,
              name: article.name,
              component: DocumentationPage,
              props: { article },
            })),
          },
          {
            path: 'sandbox',
            name: 'sandbox',
            component: SandboxPage,
          },
          {
            path: 'changelog',
            name: 'changelog',
            component: ChangelogPage,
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
