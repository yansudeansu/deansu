<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <router-view />
</template>

<style>
@layer deansu.base {
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  html {
    scrollbar-gutter: stable;
  }

  body {
    margin: 0;
    background-color: var(--deansu-color-background);
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-body);
    line-height: var(--deansu-line-height-relaxed);
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin-block: 0 var(--deansu-space-16);
    font-family: var(--deansu-font-family-heading);
    font-weight: var(--deansu-font-weight-semibold);
    line-height: var(--deansu-line-height-compact);
  }

  h1 {
    font-size: var(--deansu-font-size-h1);
    font-weight: var(--deansu-font-weight-bold);
    line-height: var(--deansu-line-height-tight);
    letter-spacing: var(--deansu-letter-spacing-tight);
  }

  h2 {
    font-size: var(--deansu-font-size-h2);
    letter-spacing: var(--deansu-letter-spacing-snug);
  }

  h3 {
    font-size: var(--deansu-font-size-h3);
  }

  h4 {
    font-size: var(--deansu-font-size-h4);
  }

  h5 {
    font-size: var(--deansu-font-size-h5);
  }

  h6 {
    font-size: var(--deansu-font-size-h6);
  }

  a {
    color: var(--deansu-color-link);
  }

  a:hover {
    color: var(--deansu-color-link-hover);
  }

  :focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: var(--deansu-focus-outline-offset);
  }

  #main-content[tabindex='-1']:focus,
  #main-content h1[tabindex='-1']:focus {
    outline: none;
  }

  ::selection {
    background-color: var(--deansu-color-selection-background);
    color: var(--deansu-color-selection-text);
  }
}
</style>
