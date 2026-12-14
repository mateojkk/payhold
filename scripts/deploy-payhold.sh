#!/usr/bin/env bash
# Deploy the Payhold realm to the Gno.land Onyx testnet.
# Usage: ./scripts/deploy-payhold.sh [key-name]
set -euo pipefail

ADDR="g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e"
CHAIN_ID="onyx-1"
REMOTE="${PAYHOLD_RPC:-https://gno.rpc.testnet.cumulo.me}"
KEY_NAME="${1:-kami}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REALM_VERSION="${REALM_VERSION:-v20}"
REALM_PATH="gno.land/r/$ADDR/payhold/$REALM_VERSION"
REALM_DIR="$REPO_ROOT/gno/r/$ADDR/payhold/$REALM_VERSION"

if ! command -v gnokey >/dev/null 2>&1; then
  export PATH="$HOME/.gno/bin:$PATH"
fi
command -v gnokey >/dev/null 2>&1 || { echo "gnokey not found" >&2; exit 1; }

HOME_ARGS=()
if [ -n "${GNOKEY_HOME:-}" ]; then
  HOME_ARGS=(-home "$GNOKEY_HOME")
fi

gquery() { gnokey query "$@" "${HOME_ARGS[@]}" -remote "$REMOTE"; }
gtransact() {
  if [ -n "${GNOKEY_PASSWORD_FILE:-}" ]; then
    cat "$GNOKEY_PASSWORD_FILE" | gnokey "$@" "${HOME_ARGS[@]}" -insecure-password-stdin
  else
    gnokey "$@"
  fi
}

package_status() {
  gquery vm/qpkgmeta_json -data "$1" 2>/dev/null \
    | sed -n 's/^data: //p' \
    | sed -n 's/.*"status":"\([^"]*\)".*/\1/p'
}

echo "Deploying $REALM_PATH"
gtransact maketx addpkg \
  -pkgpath "$REALM_PATH" \
  -pkgdir "$REALM_DIR" \
  -gas-fee 600000ugnot \
  -gas-wanted 300000000 \
  -chainid "$CHAIN_ID" \
  -remote "$REMOTE" \
  "$KEY_NAME"

deadline=$((SECONDS + 600))
while [ "$SECONDS" -lt "$deadline" ]; do
  status="$(package_status "$REALM_PATH")"
  if [ "$status" = "live" ]; then
    echo "$REALM_PATH is live."
    echo "Gallery: https://onyx.testnets.gno.land/r/$ADDR/payhold/$REALM_VERSION"
    exit 0
  fi
  printf '  status: %s; waiting for approval...\n' "${status:-unknown}"
  sleep 5
done
echo "Timed out waiting for approval; check https://gpas.latest.testnets.gno.land" >&2
exit 1
