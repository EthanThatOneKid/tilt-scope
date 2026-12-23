<script lang="ts">
  import { Scope } from '@totemui/svelte'

  let { roll, portrait, live }: { roll: number; portrait: boolean; live: boolean } = $props()

  const width = $derived(portrait ? 34 : 56)
  const height = $derived(portrait ? 56 : 34)
</script>

<div class="dial" class:live role="img"
  aria-label={live ? `Device turned ${Math.round(roll)} degrees clockwise` : 'No reading yet'}>
  <Scope blips={[]} sweep="still" angle={roll} />
  <svg viewBox="0 0 128 128" aria-hidden="true">
    <g transform="translate(64 64) rotate({roll})">
      <rect class="body" x={-width / 2} y={-height / 2} {width} {height} rx="4" />
      <rect class="edge" x="-5" y={-height / 2 + 3} width="10" height="2" />
    </g>
    <!-- Always points away from the ground. -->
    {#if live}<path class="up" transform="translate(64 64)" d="M0 -10 8 0H3V10H-3V0H-8Z" />{/if}
  </svg>
</div>

<style>
  .dial { position: relative; width: 128px; height: 128px; zoom: var(--dial-zoom, 2); opacity: .5; }
  .live { opacity: 1; }
  svg { position: absolute; inset: 0; }
  .body { fill: var(--tt-panel); stroke: var(--tt-paper); stroke-width: 1.5; }
  .edge { fill: var(--tt-muted); }
  .up { fill: var(--tt-green); }
</style>
