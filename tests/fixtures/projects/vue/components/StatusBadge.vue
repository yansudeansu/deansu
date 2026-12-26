<script setup lang="ts">
defineProps<{
  active: boolean
}>()
</script>

<template>
  <span class="badge" :class="active ? 'badge-active' : 'badge-inactive'">
    {{ active ? 'Operational' : 'Inactive' }}
  </span>
</template>

<style scoped lang="scss">
.badge {
  display: inline-flex;

  &-active {
    color: var(--color-success);
  }

  &-inactive {
    color: var(--color-muted);
  }
}
</style>

<style lang="scss" src="../styles/tokens.scss"></style>
