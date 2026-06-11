# Bill of materials (Warsaw sourcing)

Researched 2026-06-11 via search-engine index of botland.com.pl / kamami.pl.
**Prices are indicative snapshot values — re-verify price and stock at
checkout** (this environment could not load shop pages live; URLs are
verbatim from current index results, not invented).

Assumed already owned: HDMI display, USB keyboard/mouse, Ethernet cable,
host PC, and the LG webOS TV (reference device).

## Core (Phase 0)

| Item | Pick | Link | Price | Notes |
|---|---|---|---|---|
| Raspberry Pi 4 Model B **4 GB** | **Kamami** | <https://kamami.pl/en/raspberry-pi-4-model-b/575568-raspberry-pi-4-model-b-with-4gb-ram-dual-band-wifi-bluetooth-5-0-1-5ghz-5056561800349.html> | **276,75 zł** | In stock, 24 h dispatch per snippet. Botland's listing (id 14647, <https://botland.com.pl/en/modules-and-kits-raspberry-pi-4b/14647-raspberry-pi-4-model-b-wifi-dual-band-bluetooth-4gb-ram-15ghz-765756931182.html>) showed an anomalous ~469 zł in aggregator snippets — if that's the live price, buy at Kamami. Official: <https://www.raspberrypi.com/products/raspberry-pi-4-model-b/> (production guaranteed ≥ Jan 2034) |
| Official USB-C PSU 5.1 V/3 A (EU) | **Botland** | <https://botland.com.pl/pl/zasilanie-raspberry-pi/14348-zasilacz-usb-c-51v-3a-do-raspberry-pi-4-oryginalny-czarny.html> | ~47,90 zł | Original RPi PSU (black; white = id 14488). Kamami alt: id 575564. Don't substitute a phone charger — undervoltage = silent throttling = invalid perf runs. Official: <https://www.raspberrypi.com/products/type-c-power-supply/> |
| microSD **A2** 64 GB | **Botland** | <https://botland.com.pl/pl/karty-pamieci-microsd-sd/9962-karta-pamieci-sandisk-extreme-pro-microsdxc-64gb-170mbs-uhs-i-u3-klasa-a2-619659169794.html> | ~85–110 zł street | SanDisk Extreme Pro 64 GB A2. Note: Extreme **32 GB is A1-only** — A2 starts at 64 GB. Buy **two** (A/B card: pristine restore point vs experiment card) |
| micro-HDMI → HDMI 1,8 m | **Botland** | <https://botland.com.pl/przewody-do-raspberry-pi/16589-przewod-lanberg-microhdmi-hdmi-18m-5901969427677.html> | ~15–25 zł | Lanberg. Official RPi 2 m alt: <https://botland.com.pl/przewody-wideo-i-audio-do-raspberry-pi-4b/16335-przewod-microhdmi-hdmi-20-oryginalny-dla-raspberry-pi-45-2m-bialy-5904422304645.html>. Official: <https://www.raspberrypi.com/products/micro-hdmi-to-standard-hdmi-a-cable/> |
| Cooling: aluminum dual-fan "armor" case | **Botland** | <https://botland.com.pl/pl/obudowy-do-raspberry-pi/15106-obudowa-do-raspberry-pi-4b-aluminiowa-z-dwoma-wentylatorami-czarna-lt-4b02.html> | ~40–60 zł | **Not optional** — the calibration's throttle gate (`get_throttled == 0x0` through every run) needs active cooling. Passive alt: Argon NEO <https://botland.com.pl/en/raspberry-pi-4b-enclosures/15392-raspberry-pi-4-aluminum-case-argon-neo-grey.html> (~75 zł); fine at downclocked calibration freqs, marginal at 1.5 GHz |
| microSD USB reader | **Botland** | <https://botland.com.pl/pl/akcesoria-do-kart-pamieci/3997-czytnik-kart-microsd-z-wejsciem-usb-i-microusb-otg-unitek-y-2212.html> | ~15 zł | Unitek Y-2212 (the cheaper Goobay 38656 is listed as being withdrawn). Skip if your laptop has a reader |

## IR + console (Phase 2)

| Item | Pick | Link | Price | Notes |
|---|---|---|---|---|
| **IR remote + receiver kit** (NEC, 38 kHz) | **Botland** | <https://botland.com.pl/odbiorniki-podczerwieni/2169-pilot-ir-odbiornik-podczerwieni-1838t-modul-i-przewody.html> | ~12–16 zł | NEC remote + 1838T receiver module + wires. **Covers both the remote and the receiver in one buy — recommended.** The 1838/VS1838B module runs happily at 3.3 V |
| Bare receiver alt: TSOP4838 | Botland | <https://botland.store/ir-receivers/1047-infrared-receiver-tsop4838-38khz-5904422355913.html> | ~4 zł | ⚠ Electrical note: TSOP**4838** is spec'd 4.5–6 V supply — power it from the Pi's 5 V pin; its open-collector output with a pull-up to 3V3 is GPIO-safe. The TSOP**38238** (2.5–5.5 V, runs directly on 3V3) isn't stocked at Botland/Kamami — Polish fallback: TME <https://www.tme.eu/en/details/tsop38238/ir-receiver-modules/vishay/>. Datasheet: <https://www.vishay.com/docs/82491/tsop382.pdf> |
| USB-UART 3.3 V (CP2102) | **Botland** | <https://botland.com.pl/pl/konwertery-usb-uart-rs232-rs485/5339-konwerter-usb-uart-cp2102-gniazdo-microusb-waveshare-11325.html> | ~21 zł | Waveshare, 3.3/5 V jumper-selectable — set **3.3 V**. Alt: CP2102N (Pololu 1317) id 19103 |
| Jumper wires F-F 20 cm ×50 | **Botland** | <https://botland.com.pl/pl/przewody-polaczeniowe/3056-przewody-polaczeniowe-zensko-zenskie-20cm-kolorowe-50szt.html> | ~10 zł | F-F covers both TSOP→header and UART→header |

## Totals

Core ≈ **450–530 zł**; IR + console ≈ **45–50 zł**. Grand total well under
600 zł, single Botland order + (likely) the Pi itself from Kamami.

## Order-time checklist

- Pi 4 **Model B 4 GB** — not Pi 5, not a 2 GB substitute.
- PSU is the original 5.1 V/3 A USB-C.
- microSD says **A2** on the face (64 GB Extreme Pro / Extreme).
- If buying a bare TSOP: confirm the suffix (4838 vs 38238) and wire the
  supply pin accordingly (5 V vs 3V3) per the note above.
