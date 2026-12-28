#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
[ "$(uname -s)" = Linux ] && [ "$(id -u)" != 0 ] || { echo "Run this on Debian as a regular user, without sudo."; exit 1; }
case "$(uname -m)" in
 x86_64) export VX_ARCH=x64;;
 aarch64) export VX_ARCH=arm64;;
 *) echo "VI:MP needs x64 or ARM64."; exit 1;;
esac
packages='nftables python3 mono-runtime libmono-system-web-extensions4.0-cil libmono-system-net-http4.0-cil libmono-system-io-compression4.0-cil libmono-system-security4.0-cil ca-certificates-mono ca-certificates curl openssl'
missing=''
for pkg in $packages; do
 if ! dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null | grep -q 'install ok installed'; then missing="$missing $pkg"; fi
done
if [ -n "$missing" ]; then
 echo "VxAdmin needs these Debian packages:$missing"
 if ! command -v sudo >/dev/null; then echo "Ask an administrator to run: apt install$missing"; exit 1; fi
 printf 'Install required packages with sudo? [Y/n] '
 read -r answer
 case "$answer" in n|N|no|No) exit 1;; esac
 sudo apt-get update
 sudo apt-get install --no-install-recommends -y $missing
fi
cd 'VxAdmin Files'
exec python3 supervisor.py
