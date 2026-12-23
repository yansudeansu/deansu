<script setup lang="ts">
import { UiSidebar, UiSidebarLayout, type UiSidebarGroup } from '@deansu/ui'
import { RouterLink, RouterView } from 'vue-router'
import { documentationGroups, getDocumentationHref } from '../content/documentation/index.js'

const groups: readonly UiSidebarGroup[] = documentationGroups.map((group) => ({
  label: group.label,
  links: group.articles.map((article) => ({
    href: getDocumentationHref(article),
    label: article.label,
  })),
}))
</script>

<template>
  <ui-sidebar-layout>
    <template #sidebar>
      <ui-sidebar :groups="groups" navigation-label="Documentation navigation">
        <template #link="{ link }">
          <router-link :to="link.href">{{ link.label }}</router-link>
        </template>
      </ui-sidebar>
    </template>

    <router-view />
  </ui-sidebar-layout>
</template>
