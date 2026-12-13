#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
docker compose up -d mongodb neo4j
docker compose build backend

# Wait for the authenticated MongoDB server. During first initialization the
# temporary mongod process may answer pings before initialization is complete.
docker compose exec -T mongodb sh -ec '
    for attempt in $(seq 1 30); do
        if mongosh --quiet --authenticationDatabase admin --username "$MONGO_INITDB_ROOT_USERNAME" \
            --password "$MONGO_INITDB_ROOT_PASSWORD" --eval "db.runCommand({hello: 1}).isWritablePrimary" \
            2>/dev/null | grep -qx true; then
            exit 0
        fi
        sleep 2
    done
    echo "MongoDB did not become ready with the configured credentials." >&2
    exit 1
'

for script in schemas indexes; do
    docker compose exec -T mongodb sh -ec '
        exec mongosh --quiet --authenticationDatabase admin --username "$MONGO_INITDB_ROOT_USERNAME" \
            --password "$MONGO_INITDB_ROOT_PASSWORD" --file /dev/stdin
    ' < "database/mongodb/$script.js"
done

docker compose run --rm --no-deps backend python -m scripts.bootstrap

docker compose exec -T mongodb sh -ec '
    exec mongosh --quiet --authenticationDatabase admin --username "$MONGO_INITDB_ROOT_USERNAME" \
        --password "$MONGO_INITDB_ROOT_PASSWORD" --file /dev/stdin
' < database/mongodb/benchmark.js
