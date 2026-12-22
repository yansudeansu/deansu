<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <h1>Page not found</h1>
  <router-link :to="{ name: 'home' }">Return home</router-link>
</template>
