<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="sandbox">
    <h1>Sandbox</h1>

    <p>
      Explore CSS analysis, style relationships and custom property dependencies in an interactive
      environment.
    </p>

    <p>
      The interactive sandbox is currently under development. In the meantime, you can explore the
      dependency example on the <router-link :to="{ name: 'home' }">home page</router-link>.
    </p>
  </section>
</template>

<style scoped>
.sandbox {
  max-width: var(--deansu-layout-reading-width);
}
</style>
