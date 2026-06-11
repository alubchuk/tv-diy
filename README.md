# tv-diy — webOS OSE lab device for CTV performance work

A Raspberry Pi 4 running **webOS Open Source Edition** as an open, breakable,
instrumentable counterpart to a production LG webOS TV (Realtek RTD2875,
quad A55, 32-bit userspace). The TV is the fidelity reference; the Pi is the
dissection bench: same architectural skeleton (Luna bus, SAM/WAM/LSM,
uMediaServer → GStreamer → V4L2), full root access, reflashable in minutes.

## Fixed decisions

- **Board:** Raspberry Pi 4 Model B, 4 GB (the webOS OSE reference board).
- **OS:** prebuilt webOS OSE image, 64-bit, `-devel` variant. Flash only —
  no Yocto builds, no source patching.
- Accepted deltas: A72 vs A55 (handled by calibration, see
  [docs/05-calibration.md](docs/05-calibration.md)), 64-bit vs 32-bit
  userspace, no production DRM (ClearKey only), different video scan-out.

## Verified release (checked 2026-06-11)

| | |
|---|---|
| Version | **webOS OSE 2.28.0** (latest; tagged 2025-03-27) |
| Devel image | `webos-ose-2-28-0-raspberrypi4-64-devel.tar.bz2` (658 MB) |
| URL | <https://github.com/webosose/build-webos/releases/download/v2.28.0/webos-ose-2-28-0-raspberrypi4-64-devel.tar.bz2> |
| Releases page | <https://github.com/webosose/build-webos/releases> |
| Notable | Qt 6.8.1, Yocto 5.0 (scarthgap); web engine on the Chromium 120 lineage since OSE 2.27 |
| CLI | `npm i -g @webos-tools/cli` then `ares-config --profile ose` |

## Phases

| Phase | Deliverable | Exit criterion | Doc |
|---|---|---|---|
| 0 | Parts + flashed card + first boot | webOS home screen on HDMI, `ssh root@pi` works | [01](docs/01-flash-and-first-boot.md), [BOM](bom/BOM.md) |
| 1 | Lab app deployed as .ipk | `ares-launch com.tvdiy.lab` plays clear HLS | [02](docs/02-deploy-streaming-app.md) |
| 2 | IR remote key-nav | Arrows/OK/Back from a real remote drive the app | [03](docs/03-ir-remote.md) |
| 3 | CDP profiler attached | Your Python tool traces the WAM renderer on :9998 | [04](docs/04-cdp-profiling.md) |
| 4 | Pi calibrated to the LG TV | Bench composite within ±5% at a locked `arm_freq` | [05](docs/05-calibration.md) |
| 5 | Controlled experiments | Repeatable runs with logged clock/thermal metadata | [06](docs/06-experiments.md) |

Architecture walkthrough (boot → Luna bus → SAM/WAM/LSM → uMS → GStreamer →
V4L2 → display, and where the app + profiler sit):
[docs/00-architecture.md](docs/00-architecture.md).

## Repo layout

```
docs/        phase guides + architecture + calibration + experiment catalog
bom/         bill of materials with Warsaw (Botland/Kamami) links
app/         the lab app (.ipk source): player / key-probe / benchmark screens
tools/pi/    config.txt snippets, perf-pinning script, IR keymap template
scripts/     package+install+launch helper
```

## Quickstart (after flashing)

```sh
npm i -g @webos-tools/cli
ares-config --profile ose
ares-setup-device --add pi -i "host=<PI_IP>" -i "port=22" -i "username=root"
./scripts/package-install.sh pi
```
