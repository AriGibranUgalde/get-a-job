#!/bin/sh
set -eu

for name in COOLIFY_TOKEN COOLIFY_SSH_KEY COOLIFY_HOST COOLIFY_KNOWN_HOSTS COOLIFY_APP_UUID COOLIFY_SITE_URL; do
  eval "value=\${$name:-}"
  if [ -z "$value" ]; then
    printf '::warning::Falta %s; no se publicó en Coolify\n' "$name"
    exit 0
  fi
done

fail() {
  printf '::error::%s\n' "$1"
  exit 1
}

plain_id() {
  case "$1" in
    '' | *[!A-Za-z0-9_-]*) return 1 ;;
  esac
}

plain_id "$COOLIFY_APP_UUID" || fail "COOLIFY_APP_UUID no es un UUID de Coolify"
[ -n "${GITHUB_SHA:-}" ] || fail "Falta GITHUB_SHA; no se sabe qué commit se probó"
token=$(printf '%s' "$COOLIFY_TOKEN" | tr -d '\r\n')

dir=$(mktemp -d)
tunnel=
close() {
  if [ -n "$tunnel" ]; then
    ssh -F /dev/null -S "$dir/ctl" -O exit "coolify-tunnel@$COOLIFY_HOST" 2>/dev/null || true
  fi
  rm -rf "$dir"
}
trap close EXIT
trap 'exit 1' HUP INT TERM

(umask 077 && printf '%s\n' "$COOLIFY_SSH_KEY" > "$dir/key")
printf '%s\n' "$COOLIFY_KNOWN_HOSTS" > "$dir/known_hosts"

ssh -F /dev/null -f -N -M -S "$dir/ctl" -i "$dir/key" \
  -o IdentitiesOnly=yes -o BatchMode=yes \
  -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$dir/known_hosts" -o GlobalKnownHostsFile=/dev/null \
  -o ExitOnForwardFailure=yes -o ConnectTimeout=15 -o ServerAliveInterval=30 \
  -L 127.0.0.1:18000:127.0.0.1:8000 "coolify-tunnel@$COOLIFY_HOST" || fail "No se pudo abrir el túnel SSH"
tunnel=1

api() {
  printf 'header = "Authorization: Bearer %s"\n' "$token" |
    curl --config - --noproxy '*' --fail --silent --show-error --max-time 30 \
      --header 'Accept: application/json' "$@"
}

field() {
  node -e 'const value = process.argv[1].split(".").reduce((o, k) => o?.[k], JSON.parse(require("fs").readFileSync(0, "utf8"))); process.stdout.write(typeof value === "string" ? value : "")' "$1" 2>/dev/null
}

head=$(GIT_TERMINAL_PROMPT=0 git ls-remote --exit-code origin refs/heads/main) && [ -n "$head" ] ||
  fail "No se pudo consultar main en origin; no se publicó"
if [ "${head%%[[:space:]]*}" != "$GITHUB_SHA" ]; then
  printf '::warning::main ya no es el commit probado (%s); no se publicó\n' "$GITHUB_SHA"
  exit 0
fi

response=$(api --request POST "http://127.0.0.1:18000/api/v1/deploy?uuid=$COOLIFY_APP_UUID") ||
  fail "Coolify rechazó la solicitud de publicación"
deployment=$(printf '%s' "$response" | field deployments.0.deployment_uuid) || deployment=
plain_id "$deployment" || fail "Coolify no creó la publicación; revisa el UUID y los permisos del token"
printf 'Publicación %s en cola\n' "$deployment"

attempts=0
errors=0
while :; do
  status=
  if response=$(api "http://127.0.0.1:18000/api/v1/deployments/$deployment"); then
    status=$(printf '%s' "$response" | field status) || status=
  fi
  case "$status" in
    finished) break ;;
    queued | in_progress) errors=0 ;;
    '')
      errors=$((errors + 1))
      [ "$errors" -lt 5 ] || fail "No se pudo consultar la publicación $deployment"
      ;;
    *) fail "La publicación $deployment terminó con estado $status" ;;
  esac
  attempts=$((attempts + 1))
  [ "$attempts" -lt 180 ] || fail "La publicación $deployment no terminó a tiempo"
  sleep 10
done

curl --fail --silent --show-error --output /dev/null --max-time 30 \
  --retry 10 --retry-delay 3 --retry-all-errors "$COOLIFY_SITE_URL" ||
  fail "La publicación terminó, pero el sitio no responde"
printf 'Publicación %s terminada y el sitio responde\n' "$deployment"
