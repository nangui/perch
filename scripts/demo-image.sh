#!/usr/bin/env bash
# Starts the demo's image, reads what a visitor reads first, and stops it.
#
#     DATABASE_URL=postgresql://... bash scripts/demo-image.sh perch-demo
#
# The database is reached from inside the container, so one on this machine is
# `host.docker.internal` rather than `localhost`. Give it one of its own: the
# demo empties its tables when it starts.
set -euo pipefail

image=$1
port=${PORT:-3000}
name=perch-demo-check-$$

docker run -d --name "$name" -p "$port:3000" -e DATABASE_URL \
  --add-host host.docker.internal:host-gateway "$image" >/dev/null

# Said on a failure only, and before the container goes: why it did not answer
# is written there and nowhere else.
finish() {
  status=$?
  if [ "$status" -ne 0 ]; then docker logs "$name" || true; fi
  docker rm -f "$name" >/dev/null
  exit "$status"
}
trap finish EXIT

site=http://localhost:$port
for _ in $(seq 60); do
  if curl -fsS -o /dev/null "$site/admin" 2>/dev/null; then break; fi
  # One that has already given up will not answer later.
  [ "$(docker inspect -f '{{.State.Running}}' "$name")" = true ] || break
  sleep 1
done

# The bare address, followed all the way to a page.
landed=$(curl -fsSL -o /dev/null -w '%{url_effective}' "$site/")
[[ $landed == "$site"/admin* ]] || { echo "/ led to $landed"; exit 1; }

# A page is drawn whether or not its rows arrive, so the rows are asked for too.
rows=$(curl -fsS "$site/admin/api/sightings/records")
[[ $rows == *'"certainty"'* ]] \
  || { echo "the table of sightings came back without a sighting"; exit 1; }

# A host stops a container with a signal, and kills the one that ignores it.
docker stop -t 10 "$name" >/dev/null
code=$(docker inspect -f '{{.State.ExitCode}}' "$name")
[ "$code" = 0 ] || { echo "stopped with $code"; exit 1; }

echo "$image starts, answers and stops"
