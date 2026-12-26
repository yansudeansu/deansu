<script setup lang="ts">
import StatusCard from './components/StatusCard.vue'
</script>

<template>
  <main class="dashboard">
    <h1 class="dashboard-title">Service status</h1>
    <StatusCard title="Analysis engine" :active="true" />
    <StatusCard title="Website" :active="false" />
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
</style>
