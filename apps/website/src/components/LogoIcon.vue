<template>
  <span class="logo-icon" aria-hidden="true"></span>
</template>

<style scoped>
.logo-icon {
  position: relative;
  display: inline-block;
  flex-shrink: 0;
  width: var(--deansu-size-24);
  height: var(--deansu-size-24);
  color: var(--deansu-color-primary-text);
}

.logo-icon::before,
.logo-icon::after {
  position: absolute;
  border: var(--deansu-border-width-medium) solid currentColor;
  border-radius: var(--deansu-radius-sm);
  content: '';
}

.logo-icon::before {
  inset: 0 var(--deansu-space-6) var(--deansu-space-6) 0;
}

.logo-icon::after {
  inset: var(--deansu-space-6) 0 0 var(--deansu-space-6);
  background-color: var(--deansu-color-background);
}
</style>
