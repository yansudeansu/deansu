<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <header>
    <nav aria-label="Primary navigation">
      <router-link :to="{ name: 'home' }">Deansu</router-link>
    </nav>
  </header>

  <main id="main-content">
    <router-view />
  </main>
</template>
