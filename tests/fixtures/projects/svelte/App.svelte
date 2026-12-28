<script lang="ts">
  import StatusCard from './components/StatusCard.svelte'

  let active = true
</script>

<main class="dashboard" class:active>
  <h1 class="dashboard-title">Dashboard</h1>
  <StatusCard />
  <div class={active ? 'ready' : 'pending'}>Status</div>
</main>

<style>
  @import './styles/shared.css';

  .dashboard {
    display: grid;
    gap: var(--spacing);
  }

  .dashboard-title {
    font-weight: bold;
  }

  .dashboard :global(.card-title) {
    color: var(--accent);
  }

  :global(.surface) {
    background: var(--surface);
  }

  .active {
    opacity: 1;
  }
</style>
