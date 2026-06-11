# Phase 5 — Controlled experiment catalog

Each experiment: question → setup → knobs → metrics → artifact. All runs
under calibration conditions ([05](05-calibration.md)): pinned clock,
throttle gate, run metadata logged. Where an experiment has a TV-side twin,
run both and diff — the *delta between deltas* is the platform insight.

## L. Launch latency decomposition

**Question:** where does cold app start go — SAM dispatch, WAM process
spawn, first JS, first paint?
**Setup:** `ls-monitor` (timestamped) capturing the
`applicationmanager/launch` call; CDP `Tracing` from attach;
`ares-launch --close` between trials for cold starts.
**Knobs:** cold vs warm WAM; `arm_freq`; app bundle size (pad `app/js/` with
inert payload to model your production bundle).
**Metrics:** t(SAM launch) → t(renderer spawn) → t(first script) →
t(firstPaint) from the trace.
**Artifact:** stacked-bar decomposition per configuration. TV twin: same
app, devmode, same CDP tracing — compare *shares*, not absolute ms.

## S. Streaming under CPU constraint

**Question:** how do hls.js append cost, stall counts, and dropped frames
degrade as CPU budget shrinks?
**Setup:** lab app player screen, fixed test stream, 10-min soak per point.
**Knobs:** `arm_freq` ∈ {accepted-cal, −20%, −40%}; segment duration / ABR
ladder if you control the stream.
**Metrics:** `__lab.stats()` time series (buffer ahead, dropped/total
frames, level switches), long-task count from tracing, `appendBuffer`
durations (wrap via `Runtime.evaluate` instrumentation).
**Artifact:** degradation curves vs clock — your headroom model for the A55
class.

## G. GC during playback

**Question:** do V8 GC pauses correlate with dropped frames / stalls at
TV-class clocks?
**Setup:** player + `disabled-by-default-v8.gc` tracing category; bench
GC-churn kernel running in a `setInterval` as a controllable allocation
load.
**Knobs:** allocation rate; heap size pressure (run after several simulated
channel changes).
**Metrics:** GC pause histogram aligned against dropped-frame timestamps.
**Artifact:** scatter of pause length vs frame drops; the allocation-rate
threshold where playback feels it.

## K. Input → render latency

**Question:** keydown-to-paint latency of focus moves at TV clocks; effect
of held-key autorepeat during long scrolls.
**Setup:** key probe + player tile row; IR remote ([03](03-ir-remote.md));
CDP tracing with `input` category; the probe logs `event.timeStamp`, the
trace gives the following frame's paint.
**Knobs:** `arm_freq`; tile count / DOM weight of the focus row; autorepeat
rate (rc subsystem).
**Metrics:** keydown→commit→paint per press; pile-up behavior under
autorepeat (does the queue drain or compound?).
**Artifact:** latency CDF per configuration. TV twin highly recommended —
this one is very visible to users.

## M. Memory pressure

**Question:** what does the platform do to your app as RAM runs out — and
what does the app see?
**Setup:** boot the `mem-lab` profile (`total_mem=1024`); subscribe:
`luna-send -i luna://com.webos.service.memorymanager/getManagerEvent
'{"subscribe":true}'` (method names vary slightly per release —
`ls-monitor --list` to confirm); grow heap from the app in steps
(`__lab` hook or `Runtime.evaluate`).
**Knobs:** growth rate; foreground vs backgrounded app (launch Home over it).
**Metrics:** memorymanager signal thresholds; renderer RSS
(`smaps_rollup`) vs CDP `JSHeapUsedSize` at each signal; kill/relaunch
behavior (does WAM restart the app? what does `webOSRelaunch` carry?).
**Artifact:** timeline of signals → kill, and the RSS-vs-heap gap curve.
This is the lab twin of TV "app relaunched due to low memory" incidents.

## P. Pipeline dissection & failure injection

**Question:** what exactly travels over `com.webos.media` for
load/play/seek/rate-change, and how does the stack recover from pipeline
death?
**Setup:** `ls-monitor -f com.webos.media` during scripted player actions;
then `kill -9 $(pgrep -f media-pipeline)` mid-playback.
**Metrics:** full Luna call/reply transcript; recovery sequence (does uMS
respawn? what error reaches the `<video>` element / hls.js?); time to
resumed frames.
**Artifact:** annotated control-plane transcript — the Rosetta stone for
interpreting TV-side media logs you *can't* snoop.

## R. Decoder resource contention

**Question:** uMS resource-manager policy when demand exceeds decoder
supply.
**Setup:** lab app playing; launch a second media consumer (second install
of the app under a different id, or the OSE browser playing video).
**Metrics:** grant/deny/eviction calls on the bus; which pipeline dies; the
error surfaced to the losing app.
**Artifact:** policy notes — informs how defensively your production app
should treat decoder loss events.

## D. Decode path observation

**Question:** confirm where decode happens and what it costs.
**Setup:** during playback inspect `/dev/video10` usage
(`v4l2-ctl --list-devices`, kernel log), per-process CPU
(`top -H`: renderer vs `g-media-pipeline`); optionally stop LSM
(`systemctl stop surface-manager`) and reproduce the pipeline with
`gst-launch-1.0 ... v4l2h264dec ! kmssink` on the bare console for a
no-compositor baseline.
**Metrics:** CPU split renderer/pipeline/kernel; decode FPS headroom by
resolution (720p/1080p H.264).
**Artifact:** decode-cost table; documents the accepted scan-out delta
explicitly. (Stick to H.264 here — it's the Pi's hardware-decode format and
your TV-realistic codec; HEVC/AV1 on the Pi would be software paths under
this GStreamer stack and would mislead.)

## Run discipline (all experiments)

- One variable per series; 5 reps minimum for anything you'll quote.
- Metadata per run: `{date, image_version, arm_freq, governor, throttled,
  temp_start, temp_end, app_commit, stream_url, experiment_id}`.
- Pristine-image restore (Phase 0 snapshot) after destructive series
  (M, P) before trusting new numbers.
