#!/usr/bin/env bash
# scripts/install-release.sh: install a gate tool from its pinned GitHub
# release into ~/.local/bin, for a host without Go (a fresh Mac or Windows).
# .claude/hooks/cloud-setup.sh calls it where `go install` cannot run; the
# cloud sandbox has Go and refuses release downloads, so it never gets here.
#
#   scripts/install-release.sh <actionlint|gitleaks> <version>
#
# ~/.local/bin is also uv's tool directory, so a tool lands on PATH wherever
# uv's tools (zizmor, prek) already are, Windows included.
# exit: 0 installed · 1 an unsupported OS or architecture, or a checksum
#       mismatch · 2 usage · a failed curl, tar or unzip exits with its own code
set -euo pipefail

tool=${1:-} version=${2:-}
[ -n "$version" ] || tool=
case $tool in
  actionlint) repo=rhysd/actionlint amd64=amd64 ;;
  gitleaks) repo=gitleaks/gitleaks amd64=x64 ;;
  *) echo "usage: $0 <actionlint|gitleaks> <version>" >&2; exit 2 ;;
esac

case $(uname -s) in
  Linux) os=linux ext=tar.gz ;;
  Darwin) os=darwin ext=tar.gz ;;
  MINGW* | MSYS* | CYGWIN*) os=windows ext=zip ;;
  *) echo "$tool: unsupported OS $(uname -s)" >&2; exit 1 ;;
esac
case $(uname -m) in
  x86_64 | amd64) arch=$amd64 ;;
  arm64 | aarch64) arch=arm64 ;;
  *) echo "$tool: unsupported architecture $(uname -m)" >&2; exit 1 ;;
esac

asset=${tool}_${version}_${os}_${arch}.$ext
base=https://github.com/$repo/releases/download/v$version
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

curl -fsSL -o "$tmp/$asset" "$base/$asset"
curl -fsSL -o "$tmp/checksums.txt" "$base/${tool}_${version}_checksums.txt"
want=$(awk -v a="$asset" '$2 == a { print $1 }' "$tmp/checksums.txt")
if command -v sha256sum >/dev/null; then
  got=$(sha256sum "$tmp/$asset" | awk '{ print $1 }')
else
  got=$(shasum -a 256 "$tmp/$asset" | awk '{ print $1 }')
fi
[ -n "$want" ] && [ "$want" = "$got" ] \
  || { echo "$tool: $asset checksum mismatch (want '$want', got '$got')" >&2; exit 1; }

if [ "$ext" = zip ]; then
  unzip -oq "$tmp/$asset" -d "$tmp/out"
else
  mkdir "$tmp/out" && tar -xzf "$tmp/$asset" -C "$tmp/out"
fi
bin=$tool
[ "$os" = windows ] && bin=$tool.exe
mkdir -p "$HOME/.local/bin"
install -m 755 "$tmp/out/$bin" "$HOME/.local/bin/$bin"
case ":$PATH:" in
  *":$HOME/.local/bin:"*) ;;
  *) echo "$tool: installed to ~/.local/bin, which is not on PATH; \`uv tool update-shell\` adds it" >&2 ;;
esac
