<script setup lang="ts">
import {
  UiFooter,
  UiHeader,
  UiLink,
  UiLogo,
  UiPageLayout,
  UiText,
  UiThemeSwitcher,
  type UiHeaderLink,
} from '@deansu/ui'
import { watch } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import manifest from '../../../../package.json'
import DocumentationSearch from '../components/DocumentationSearch.vue'
import LogoIcon from '../components/LogoIcon.vue'
import { useThemePreference } from '../composables/use-theme-preference.js'

const route = useRoute()
const themePreference = useThemePreference()

const navigationLinks: readonly UiHeaderLink[] = [
  { href: '/docs', label: 'Documentation' },
  { href: '/sandbox', label: 'Sandbox' },
  { href: '/changelog', label: 'Changelog' },
]

function getNavigationCurrent(
  href: string,
  isExactActive: boolean,
): 'page' | 'location' | undefined {
  if (isExactActive) {
    return 'page'
  }

  return route.matched.some((record) => record.path === href) ? 'location' : undefined
}

function focusPageContent(): void {
  const main = document.getElementById('main-content')

  if (!main) {
    return
  }

  const target = main.querySelector<HTMLElement>('h1') ?? main

  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1')
  }

  target.focus({ preventScroll: true })
}

watch(() => route.path, focusPageContent, { flush: 'post' })
</script>

<template>
  <ui-page-layout>
    <template #header>
      <ui-header :links="navigationLinks">
        <template #logo>
          <router-link :to="{ name: 'home' }">
            <ui-logo name="Deansu">
              <template #icon>
                <logo-icon />
              </template>
            </ui-logo>
          </router-link>
        </template>

        <template #search>
          <documentation-search />
        </template>

        <template #link="{ link }">
          <router-link v-slot="{ href, navigate, isExactActive }" :to="link.href" custom>
            <ui-link
              :href="href"
              :aria-current="getNavigationCurrent(link.href, isExactActive)"
              @click="navigate"
            >
              {{ link.label }}
            </ui-link>
          </router-link>
        </template>

        <template #actions>
          <ui-text as="span" variant="code" tone="muted" class="site-version">
            v{{ manifest.version }}
          </ui-text>
        </template>
      </ui-header>
    </template>

    <router-view />

    <template #footer>
      <ui-footer>
        <ui-text as="span" variant="label" tone="muted">
          Released under <ui-link href="https://opensource.org/license/MIT">MIT</ui-link>
        </ui-text>

        <template #actions>
          <ui-theme-switcher v-model="themePreference" />
        </template>
      </ui-footer>
    </template>
  </ui-page-layout>
</template>
