#!/usr/bin/env bash
set -euo pipefail

id="felix-ci-$$"
backend=${1:-felix-backend:test}
web=${2:-felix-web:test}
password=$(openssl rand -hex 20)
admin="postgresql://felix_migrator:$password@postgres:5432/crm"
runtime="postgresql://felix_runtime:$(openssl rand -hex 20)@postgres:5432/crm"

cleanup() {
  for name in web worker api postgres; do
    docker rm -fv "$id-$name" >/dev/null 2>&1 || true
  done
  docker network rm "$id" >/dev/null
}
docker network create "$id" >/dev/null
trap cleanup EXIT
docker run -d --name "$id-postgres" --network "$id" --network-alias postgres \
  -e POSTGRES_PASSWORD="$(openssl rand -hex 20)" postgres:17 >/dev/null
db() { docker exec -i "$id-postgres" psql -X -v ON_ERROR_STOP=1 -U postgres "$@"; }
for n in {1..60}; do
  docker exec "$id-postgres" pg_isready -U postgres -h 127.0.0.1 >/dev/null && break
  sleep 1
done
db <<SQL
CREATE ROLE felix_migrator WITH LOGIN CREATEDB CREATEROLE PASSWORD '$password';
CREATE DATABASE crm OWNER felix_migrator;
SQL

for n in 1 2; do
  docker run --rm --network "$id" -e DATABASE_URL="$admin" -e RUNTIME_DATABASE_URL="$runtime" \
    "$backend" npm run deploy:db --workspace @crm/api
done
test "$(db -d crm -Atc "select string_agg(code,',' order by code) from crm.roles")" = ADMIN,MEMBER
test "$(db -d crm -Atc "select count(*) from crm.customers")" = 0
test "$(db -d crm -Atc "select count(*) from crm.users")" = 0
test "$(db -d crm -Atc "select rolcreaterole or rolcreatedb or rolbypassrls or rolsuper from pg_roles where rolname = 'felix_runtime'")" = f
docker run --rm --network "$id" -e DATABASE_URL="$admin" "$backend" \
  node node_modules/.bin/felix user create --email smoke@example.invalid --role ADMIN
docker run --rm --network "$id" --tmpfs /app/apps/web:uid=1000,gid=1000 -e DATABASE_URL="$runtime" \
  "$backend" sh -ec 'node node_modules/.bin/felix export-schema
    for field in allCustomers createCustomer createInvoice approveInvoice invoiceStats; do
      grep -q "  $field(" apps/web/schema.graphql
    done'
docker run -d --name "$id-api" --network "$id" -e DATABASE_URL="$runtime" \
  -e APP_ORIGIN=https://crm.example.invalid -e IDP_ISSUER=https://idp.example.invalid \
  -e IDP_CLIENT_ID=smoke -e IDP_CLIENT_SECRET=test -e SESSION_SECRET="$(openssl rand -hex 32)" "$backend" >/dev/null
docker run -d --name "$id-web" --network "container:$id-api" "$web" >/dev/null
docker run -d --name "$id-worker" --network "$id" -e DATABASE_URL="$runtime" \
  "$backend" node node_modules/.bin/felix worker >/dev/null
for n in {1..60}; do
  for name in api web worker; do
    if [ "$(docker inspect --format '{{.State.Running}}' "$id-$name")" != true ]; then
      docker logs "$id-$name"
      exit 1
    fi
  done
  if docker logs "$id-worker" 2>&1 | grep -q 'crm-worker ready' &&
     docker exec "$id-web" wget -qO- http://127.0.0.1:8080/auth/me 2>/dev/null | grep -qx 'null'; then
    break
  fi
  sleep 1
done
for name in api web worker; do
  docker logs "$id-$name" 2>&1 | tail -25
  test "$(docker inspect --format '{{.State.Running}}' "$id-$name")" = true
done
docker logs "$id-worker" 2>&1 | grep 'crm-worker ready'
docker exec -i "$id-api" node --input-type=module <<'JS'
import assert from "node:assert/strict";
import {Client} from "pg";
const db = new Client({connectionString:process.env.DATABASE_URL});
await db.connect();
await db.query("set role app_user");
assert.equal((await db.query("select * from crm.customers")).rowCount, 0);
await assert.rejects(db.query("select * from crm.users"), {code:"42501"});
await db.end();
const site = "http://127.0.0.1:8080";
assert.match(await (await fetch(site+"/invoices")).text(), /<div id="root"/);
assert.equal(await (await fetch(site+"/auth/me")).text(), "null");
const login = await fetch(site+"/auth/login",{redirect:"manual"});
assert.equal(login.status,302);
assert.equal(new URL(login.headers.get("location")).searchParams.get("redirect_uri"),process.env.APP_ORIGIN+"/auth/callback");
const query = await fetch(site+"/graphql", {method:"POST",headers:{origin:process.env.APP_ORIGIN,"content-type":"application/json"},body:'{"query":"{__typename}"}'});
assert.equal(query.status,401);
console.log("Verified proxy, authentication, GraphQL and database roles.");
JS
