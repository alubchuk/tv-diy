#!/usr/bin/env bash
# Package the lab app, install and (re)launch it on a device.
# Usage: ./scripts/package-install.sh [device-name]   (default: pi)
# Works against the OSE Pi and, with `ares-config --profile tv`, an LG TV
# in devmode — same .ipk both ways.
set -euo pipefail
cd "$(dirname "$0")/.."

DEVICE="${1:-pi}"
APP_ID=com.tvdiy.lab

[ -f app/icon.png ] || python3 scripts/gen-icon.py

ares-package app -o out
ares-install -d "$DEVICE" out/${APP_ID}_*.ipk
ares-launch -d "$DEVICE" --close "$APP_ID" 2>/dev/null || true
ares-launch -d "$DEVICE" "$APP_ID"
echo "launched $APP_ID on $DEVICE — inspector: ares-inspect -d $DEVICE $APP_ID"
