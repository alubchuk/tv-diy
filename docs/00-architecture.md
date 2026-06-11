# Architecture: how a frame of your stream gets to the screen

This is the full chain on the Pi, annotated with where it matches your
production LG TV and where it diverges. Component names below are from OSE
2.28; service names drift slightly between releases, so every section ends
with a "verify on device" command.

## 1. Boot chain

```
SoC boot ROM
  └─ SPI EEPROM bootloader (Pi 4; replaces bootcode.bin)
      └─ start4.elf (VideoCore firmware) — parses config.txt  ← our knobs live here
          └─ Linux kernel + DTB (FAT boot partition, cmdline.txt)
              └─ systemd (PID 1)
                  └─ webOS userspace (below)
```

`config.txt` is the lab's control panel: `arm_freq` / `arm_boost` (CPU
calibration), `dtoverlay=gpio-ir` (IR receiver), `enable_uart` (serial
console), `total_mem` (emulate TV-class RAM). See
[tools/pi/config-snippets.txt](../tools/pi/config-snippets.txt).

On your LG TV the analogue is a vendor bootloader chain into a 32-bit kernel —
opaque, which is exactly why this layer lives on the Pi.

## 2. Luna bus (luna-service2)

`ls-hubd` starts early and is the spine of webOS: a brokered IPC bus with
JSON payloads and capability-based ACLs. Every platform interaction you care
about — app launch, media load, memory pressure signals — is a Luna call you
can watch in cleartext:

```sh
ls-monitor                       # snoop everything (very chatty)
ls-monitor -f com.webos.media    # just the media service
luna-send -n 1 luna://com.webos.service.applicationmanager/listApps '{}'
```

This is the single biggest dissection win over the production TV, where the
bus exists but you can't freely snoop it.

## 3. Core services

| Process | Service (Luna name) | Role |
|---|---|---|
| `sam` | `com.webos.applicationmanager` (alias `com.webos.service.applicationmanager`) | System & Application Manager: app lifecycle, launch points, foreground policy |
| `WebAppMgr` | `com.webos.service.webappmanager` | WAM: hosts the Chromium-based web runtime; one browser process, per-app renderer processes |
| `surface-manager` | LSM | Luna Surface Manager: Qt-Wayland compositor, owns DRM/KMS, routes input |
| `umediaserver` | `com.webos.media` | uMS: media pipeline orchestration + resource manager (decoder budgeting, eviction policy) |
| `g-media-pipeline` | (spawned per playback session) | GStreamer pipeline process doing the actual decode |
| `appinstalld` | `com.webos.appInstallService` | Unpacks .ipk to `/media/cryptofs/apps/usr/palm/applications/<id>` |
| `memorymanager` | `com.webos.service.memorymanager` | Low-memory thresholds, app kill policy |
| `audiod` | `com.webos.service.audio` | Audio routing/policy (PulseAudio underneath) |
| `configd` / `settingsservice` / `db8` | various | Config, settings, JSON datastore |

Verify on device:

```sh
pgrep -fal 'sam|WebAppMgr|surface-manager|umediaserver|media-pipeline|memorymanager'
ls-monitor --list        # every service registered on the bus
```

## 4. App launch path (what `ares-launch` actually does)

```
ares-install ──ssh──▶ appinstalld unpacks .ipk ──▶ SAM scans appinfo.json, registers app
ares-launch  ──────▶ SAM: launch(com.tvdiy.lab)
                       └─▶ WAM: createApp → spawns Chromium renderer process for the app
                             └─▶ renderer gets a Wayland surface → LSM composites it
                             └─▶ input: evdev → libinput → LSM → Wayland → WAM → DOM key events
```

Your app is one renderer process under WAM. Your IR remote ends up as evdev
key events entering at LSM. Your profiler attaches to the renderer via CDP
(port 9998) — see [04-cdp-profiling.md](04-cdp-profiling.md).

Same skeleton as the production TV (SAM/WAM/LSM all exist there); the TV adds
proprietary layers (launcher, services) on top.

## 5. Media path (the part you're really here for)

```
app JS (hls.js / dash.js)
  │  fetch() segments                    ── Chromium network service
  │  MSE: SourceBuffer.appendBuffer()    ── demux/parse in the renderer
  ▼
webOS WebMediaPlayer (Chromium's player impl swapped for a platform one)
  │  Luna: com.webos.media load/play/seek/setPlayRate …
  ▼
uMediaServer (uMS)
  │  resource manager: grants/denies decoder slots, kills pipelines on conflict
  │  pipeline manager: spawns & supervises…
  ▼
g-media-pipeline (GStreamer process, fed media data from WAM)
  │  h264parse → v4l2h264dec            ── V4L2 stateful M2M, bcm2835-codec,
  │                                        /dev/video10 (decode) on the Pi
  │  audio → software decode → PulseAudio → HDMI
  ▼
decoded frames (DMABUF) → Wayland sink → LSM composites → DRM/KMS scan-out
```

What transfers to the TV 1:1: the **control plane** — the Luna call shapes,
uMS resource-manager behavior (what happens when two pipelines want one
decoder; what error your app sees when it loses), pipeline state machine,
and the app-visible MSE/EME semantics. What doesn't: the data plane — the TV
decodes in the Realtek VPU and scans out on a dedicated video plane
(punch-through under the graphics plane), while the Pi composites through
LSM. Accepted delta; don't read pixel-path numbers literally.

Two practical notes:

- **Verify the MSE route on your build.** Run `ls-monitor -f com.webos.media`
  while starting playback in the lab app. If you see load/play calls, MSE is
  going through uMS; if the bus stays quiet, this OSE build is decoding
  inside Chromium's own pipeline (software). Either answer is useful — but
  know which one you're profiling.
- **EME ClearKey** is implemented inside Chromium itself (no CDM module), so
  it exercises the EME *API surface* (key session plumbing, encrypted-event
  flow) but not a TV-style secure decode path. That matches your accepted
  scope.

Verify on device while playing:

```sh
ls-monitor -f com.webos.media          # control plane live
pgrep -fal media-pipeline              # pipeline process appears on play
v4l2-ctl --list-devices                # bcm2835-codec nodes (video10/11/12)
cat /sys/kernel/debug/dri/*/state      # planes in use during playback
```

## 6. Where your tools sit

```
┌────────────────────────── host PC ──────────────────────────┐
│ ares-* CLI (deploy/launch)      CDP profiler (Python)        │
└───────────┬──────────────────────────────┬──────────────────┘
        ssh │ :22                     http/ws │ :9998
┌───────────▼──────────────────────────────▼──────────────────┐
│ Pi: sshd        WAM browser proc ── DevTools server          │
│  │                  └── renderer: com.tvdiy.lab  ◀── CDP     │
│  ├─ ls-monitor / luna-send        (JS, V8, MSE, paint)       │
│  ├─ journalctl -f                                            │
│  ├─ GST_DEBUG / gst-launch-1.0    (pipeline layer)           │
│  └─ v4l2-ctl, /proc, /sys         (kernel layer)             │
└──────────────────────────────────────────────────────────────┘
```

CDP gives you everything above the platform line (V8 heap, GC, tracing,
network, MSE buffer state via JS). SSH gives you everything below it. The
experiments in [06-experiments.md](06-experiments.md) are built around
correlating the two.
