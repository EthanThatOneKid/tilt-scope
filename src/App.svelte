<script lang="ts">
  import { Button, Live, Meter, Panel, Sparkline, StateLamp, Value } from '@totemui/svelte'
  import { onMount } from 'svelte'
  import DeviceDial from '@/DeviceDial.svelte'
  import { Sensors, type SensorState } from '@/lib/sensors.svelte'
  import { expectedScreenAngle, heldAngle, isNaturallyPortrait } from '@/lib/tilt'

  const sensors = new Sensors()
  onMount(() => sensors.watch())

  const screenNow = $derived(sensors.screen)
  const [shape, side] = $derived(screenNow.type.split('-'))
  const portrait = $derived(isNaturallyPortrait(screenNow.type, screenNow.angle))
  const tilt = $derived(sensors.tilt)
  const roll = $derived(tilt ? tilt.roll : heldAngle(screenNow.angle))
  const follows = $derived(tilt && !tilt.flat && expectedScreenAngle(tilt.roll) === screenNow.angle)

  const axes = $derived([
    { name: 'ALPHA', hint: 'compass turn', min: 0, max: 360, value: sensors.axes.alpha },
    { name: 'BETA', hint: 'front to back', min: -180, max: 180, value: sensors.axes.beta },
    { name: 'GAMMA', hint: 'left to right', min: -90, max: 90, value: sensors.axes.gamma },
  ])

  const messages: Record<SensorState, string> = {
    idle: 'Start the motion sensor to see the tilt between flips.',
    starting: 'Waiting for the first reading.',
    live: '',
    denied: 'Motion access was refused. Allow it in the browser settings, then reload.',
    unavailable: 'No motion readings here. This device may have no sensor, or the app showing this page blocks it. '
      + 'Screen flips still register.',
  }
  const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
</script>

<main>
  <header>
    <h1>Tilt Scope</h1>
    <Live state={sensors.sensor === 'live' ? 'live' : 'offline'} />
  </header>

  <section class="hero" aria-label="Screen orientation">
    <DeviceDial {roll} {portrait} screenAngle={screenNow.angle} />
    <div class="reading">
      <p class="shape" aria-live="polite">{shape}</p>
      <p class="angle">{screenNow.angle}°</p>
      <p class="detail">{side} · {screenNow.width} × {screenNow.height}</p>
      {#if tilt}
        <StateLamp state={tilt.flat ? 'pending' : follows ? 'on' : 'off'} om={{ word: false }}>
          {#snippet trailing()}
            <span>{tilt.flat ? 'LYING FLAT' : follows ? 'SCREEN FOLLOWS' : 'SCREEN NOT FOLLOWING'}</span>
          {/snippet}
        </StateLamp>
      {/if}
    </div>
  </section>

  <div class="panels">
    <Panel title="DEVICE TILT">
      <div class="body">
        {#if sensors.sensor === 'live'}
          <div class="row"><span>ROLL</span><Value value={Math.round(roll)} om={{ unit: '°' }} /></div>
          <Sparkline samples={sensors.rolls} min={-180} max={180} om={{ latest: false }} />
          {#each axes as axis (axis.name)}
            <div class="axis">
              <div class="row">
                <span>{axis.name} <small>{axis.hint}</small></span>
                <Value value={Math.round(axis.value)} treatment="plain" om={{ unit: '°' }} />
              </div>
              <Meter value={axis.value} min={axis.min} max={axis.max} fill="segmented"
                aria-label={axis.name} om={{ scale: false }} />
            </div>
          {/each}
        {:else}
          <p class="note" role="status">{messages[sensors.sensor]}</p>
          <Button action="START SENSOR" disabled={sensors.sensor === 'starting'} onclick={() => sensors.start()} />
        {/if}
      </div>
    </Panel>

    <Panel title="SCREEN FLIPS">
      <div class="body">
        <div class="row"><span>COUNT</span><Value value={sensors.flipCount} /></div>
        {#if sensors.flips.length}
          <ol>
            {#each sensors.flips as flip (flip.id)}
              <li><time>{time.format(flip.at)}</time><span>{flip.type}</span><span>{flip.angle}°</span></li>
            {/each}
          </ol>
        {:else}
          <p class="note">Turn your device sideways. Each flip is logged here.</p>
        {/if}
      </div>
    </Panel>
  </div>
</main>

<style>
  main { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
  header, .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h1, p, ol { margin: 0; font-weight: 400; }
  h1 { font-size: 22px; line-height: 1; }
  .hero { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 16px 32px; }
  .reading { display: grid; gap: 8px; justify-items: start; min-width: 240px; }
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
  .body :global(button) { min-height: 44px; align-items: center; }
  ol { padding: 0; list-style: none; display: grid; gap: 4px; }
  li { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; }
  li:first-child { color: var(--tt-green); }

  /* Line the hero up with the two panel columns below it. */
  @media (min-width: 648px) {
    .hero { display: grid; grid-template-columns: 1fr 1fr; justify-content: stretch; gap: 16px; }
  }

  /* A phone on its side is short: put the reading beside a smaller dial. */
  @media (max-height: 480px) {
    .hero { --dial-zoom: 1.5; }
  }
</style>
