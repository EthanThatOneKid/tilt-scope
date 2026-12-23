<script lang="ts">
  import { Button, Live, Panel, Sparkline } from '@totemui/svelte'
  import { onMount } from 'svelte'
  import AngleDial from '@/AngleDial.svelte'
  import { Sensors, type SensorState } from '@/lib/sensors.svelte'
  import { isNaturallyPortrait, leanWord, poseOf } from '@/lib/tilt'

  const sensors = new Sensors()
  onMount(() => sensors.watch())

  const naturallyPortrait = $derived(isNaturallyPortrait(sensors.screen.type, sensors.screen.angle))
  const tilt = $derived(sensors.tilt)
  const pose = $derived(tilt && poseOf(tilt, naturallyPortrait))
  // Lying flat, no edge is up, so the turn is only noise.
  const turnKnown = $derived(!!tilt && !tilt.flat)
  const turnText = $derived(tilt && turnKnown ? `${Math.round(tilt.roll) % 360}°` : '--')
  // Adding 0 turns a rounded -0 into 0.
  const leanText = $derived(tilt ? `${Math.round(tilt.lean) + 0}°` : '--')

  const messages: Record<SensorState, string> = {
    idle: 'Tap to let this page read the motion sensor.',
    starting: 'Connecting to the motion sensor.',
    waiting: 'Sensor connected. Move the device a little to get the first reading.',
    live: '',
    denied: 'Motion access was refused. Allow it in the browser settings, then reload.',
    unavailable: 'No motion sensor answered. This device may not have one, or the browser or app is blocking it.',
  }
  const canStart = $derived(['idle', 'denied', 'unavailable'].includes(sensors.sensor))
</script>

<main>
  <header>
    <h1>Tilt Scope</h1>
    <Live state={sensors.sensor === 'live' ? 'live' : 'offline'} />
  </header>

  <section class="status" aria-label="How the device is held">
    {#if pose}
      <p class="shape" aria-live="polite">{pose.shape}</p>
    {:else}
      <p class="shape">{canStart ? 'No reading' : 'Waiting'}</p>
      <p class="note" role="status">{messages[sensors.sensor]}</p>
      {#if canStart}<Button action="START SENSOR" onclick={() => void sensors.start()} />{/if}
    {/if}
  </section>

  <div class="panels">
    <Panel title="TURN">
      <div class="body">
        <AngleDial view="front" angle={turnKnown ? tilt!.roll : 0} portrait={naturallyPortrait} live={turnKnown}
          label="Front view, turn {turnText}" />
        <p class="angle" id="turn">{turnText}</p>
        <p class="note">{pose?.turn ?? 'like a steering wheel'}</p>
        <div class="trace"><Sparkline samples={sensors.rolls} min={-180} max={180} om={{ latest: false }} /></div>
      </div>
    </Panel>

    <Panel title="LEAN">
      <div class="body">
        <AngleDial view="side" angle={tilt?.lean ?? 0} portrait={naturallyPortrait} live={!!tilt}
          label="Side view, lean {leanText}" />
        <p class="angle" id="lean">{leanText}</p>
        <p class="note">{tilt ? leanWord(tilt.lean) : 'back or forward'}</p>
        <div class="trace"><Sparkline samples={sensors.leans} min={-90} max={90} om={{ latest: false }} /></div>
      </div>
    </Panel>
  </div>

  <footer>Sensor: {sensors.source ?? 'none yet'} · Screen: {sensors.screen.type} {sensors.screen.angle}°</footer>
</main>

<style>
  main { max-width: 640px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h1, p { margin: 0; font-weight: 400; }
  h1 { font-size: 22px; line-height: 1; }
  .status { display: grid; gap: 8px; justify-items: start; }
  .shape { font-size: 33px; line-height: 1; text-transform: uppercase; }
  .angle { font-size: 55px; line-height: 1; color: var(--tt-green); }
  .note, footer { color: var(--tt-muted); }
  .body .note { min-height: 2.8em; }
  footer { font-size: 13px; }
  .status :global(button) { min-height: 44px; align-items: center; }

  /* Both angles stay side by side at every width. */
  .panels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; --dial-zoom: 2; }
  /* TOTEMui sizes panels to their content; here they fill the column. */
  .panels :global([data-totem='Panel']) {
    display: grid; grid-template-rows: 0 1fr 0; grid-template-columns: 0 minmax(0, 1fr) 0; align-items: stretch;
  }
  .panels :global([data-totem='Panel'] > [data-part='core']) { width: 100%; height: 100%; }
  .panels :global(.panel) { width: 100%; height: 100%; }
  .panels :global(.panel > [data-part='content']) { width: calc(100% - 4px); }
  .body {
    display: grid; justify-items: start; align-content: start; gap: 8px; padding: 8px;
    font-size: 14px; line-height: 1.4; letter-spacing: 0;
  }

  @media (max-width: 639px) {
    .panels { gap: 8px; --dial-zoom: 1.2; }
    .body { padding: 4px; }
    .angle { font-size: 44px; }
    .trace { zoom: .9; }
  }
  @media (max-width: 379px) {
    .panels { --dial-zoom: .95; }
    .trace { zoom: .72; }
  }
  /* A phone on its side is short. */
  @media (min-width: 640px) and (max-height: 480px) {
    .panels { --dial-zoom: 1.2; }
  }
</style>
