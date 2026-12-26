<script setup lang="ts">
import StatusBadge from './StatusBadge.vue'

defineProps<{
  title: string
  active: boolean
}>()
</script>

<template>
  <article class="card surface" :class="{ 'card-active': active }">
    <h2 class="card-title">{{ title }}</h2>
    <status-badge :active="active" />
  </article>
</template>

<style scoped>
.card {
  padding: 1rem;
  border: 1px solid var(--color-border);
}

.card-title {
  font-weight: 600;
}

.card-active {
  border-color: var(--color-success);
}
</style>
