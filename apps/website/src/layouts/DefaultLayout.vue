<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import manifest from '../../../../package.json'
import { useThemePreference } from '../composables/use-theme-preference.js'

const themePreference = useThemePreference()
</script>

<template>
  <header class="site-header">
    <div class="site-container header-content">
      <nav class="primary-navigation" aria-label="Primary navigation">
        <router-link class="wordmark" :to="{ name: 'home' }">
          <span class="wordmark-symbol" aria-hidden="true"></span>
          Deansu
        </router-link>

        <ul class="navigation-links">
          <li>
            <router-link :to="{ name: 'documentation' }">Documentation</router-link>
          </li>
          <li>
            <router-link :to="{ name: 'sandbox' }">Sandbox</router-link>
          </li>
        </ul>
      </nav>

      <div class="header-actions">
        <span class="site-version">v{{ manifest.version }}</span>

        <div class="theme-control">
          <label for="theme-preference">Theme</label>
          <select id="theme-preference" v-model="themePreference" name="theme">
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
      </div>
    </div>
  </header>

  <main id="main-content" class="site-container site-main">
    <router-view />
  </main>
</template>

<style scoped>
.site-container {
  width: 100%;
  max-width: var(--deansu-layout-content-width);
  margin-inline: auto;
  padding-inline: clamp(var(--deansu-layout-gutter), 4vw, var(--deansu-space-48));
}

.site-header {
  background-color: var(--deansu-color-background);
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.header-content {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--deansu-space-24);
  min-height: var(--deansu-size-64);
  padding-block: var(--deansu-space-12);
}

.primary-navigation {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--deansu-space-24);
}

.wordmark {
  display: inline-flex;
  align-items: center;
  gap: var(--deansu-space-12);
  min-height: var(--deansu-control-height-md);
  color: var(--deansu-color-text);
  font-family: var(--deansu-font-family-heading);
  font-size: var(--deansu-font-size-24);
  font-weight: var(--deansu-font-weight-bold);
  line-height: var(--deansu-line-height-tight);
  letter-spacing: var(--deansu-letter-spacing-tight);
  text-decoration: none;
}

.wordmark:hover {
  color: var(--deansu-color-primary-text);
}

.wordmark-symbol {
  position: relative;
  flex-shrink: 0;
  width: var(--deansu-size-24);
  height: var(--deansu-size-24);
  color: var(--deansu-color-primary-text);
}

.wordmark-symbol::before,
.wordmark-symbol::after {
  position: absolute;
  border: var(--deansu-border-width-medium) solid currentColor;
  border-radius: var(--deansu-radius-sm);
  content: '';
}

.wordmark-symbol::before {
  inset: 0 var(--deansu-space-6) var(--deansu-space-6) 0;
}

.wordmark-symbol::after {
  inset: var(--deansu-space-6) 0 0 var(--deansu-space-6);
  background-color: var(--deansu-color-background);
}

.navigation-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-24);
  margin: 0;
  padding: 0;
  list-style: none;
}

.navigation-links a {
  display: inline-flex;
  align-items: center;
  min-height: var(--deansu-control-height-md);
  color: var(--deansu-color-text-secondary);
  font-size: var(--deansu-font-size-body);
  font-weight: var(--deansu-font-weight-medium);
  text-decoration: none;
}

.navigation-links a:hover,
.navigation-links a[aria-current='page'] {
  color: var(--deansu-color-primary-text);
}

.navigation-links a[aria-current='page'] {
  text-decoration: underline;
  text-underline-offset: var(--deansu-space-4);
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-24);
}

.site-version {
  color: var(--deansu-color-text-muted);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-label);
}

.theme-control {
  display: flex;
  align-items: center;
  gap: var(--deansu-space-8);
  color: var(--deansu-color-text-secondary);
  font-size: var(--deansu-font-size-label);
}

.theme-control select {
  min-height: var(--deansu-control-height-sm);
  padding-inline: var(--deansu-space-8);
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-strong);
  border-radius: var(--deansu-radius-md);
  background-color: var(--deansu-color-background);
  color: var(--deansu-color-text);
  font: inherit;
  cursor: pointer;
}

.site-main {
  padding-block: var(--deansu-layout-section-gap);
}
</style>
