# Phase 1 — Deploy the lab app as an .ipk

## CLI setup (one-time)

The CLI moved to a unified package in 2024; the old `@webosose/ares-cli` is
deprecated.

```sh
npm i -g @webos-tools/cli
ares-config --profile ose          # REQUIRED: default profile is 'tv'
ares-setup-device --add pi -i "host=<PI_IP>" -i "port=22" -i "username=root"
ares-device-info -d pi             # round-trip check
```

Password prompt: empty (Enter). The same CLI with `--profile tv` talks to
your LG TV's devmode, so one toolchain serves both devices.

## The lab app

`app/` is a single .ipk with three screens, switched with digit keys (works
from keyboard now, IR remote after Phase 2):

| Key | Screen | Purpose |
|---|---|---|
| `1` | **Player** — hls.js + `<video>`, tile row for focus nav, live stats overlay (buffer ahead, dropped frames, level/bitrate, JS heap) | the streaming workload |
| `2` | **Key probe** — dumps `keydown`/`keyup` (keyCode/code/repeat/Δt) | IR keymap bring-up; input-latency runs |
| `3` | **Bench** — fixed-work JS micro-benchmark, prints `BENCH_RESULT {json}` to console | A55 calibration ([05](05-calibration.md)) |

Default stream is a public clear H.264 HLS test stream (Mux `x36xhzz`);
override with launch params. hls.js is loaded from jsDelivr at runtime —
vendor it into `app/js/` later if you want the device offline-capable.

The app is deliberately platform-clean (no OSE-only APIs), so **the identical
.ipk side-loads onto your LG TV via devmode** — that's what makes the
calibration in Phase 4 apples-to-apples.

## Package, install, launch

```sh
./scripts/package-install.sh pi
# which is just:
#   ares-package app -o out
#   ares-install -d pi out/com.tvdiy.lab_*.ipk
#   ares-launch  -d pi com.tvdiy.lab
```

Launch params route screens/streams without rebuilding:

```sh
ares-launch -d pi com.tvdiy.lab -p '{"screen":"bench"}'
ares-launch -d pi com.tvdiy.lab -p '{"src":"https://your.cdn/master.m3u8"}'
```

## Logs & inspection

```sh
ssh root@<PI_IP> journalctl -f                    # OSE logs via journald
ssh root@<PI_IP> ls-monitor -f com.webos.media    # media control plane
ares-inspect -d pi com.tvdiy.lab --open           # DevTools in a browser
```

Where things land on device:
`/media/cryptofs/apps/usr/palm/applications/com.tvdiy.lab/`.

## Exit criteria

- App installs, launches, plays the test stream with the stats overlay live.
- `ls-monitor -f com.webos.media` during playback answers the
  "does MSE route through uMS on this build?" question from
  [00-architecture.md](00-architecture.md#5-media-path-the-part-youre-really-here-for)
  — record the answer in your lab notes; it determines how you read decode
  numbers in every later experiment.
