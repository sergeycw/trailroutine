#!/bin/sh
# Waits until production serves the build that the deploy published: sh scripts/prod-wait.sh assets/index-<hash>.js
# In the first tens of seconds after a publication Pages answers with the previous version, or 500 on the static files
# and in the functions (AGENTS.md, «Подвохи клона»). A fixed pause is too long for most deploys and too short for some.
# The answers can go back to the old version for a moment, so one good round is not sufficient. Only reads.
set -u

SITE=${SITE:-https://trailroutine.com}
OLD_SITE=${OLD_SITE:-https://nakarte-routing.pages.dev}
WAIT_LIMIT=${WAIT_LIMIT:-180}
ROUNDS=3
PAUSE=3

asset=${1:?usage: prod-wait.sh assets/index-<hash>.js}

serves_asset() {
    curl -sS --max-time 10 "$1/" 2>&1 | grep -qF "$asset"
}

# a Pages Function: it can answer 500 while the static files are already new
serves_engine() {
    [ "$(curl -sS --max-time 10 -r 0-0 -o /dev/null -w '%{http_code}' "$SITE/brouter-wasm/lib/brouter.jar" 2>/dev/null)" = 206 ]
}

start=$(date +%s)
good=0
while :; do
    if ! serves_asset "$SITE"; then
        state="$SITE does not serve $asset"
    elif ! serves_asset "$OLD_SITE"; then
        state="$OLD_SITE does not serve $asset"
    elif ! serves_engine; then
        state="$SITE does not serve the engine jar"
    else
        state=ok
    fi
    waited=$(($(date +%s) - start))
    echo "$waited s: $state"
    if [ "$state" = ok ]; then good=$((good + 1)); else good=0; fi
    if [ "$good" -ge "$ROUNDS" ]; then exit 0; fi
    if [ "$waited" -ge "$WAIT_LIMIT" ]; then
        echo "FAIL  the new version is not in production after $waited s: $state" >&2
        exit 1
    fi
    sleep "$PAUSE"
done
