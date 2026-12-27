<script setup lang="ts">
import { UiLink, UiSidebar, UiSidebarLayout, type UiSidebarGroup } from '@deansu/ui'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { documentationGroups, getDocumentationHref } from '../content/documentation/index.js'

const route = useRoute()

const groups: readonly UiSidebarGroup[] = documentationGroups.map((group) => ({
  label: group.label,
  collapsible: true,
  links: group.articles.map((article) => ({
    href: getDocumentationHref(article),
    label: article.label,
  })),
}))
</script>

<template>
  <ui-sidebar-layout>
    <template #sidebar>
      <ui-sidebar
        :groups="groups"
        :current-href="route.path"
        navigation-label="Documentation navigation"
      >
        <template #link="{ link, current }">
          <router-link v-slot="{ href, navigate }" :to="link.href" custom>
            <ui-link :href="href" :aria-current="current ? 'page' : undefined" @click="navigate">
              {{ link.label }}
            </ui-link>
          </router-link>
        </template>
      </ui-sidebar>
    </template>

    <router-view />
  </ui-sidebar-layout>
</template>
