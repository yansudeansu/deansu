import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import { documentationArticles } from '../content/documentation/index.js'
import DefaultLayout from '../layouts/DefaultLayout.vue'

export function createWebsiteRouter(
  history: RouterHistory = createWebHistory(import.meta.env.BASE_URL),
): Router {
  return createRouter({
    history,
    scrollBehavior(to, from, savedPosition) {
      if (savedPosition) {
        return savedPosition
      }

      if (
        (to.name === 'changelog' ||
          documentationArticles.some((article) => article.name === to.name)) &&
        to.hash &&
        (to.path !== from.path || to.hash !== from.hash || to.fullPath === from.fullPath)
      ) {
        const target = document.getElementById(to.hash.slice(1))

        const selector =
          to.name === 'changelog'
            ? '.changelog .ui-heading-anchor'
            : '.documentation .ui-heading-anchor'

        if (target?.matches(selector)) {
          target.focus({ preventScroll: true })

          return { el: target }
        }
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
            component: () => import('../pages/HomePage.vue'),
          },
          {
            path: 'docs',
            component: () => import('../layouts/DocumentationLayout.vue'),
            children: documentationArticles.map((article) => ({
              path: article.path,
              name: article.name,
              component: () => import('../pages/DocumentationPage.vue'),
              props: { article },
            })),
          },
          {
            path: 'playground',
            name: 'playground',
            component: () => import('../pages/PlaygroundPage.vue'),
          },
          {
            path: 'changelog',
            name: 'changelog',
            component: () => import('../pages/ChangelogPage.vue'),
          },
          {
            path: ':pathMatch(.*)*',
            name: 'not-found',
            component: () => import('../pages/NotFoundPage.vue'),
          },
        ],
      },
    ],
  })
}
