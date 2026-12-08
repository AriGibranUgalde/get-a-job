#!/bin/sh
set -eu

app="${APP_DIR:-/opt/get-a-job}"
sha="${SSH_ORIGINAL_COMMAND:-${1:-}}"

case "$sha" in
  "" | *[!0-9a-f]*) echo "commit no válido" >&2; exit 2 ;;
esac
[ "${#sha}" -eq 40 ] || { echo "commit no válido" >&2; exit 2; }

mkdir "$app/deploy.lock" 2>/dev/null || { echo "ya hay una publicación en curso" >&2; exit 3; }
trap 'rmdir "$app/deploy.lock"' EXIT
trap 'exit 1' HUP INT TERM

git -C "$app/src" fetch --quiet origin main
if [ "$(git -C "$app/src" rev-parse origin/main)" != "$sha" ]; then
  echo "hay una versión más nueva; no se publica esta"
  exit 0
fi

previous="$(readlink "$app/current" || true)"
git -C "$app/src" checkout --quiet --force "$sha"
sh "$app/src/deploy/release.sh"
sudo -n /usr/bin/systemctl restart get-a-job

if ! curl --fail --silent --show-error --output /dev/null --retry 30 --retry-delay 2 --retry-all-errors http://127.0.0.1:3000; then
  if [ -n "$previous" ]; then
    ln -sfn "$previous" "$app/current"
    sudo -n /usr/bin/systemctl restart get-a-job
  fi
  echo "la versión nueva no respondió; se restauró la anterior" >&2
  exit 1
fi

ls -1d "$app"/releases/2* 2>/dev/null | sort -r | tail -n +4 | while read -r old; do rm -rf "$old"; done
echo "publicado $sha"
