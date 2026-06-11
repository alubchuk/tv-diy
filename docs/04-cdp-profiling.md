# Phase 3 — Attach the CDP profiler to WAM

WAM's web runtime exposes a standard DevTools (CDP) endpoint on **port 9998**
— the same port LG TVs use in devmode, so your existing Python tool should
need nothing but a different IP.

## Endpoint discovery

```sh
curl http://<PI_IP>:9998/json/list
```

Each inspectable page is a target; your app is the entry whose `url` ends in
`com.tvdiy.lab/index.html`. Attach to its `webSocketDebuggerUrl`.

If 9998 refuses connections from the LAN, the inspector is bound to
localhost on that build. Two equivalent fixes:

```sh
ssh -L 9998:127.0.0.1:9998 root@<PI_IP>      # then attach to 127.0.0.1:9998
ares-novacom -d pi -f -p 9998:9998            # CLI port-forward, same effect
```

`ares-inspect -d pi com.tvdiy.lab` does discovery + forward + opens the
DevTools front-end — handy for eyeballing, but for your tool the raw
`/json/list` route is cleaner.

## What to point the tool at

Suggested CDP surface for this lab (all standard domains, Chromium 120):

- `Tracing.start` with categories
  `v8,blink,cc,gpu,media,disabled-by-default-v8.gc` — media + GC + raster in
  one timeline. This is the workhorse for "what happened during that
  stall" questions.
- `Performance.enable` + periodic `getMetrics` — cheap continuous sampling
  (JSHeapUsedSize, LayoutCount, ScriptDuration…), good for long soaks.
- `HeapProfiler.startSampling` / `takeHeapSnapshot` — leak hunts across
  simulated channel changes.
- `Runtime.evaluate` against the app's exported hooks:
  - `window.__lab.stats()` → player snapshot (buffer ahead, dropped frames,
    level, heap) — same data as the on-screen overlay.
  - `BENCH_RESULT {…}` lines arrive via `Runtime.consoleAPICalled` /
    `Log.entryAdded` when the bench screen runs — that's the calibration
    ingest path ([05](05-calibration.md)).

## Correlating with the platform side

CDP sees the renderer; pair it with an ssh channel for the rest:

```sh
# renderer RSS (CDP heap numbers exclude graphics/decoder memory)
ssh root@<PI_IP> 'for p in $(pgrep -f "type=renderer"); do
  echo "== $p"; cat /proc/$p/smaps_rollup | head -8; done'

# media control plane, timestamped — interleave with your trace
ssh root@<PI_IP> ls-monitor -f com.webos.media
```

With only the lab app installed there's exactly one renderer, so pid↔target
ambiguity isn't a problem; if you later run several apps, tag each via
`Runtime.evaluate` (`navigator.userAgent` + `location.href`) before trusting
a pid match.

## Run hygiene

Every profiling run should start by recording (script it into your tool):

```sh
vcgencmd measure_clock arm; vcgencmd measure_temp; vcgencmd get_throttled
cat /sys/devices/system/cpu/cpufreq/policy0/scaling_governor
```

and end by re-reading `get_throttled` — a non-zero value means the run is
invalid (see [05-calibration.md](05-calibration.md)). `tools/pi/pin-perf.sh`
prints all of it.

## Exit criteria

- Your tool attaches to the app target on :9998 (direct or forwarded) and
  captures a trace of stream start → 60 s playback.
- You can scrape `window.__lab.stats()` and `BENCH_RESULT` lines
  programmatically.
- Same tool, pointed at the LG TV in devmode, captures the same artifacts —
  the two-device workflow Phase 4 needs.
