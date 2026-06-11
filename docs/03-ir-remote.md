# Phase 2 — IR remote for key-nav (+ serial console)

Goal: a real IR remote producing the same evdev → LSM → WAM key-event path a
TV remote takes, so key-nav latency and held-key repeat behavior are
realistic.

## Wiring (TSOP38238 / TSOP4838, 38 kHz)

Facing the receiver's dome, pins left→right are **OUT, GND, Vs** (Vishay
TSOP382xx and TSOP48xx families share this order — but check the datasheet
of the exact part the shop ships: <https://www.vishay.com/docs/82491/tsop382.pdf>).

| TSOP pin | Pi header |
|---|---|
| OUT | GPIO18 — physical pin 12 |
| GND | physical pin 6 |
| Vs  | 3V3 — physical pin 1 |

No level shifting needed at 3V3. If the shop sold you a breakout module with
an onboard LED/resistor, same three nets.

## Kernel overlay

Mount the boot (FAT) partition and append to `config.txt`
(snippets in [tools/pi/config-snippets.txt](../tools/pi/config-snippets.txt)):

```
dtoverlay=gpio-ir,gpio_pin=18
```

Reboot, then on the Pi:

```sh
ls /sys/class/rc/                 # expect rc0
cat /sys/class/rc/rc0/protocols   # available decoders
echo nec > /sys/class/rc/rc0/protocols    # or: ir-keytable -p nec
```

## Map scancodes → key events

Any NEC-protocol remote works (the Arduino-kit remotes in the BOM are NEC;
most generic TV remotes are too).

1. Discover scancodes: `ir-keytable -t` (or `evtest` on the `gpio_ir_recv`
   input device — find it in `/proc/bus/input/devices`). Press each button,
   note the scancode.
2. Fill them into [tools/pi/lab-remote.toml](../tools/pi/lab-remote.toml)
   (template maps UP/DOWN/LEFT/RIGHT/OK/BACK + digits 1–3 for screen
   switching).
3. Load it: `ir-keytable -w /etc/rc_keymaps/lab-remote.toml`
4. Persist: tiny systemd unit (template in the same file's header comment)
   so the keymap loads on boot.

If the devel image ships without `ir-keytable`/`evtest` (it's a
v4l-utils/evtest packaging question per release): fall back to a USB keyboard
for nav and treat IR as optional realism, or drop in static aarch64 builds of
the two binaries over scp. Don't burn an evening on it — nothing downstream
hard-depends on IR.

## Verify in the app, not just in evtest

Launch the lab app, screen `2` (key probe). Confirm what **WAM** receives:

- Arrows should arrive as keyCode 37/38/39/40, OK as 13.
- **Back is the one to iterate on.** Your production TV delivers Back as
  keyCode 461; OSE's translation of `KEY_BACK`/`KEY_ESC`/`KEY_BACKSPACE`
  varies. Try `KEY_BACK` first in the keymap, check the probe, switch to
  `KEY_ESC` if nothing arrives. Record the final mapping in the toml — the
  app's back-handling code listens for both 461 and 27.
- Hold a key and watch the Δt column: that's your autorepeat cadence, the
  thing that drives long-scroll stress tests. Note it; it's part of run
  metadata for key-nav experiments.

## Serial console

Wire the USB-UART (3V3 logic!) for the phases where you'll break the device
on purpose (memory-pressure experiments, killing system services):

| UART adapter | Pi header |
|---|---|
| RX | GPIO14 / TXD — physical pin 8 |
| TX | GPIO15 / RXD — physical pin 10 |
| GND | physical pin 14 |

Do **not** connect the adapter's 5V/3V3 line. `enable_uart=1` in
`config.txt`, then `picocom -b 115200 /dev/ttyUSB0` on the host. If there's
no console output, add `console=serial0,115200` to `cmdline.txt` on the boot
partition.

## Exit criteria

- IR arrows/OK/Back drive the lab app's tile focus (screen `1`).
- Key probe shows stable scancode→keyCode mapping and a measured repeat rate.
- Serial console shows kernel + login prompt (your lifeline for later phases).
