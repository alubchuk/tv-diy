#!/bin/sh
# Run ON the Pi before every perf/calibration session (docs/05).
# Pins the cpufreq governor to 'performance' (CPU sits at arm_freq from
# config.txt) and prints the clock/thermal/throttle state to log into run
# metadata. Re-run the script after a session: get_throttled must still be 0x0
# or the runs in between are invalid.
#
# To persist across boots, install as a oneshot systemd unit:
#   [Unit]
#   Description=Pin cpufreq governor for perf runs
#   [Service]
#   Type=oneshot
#   ExecStart=/home/root/pin-perf.sh
#   [Install]
#   WantedBy=multi-user.target

set -e

for p in /sys/devices/system/cpu/cpufreq/policy*; do
  [ -e "$p/scaling_governor" ] && echo performance > "$p/scaling_governor"
done
sleep 1

echo "governor : $(cat /sys/devices/system/cpu/cpufreq/policy0/scaling_governor)"
echo "scaling  : $(cat /sys/devices/system/cpu/cpufreq/policy0/scaling_cur_freq) kHz"

if command -v vcgencmd >/dev/null 2>&1; then
  echo "fw clock : $(vcgencmd measure_clock arm)"
  echo "temp     : $(vcgencmd measure_temp)"
  echo "throttled: $(vcgencmd get_throttled)   # MUST be 0x0"
else
  t=$(cat /sys/class/thermal/thermal_zone0/temp 2>/dev/null || echo n/a)
  echo "temp     : ${t} (millideg C; vcgencmd not present on this image)"
fi
