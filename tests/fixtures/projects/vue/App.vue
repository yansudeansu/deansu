<script setup lang="ts">
import StatusCard from './components/StatusCard.vue'
</script>

<template>
  <main class="dashboard">
    <h1 class="dashboard-title">Service status</h1>
    <status-card title="Analysis engine" :active="true" />
    <status-card title="Website" :active="false" />
  </main>
</template>

<style src="./styles/theme.css"></style>

<style scoped>
.dashboard {
  display: grid;
  gap: 1rem;
}

.dashboard-title {
  color: var(--color-text);
}

.dashboard :deep(.card-title) {
  color: var(--color-text);
}

:global(.surface) {
  box-sizing: border-box;
}

:slotted(.badge) {
  margin-inline-start: 0.5rem;
}

[data-v-example] {
  display: block;
}

[data-v-example-s] {
  vertical-align: middle;
}
</style>
