#!/usr/bin/env bash
# Builds src/streampi/bt/bluetoothd (ARM64) from the official BlueZ source.
#
#   bash tools/build-bluez.sh
#
# On a Raspberry Pi with Raspberry Pi OS trixie, install these first:
#   sudo apt install build-essential git autoconf automake libtool pkg-config \
#        libglib2.0-dev libdbus-1-dev
# On a PC, install gcc-aarch64-linux-gnu and set SYSROOT to a folder with the ARM64 versions of
# those libraries. BLUEZ_GIT can name a local clone.
#
# Only what playing music to a speaker needs is built. AVRCP (remote control) is left out on
# purpose: it is where many of BlueZ's flaws were, and it reads data from any connected device.
set -euo pipefail
version=5.88
commit=34b6f8e0e998728ce9e8e64e280d9d390c511804     # what tag 5.88 points to

repo=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
git clone -q -c advice.detachedHead=false --branch "$version" --depth 1 "${BLUEZ_GIT:-https://github.com/bluez/bluez}" "$work/bluez"
cd "$work/bluez"
[[ $(git rev-parse HEAD) == "$commit" ]] || { echo "tag $version is not the expected commit; stopping" >&2; exit 1; }

cross=()
if [[ $(uname -m) != aarch64 ]]; then
    : "${SYSROOT:?set SYSROOT to a folder with ARM64 libraries}"
    lib=$SYSROOT/usr/lib/aarch64-linux-gnu
    cross=(--host=aarch64-linux-gnu)
    export CC="aarch64-linux-gnu-gcc --sysroot=$SYSROOT" STRIP=aarch64-linux-gnu-strip
    export PKG_CONFIG_LIBDIR=$lib/pkgconfig:$SYSROOT/usr/share/pkgconfig PKG_CONFIG_SYSROOT_DIR=$SYSROOT
    export LDFLAGS="-Wl,-rpath-link,$lib -L$lib"
fi
export CFLAGS="-O2 -g0 -fPIE -fstack-protector-strong -fstack-clash-protection -D_FORTIFY_SOURCE=2 -mbranch-protection=standard -ffile-prefix-map=$work=."
export LDFLAGS="${LDFLAGS:-} -pie -Wl,-z,relro,-z,now -Wl,--as-needed -Wl,--build-id=none"

# hfp (hands-free) stays in because 5.88 does not link without it; the service turns it off with -P
off=()
for part in avrcp network hid hog bap bass mcp ccp vcp micp csip tmap gmap asha tools monitor udev \
    cups mesh midi obex client systemd datafiles manpages test testing experimental deprecated \
    sixaxis hid2hci nfc; do
    off+=("--disable-$part")
done
autoreconf -fi >/dev/null 2>&1
./configure -q "${cross[@]}" --prefix=/usr --sysconfdir=/etc --localstatedir=/var --enable-library=no "${off[@]}"
make -s src/builtin.h >/dev/null
make -s -j"$(nproc)" src/bluetoothd
"${STRIP:-strip}" -o "$repo/src/streampi/bt/bluetoothd" src/bluetoothd
chmod 755 "$repo/src/streampi/bt/bluetoothd"
cp COPYING "$repo/src/streampi/bt/licenses/bluez.txt"
cp COPYING.LIB "$repo/src/streampi/bt/licenses/bluez-lgpl.txt"
echo "BlueZ $version: $(sha256sum "$repo/src/streampi/bt/bluetoothd")"
