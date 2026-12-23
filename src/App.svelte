<script lang="ts">
  import { Button, Live, Meter, Panel, Sparkline, Value } from '@totemui/svelte'
  import { onMount } from 'svelte'
  import DeviceDial from '@/DeviceDial.svelte'
  import { Sensors, type SensorState } from '@/lib/sensors.svelte'
  import { isNaturallyPortrait, poseOf } from '@/lib/tilt'

  const sensors = new Sensors()
  onMount(() => sensors.watch())

  const portrait = $derived(isNaturallyPortrait(sensors.screen.type, sensors.screen.angle))
  const tilt = $derived(sensors.tilt)
  const pose = $derived(tilt && poseOf(tilt, portrait))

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

  <section class="hero" aria-label="Device orientation">
    <DeviceDial roll={tilt?.roll ?? 0} {portrait} live={!!tilt} />
    <div class="reading">
      {#if tilt && pose}
        <p class="shape" aria-live="polite">{pose.shape}</p>
        <p class="angle">{Math.round(tilt.roll) % 360}°</p>
        <p class="detail">{pose.turn}</p>
      {:else}
        <p class="shape">{canStart ? 'No reading' : 'Waiting'}</p>
        <p class="note" role="status">{messages[sensors.sensor]}</p>
        {#if canStart}<Button action="START SENSOR" onclick={() => void sensors.start()} />{/if}
      {/if}
    </div>
  </section>

  <div class="panels">
    <Panel title="TURN">
      <div class="body">
        <div class="row"><span>LAST 5 SECONDS</span><small>-180° to 180°</small></div>
        <Sparkline samples={sensors.rolls} min={-180} max={180} om={{ latest: false }} />
        <div class="row"><span>SENSOR</span><small>{sensors.source ?? 'none'}</small></div>
        <div class="row"><span>SCREEN</span><small>{sensors.screen.type} {sensors.screen.angle}°</small></div>
      </div>
    </Panel>

    <Panel title="TILT">
      <div class="body">
        {#each [
          { name: 'BETA', hint: 'front to back', limit: 180, value: tilt?.beta },
          { name: 'GAMMA', hint: 'left to right', limit: 90, value: tilt?.gamma },
        ] as axis (axis.name)}
          <div class="axis">
            <div class="row">
              <span>{axis.name} <small>{axis.hint}</small></span>
              <Value value={axis.value === undefined ? '--' : Math.round(axis.value)} treatment="plain"
                om={{ unit: '°' }} />
            </div>
            <Meter value={axis.value ?? 0} min={-axis.limit} max={axis.limit} fill="segmented"
              aria-label={axis.name} om={{ scale: false }} />
          </div>
        {/each}
      </div>
    </Panel>
  </div>
</main>

<style>
  main { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
  header, .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h1, p { margin: 0; font-weight: 400; }
  h1 { font-size: 22px; line-height: 1; }
  .hero { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 16px 32px; }
  .reading { display: grid; gap: 8px; justify-items: start; width: 256px; max-width: 100%; }
  .shape { font-size: 33px; line-height: 1; text-transform: uppercase; }
  .angle { font-size: 66px; line-height: 1; color: var(--tt-green); }
  .detail, .note, small { color: var(--tt-muted); }
  .panels { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; }
  /* TOTEMui sizes panels to their content; here they fill the column. */
  .panels :global([data-totem='Panel']) { display: grid; grid-template-rows: 0 1fr 0; grid-template-columns: 0 minmax(0, 1fr) 0; align-items: stretch; }
  .panels :global([data-totem='Panel'] > [data-part='core']) { width: 100%; height: 100%; }
  .panels :global(.panel) { width: 100%; height: 100%; }
  .panels :global(.panel > [data-part='content']) { width: calc(100% - 4px); }
  .body { display: grid; gap: 12px; padding: 8px; font-size: 13px; line-height: 1.45; letter-spacing: 0; }
  .body { align-content: start; }
  .body :global([data-totem]) { justify-content: start; }
  .axis { display: grid; gap: 4px; }
  .reading :global(button) { min-height: 44px; align-items: center; }

  /* Line the hero up with the two panel columns below it. */
  @media (min-width: 648px) {
    .hero { display: grid; grid-template-columns: 1fr 1fr; justify-content: stretch; gap: 16px; }
  }

  /* A phone on its side is short: put the reading beside a smaller dial. */
  @media (max-height: 480px) {
    .hero { --dial-zoom: 1.5; }
  }
</style>
