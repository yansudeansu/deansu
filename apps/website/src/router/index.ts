import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'
import DefaultLayout from '../layouts/DefaultLayout.vue'
import HomePage from '../pages/HomePage.vue'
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
            path: ':pathMatch(.*)*',
            name: 'not-found',
            component: NotFoundPage,
          },
        ],
      },
    ],
  })
}
