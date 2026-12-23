# Tilt Scope

Try it: <https://ethanthatonekid.github.io/tilt-scope/>

Shows how a device is being held, in real time, as two angles at once: its turn
(like a steering wheel) and its lean (tipped back or forward). Built with [TOTEMui](https://totem.iltim.as/), Svelte 5 and
Vite. Owner: @EthanThatOneKid.

```sh
npm ci && npm run check && npm test && npm run build
```

`npm run dev` starts a local server. `npm run build` writes one self-contained
`dist/index.html`.

## How it reads the device

- **`deviceorientation`** gives tilt angles. Most systems need a gyroscope for it.
- **`Accelerometer`**, or `devicemotion` where that is missing, covers devices with
  only an accelerometer, such as many 2-in-1 laptops. Gravity shows which way is up.
  Windows may send nothing until the device moves.
- **`screen.orientation`** tells whether the device is naturally portrait or landscape.

Sensors need HTTPS (or `localhost`), and on iOS a tap to allow them. Opening the dev
server from a phone over plain `http://` gives no readings.
