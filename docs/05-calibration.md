# Phase 4 — Calibrate the Pi against the LG TV (A72 → A55-class budgets)

Goal: pick one `arm_freq` at which the Pi's JS throughput matches the TV's
quad-A55 (RTD2875), then **freeze** that configuration so every later run is
comparable. The Pi 4's A72 is out-of-order with a fat L2; the TV's A55 is
in-order — clock matching makes the *composite* throughput equal, not the
microarchitecture. The procedure below also extracts the residual so you
know exactly how to discount per-kernel numbers.

## The instrument

Screen `3` of the lab app (`app/js/bench.js`): six fixed-work kernels —
integer mix, float math (mul/add/sqrt only — no transcendentals, they're
libm/V8-version-sensitive), string ops + regex, comparator sort, JSON
round-trip, and a GC-churn kernel with a pinned live set. Seeded xorshift
PRNG, fixed iteration counts, 5 reps, median per kernel.

Output: an on-screen table and a `BENCH_RESULT {json}` console line per run
(`benchVersion`, UA, per-kernel medians in ms, all reps, composite =
geometric mean of per-kernel throughput). Scrape it over CDP
(`Runtime.consoleAPICalled`) — see [04-cdp-profiling.md](04-cdp-profiling.md).

**The same .ipk runs on both devices.** Engine caveat: OSE 2.28's runtime is
Chromium-120-lineage; your TV's is whatever its webOS version shipped
(Chromium 87/94/108 era for recent RTD2875 sets — record
`navigator.userAgent` from the bench output). The kernels avoid the most
version-sensitive constructs, but a V8 generation gap is still folded into
the match. That's acceptable: you're calibrating a *budget proxy*, not
emulating silicon. If you want one engine-independent cross-check, compare
your production app's TTI on both devices at the chosen clock.

## Conditions (both devices, every run)

- Pi: active cooling (BOM case), Ethernet, freshly booted, lab app only.
- TV: out of standby for ≥10 min (warm), no other app running.
- Bench screen is static during runs (no video, no animation).
- 5 reps per data point; use medians; rerun any point with >5% spread.

## Pi-side clock control

1. `config.txt` (snippets in
   [tools/pi/config-snippets.txt](../tools/pi/config-snippets.txt)):

   ```
   arm_boost=0        # Pi 4 firmware otherwise boosts 1.5 → 1.8 GHz
   arm_freq=700       # starting guess, iterated below
   ```

2. After boot, pin the governor and verify, via
   [tools/pi/pin-perf.sh](../tools/pi/pin-perf.sh):

   ```sh
   scp tools/pi/pin-perf.sh root@<PI_IP>: && ssh root@<PI_IP> ./pin-perf.sh
   ```

   With the `performance` governor, the CPU sits at `arm_freq` constantly —
   one knob, firmware-capped, governor-pinned.

3. **Throttle gate:** `vcgencmd get_throttled` must read `0x0` immediately
   before *and* after every run, and SoC temp < 60 °C before starting.
   Non-zero → the run is invalid, fix cooling first. `pin-perf.sh` prints
   all three; log them into run metadata.

## Procedure

1. **TV reference:** run the bench 5× on the TV, take per-kernel medians and
   the composite `C_tv`. Repeat the whole set once after 30 min of soak; if
   the two composites differ >5%, the TV is throttling or backgrounding —
   investigate before proceeding.
2. **Pi at F=700 MHz:** flash `arm_freq=700`, reboot, `pin-perf.sh`, run
   bench 5×, get `C_pi(F)`.
3. **Iterate:** JS throughput scales close to linearly with clock here, so
   `F_next = F × C_tv / C_pi(F)`, rounded to 50 MHz (stay within 600–1500;
   below 600 the fabric/memory ratios distort). One or two iterations
   normally lands within the target.
4. **Accept** when `|C_pi − C_tv| / C_tv ≤ 5%`.
5. **Record the residual vector:** per-kernel ratio Pi/TV at the accepted
   clock. Expect compute kernels ≈ 1.0 while sort/GC/string lean in the
   Pi's favor (out-of-order core, bigger caches, LPDDR4). Commit this table
   to the repo — it's the correction lens for reading every future Pi
   number, and kernel-level drift later signals an environment change.
6. **Freeze:** write the final `arm_freq` into `config.txt`, keep
   `pin-perf.sh` in every session preamble (or install its systemd unit),
   and tag profiling artifacts with `{arm_freq, governor, throttled,
   temp_start, temp_end, benchVersion, ua}`.

Expected landing zone: a quad-A55 at 1.1–1.4 GHz typically matches an A72 in
the 600–850 MHz range on mixed JS — but let the bench decide, that's what
it's for.

## Memory realism (separate profile — don't mix with CPU calibration)

The TV has ~1–1.5 GB with a big chunk reserved; the Pi has 4 GB. For
memory-pressure experiments add `total_mem=1024` to `config.txt` (limits the
SoC's visible RAM). Keep **two boot profiles** — `cpu-cal` (clock pinned,
full RAM) and `mem-lab` (clock pinned + `total_mem=1024`) — and change one
variable at a time. Memory-manager behavior under pressure is an experiment
([06](06-experiments.md#m-memory-pressure)), not part of the clock match.

## Re-calibration triggers

Firmware/EEPROM update, OSE image change (engine version!), `benchVersion`
bump, cooling change, or a kernel residual drifting >10% from the recorded
vector.
