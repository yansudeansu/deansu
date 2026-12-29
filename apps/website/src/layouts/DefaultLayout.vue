<script setup lang="ts">
import {
  UiBadge,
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
const deploymentEnvironment = __DEANSU_DEPLOYMENT_ENVIRONMENT__

const hasBuiltLicenses = import.meta.env.PROD
const licenseBase = import.meta.env.BASE_URL

const licenseHref = hasBuiltLicenses
  ? licenseBase + 'LICENSE'
  : 'https://github.com/yansudeansu/deansu/blob/master/LICENSE'

const navigationLinks: readonly UiHeaderLink[] = [
  { href: '/docs', label: 'Documentation' },
  { href: '/playground', label: 'Playground' },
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
  <ui-page-layout :content-width="route.name === 'playground' ? 'wide' : 'default'">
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

          <ui-badge v-if="deploymentEnvironment === 'development'" variant="warning">
            Development
          </ui-badge>

          <ui-badge v-else-if="deploymentEnvironment === 'preview'" variant="info">
            Preview
          </ui-badge>
        </template>
      </ui-header>
    </template>

    <router-view />

    <template #footer>
      <ui-footer>
        <ui-text as="span" variant="label" tone="muted">© 2026 yansudeansu</ui-text>

        <ui-text as="span" variant="label" class="site-license-links">
          <ui-link :href="licenseHref">MIT License</ui-link>

          <ui-link v-if="hasBuiltLicenses" :href="licenseBase + 'THIRD-PARTY-LICENSES.txt'">
            Third-party licenses
          </ui-link>
        </ui-text>

        <template #navigation>
          <ui-link href="https://github.com/yansudeansu/deansu">GitHub</ui-link>
          <ui-link href="https://yansudeansu.github.io/deansu/storybook/">Storybook</ui-link>
        </template>

        <template #actions>
          <ui-text as="span" variant="label" tone="muted" aria-hidden="true"> Appearance </ui-text>

          <ui-theme-switcher v-model="themePreference" label="Appearance" />
        </template>
      </ui-footer>
    </template>
  </ui-page-layout>
</template>

<style scoped>
.site-license-links {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--deansu-space-4) var(--deansu-space-12);
}
</style>
