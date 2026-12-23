<script lang="ts">
  import { Scope } from '@totemui/svelte'

  let { angle, view, portrait, live, label }: {
    angle: number
    /** The device seen face on, or from its side with the screen on the left. */
    view: 'front' | 'side'
    portrait: boolean
    live: boolean
    label: string
  } = $props()

  const height = $derived(portrait ? 60 : 36)
  const width = $derived(view === 'side' ? 6 : portrait ? 36 : 60)
</script>

<div class="dial" class:live role="img" aria-label={label}>
  <Scope blips={[]} sweep="still" {angle} />
  <svg viewBox="0 0 128 128" aria-hidden="true">
    <g transform="translate(64 64) rotate({angle})">
      <rect class="body" x={-width / 2} y={-height / 2} {width} {height} rx={view === 'side' ? 1 : 4} />
      {#if view === 'side'}
        <rect class="screen" x="-6" y={-height / 2 + 2} width="3" height={height - 4} />
      {:else}
        <rect class="edge" x="-5" y={-height / 2 + 3} width="10" height="2" />
      {/if}
    </g>
  </svg>
</div>

<style>
  .dial { position: relative; width: 128px; height: 128px; zoom: var(--dial-zoom, 2); opacity: .4; }
  .live { opacity: 1; }
  svg { position: absolute; inset: 0; }
  .body { fill: var(--tt-panel); stroke: var(--tt-paper); stroke-width: 1.5; }
  .edge { fill: var(--tt-muted); }
  .screen { fill: var(--tt-green); }
</style>
