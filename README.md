# Tilt Scope

Try it: <https://ethanthatonekid.github.io/tilt-scope/>

Shows a device's screen orientation and tilt in real time, and logs each time
the screen flips. Built with [TOTEMui](https://totem.iltim.as/), Svelte 5 and
Vite. Owner: @EthanThatOneKid.

```sh
npm ci && npm run check && npm test && npm run build
```

`npm run dev` starts a local server. `npm run build` writes one self-contained
`dist/index.html`.

## How it reads the device

- **Screen flips**: `screen.orientation` and its `change` event. No permission
  needed.
- **Tilt**: the `deviceorientation` event. It needs HTTPS (or `localhost`), a
  motion sensor, and on iOS a tap to allow it. Opening the dev server from a
  phone over plain `http://` shows flips but no tilt.
