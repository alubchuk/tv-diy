# Phase 0 — Flash and first boot

## Download (verified 2026-06-11)

```sh
curl -LO https://github.com/webosose/build-webos/releases/download/v2.28.0/webos-ose-2-28-0-raspberrypi4-64-devel.tar.bz2
tar xjf webos-ose-2-28-0-raspberrypi4-64-devel.tar.bz2
ls *.wic   # expect webos-image-devel-raspberrypi4-64.rootfs.wic (Yocto naming)
```

The `-devel` variant is the one we want: it adds SSH and on-device dev tools
on top of the normal image. 658 MB compressed; the extracted `.wic` is
several GB.

## Flash

Any of:

```sh
# Linux/macOS — /dev/sdX is the whole card, not a partition
sudo dd if=webos-image-devel-raspberrypi4-64.rootfs.wic of=/dev/sdX bs=4M conv=fsync status=progress
```

or Raspberry Pi Imager → "Use custom" → pick the `.wic`. Use the A2 card from
the BOM (32 GB; 16 GB is the practical floor, and a second card for an A/B
spare is cheap insurance since we will be editing `config.txt` aggressively).

## First boot

1. micro-HDMI cable in **HDMI0** (the port next to USB-C), Ethernet in, then
   power. First boot is slow (filesystem resize + first-run init); subsequent
   boots are much faster.
2. You land on the OSE Home/launcher (Enact-based). A USB keyboard + mouse is
   the no-friction way to drive it before the IR remote exists; arrows +
   Enter navigate.
3. Find the IP: Settings app → Network, or from your router, or
   `nmap -sn <your-subnet>`. Ethernet is strongly preferred over Wi-Fi for
   every perf phase (one less variance source).

## SSH in

```sh
ssh root@<PI_IP>     # devel image: user root, empty password — just press Enter
```

(If a build refuses empty-password login, attach the USB-UART serial console
— wiring in [03-ir-remote.md](03-ir-remote.md#serial-console) — and set one
with `passwd`.)

## Sanity checks

```sh
cat /etc/os-release                      # expect webOS OSE 2.28.0
uname -a                                 # aarch64, Yocto scarthgap kernel
pgrep -fal 'sam|WebAppMgr|surface-manager|umediaserver'
ls-monitor --list | head -40             # Luna bus is alive
```

## Exit criteria

- Home screen renders on HDMI.
- `ssh root@<PI_IP>` works.
- The four core processes above are running.

Then snapshot: `dd` the card back to an image file on your host (or just
keep the pristine `.wic`). You want a known-good restore point before Phase 2
starts editing the boot partition.
