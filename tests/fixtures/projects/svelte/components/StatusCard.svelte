<script lang="ts">
  let selected = false
  let additionalClasses = ''
</script>

<article class={['status-card', 'surface', { selected }]}>
  <h2 class="card-title">Status</h2>
  <span class={additionalClasses}>Available</span>
</article>

<style>
  .status-card {
    padding: var(--spacing);
  }

  .card-title {
    font-size: 1rem;
  }

  .selected {
    border-color: var(--accent);
  }
</style>
