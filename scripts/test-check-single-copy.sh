#!/usr/bin/env bash
# Tests scripts/check-single-copy.sh with small lockfiles.
# Two base fixtures hold every checked package once:
#   layout-nested.json  - web tree at the root, API tree under apps/api/node_modules/
#   layout-hoisted.json - both trees hoisted to the root node_modules/
# Each case below changes one base fixture with a jq filter and runs the check on the result.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
script="$here/check-single-copy.sh"
fixtures="$here/fixtures/single-copy"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0

# report name expected-exit status output [text...]: every text must be in the output.
report() {
  local name="$1" expected="$2" status="$3" out="$4" text
  shift 4
  if [ "$status" -ne "$expected" ]; then
    echo "FAIL $name (expected exit $expected, got $status): $out"
    fail=1
    return
  fi
  for text in "$@"; do
    case "$out" in
      *"$text"*) ;;
      *)
        echo "FAIL $name (output does not name '$text'): $out"
        fail=1
        return
        ;;
    esac
  done
  echo "ok   $name"
}

# check name expected-exit base-fixture jq-filter [text...]
check() {
  local name="$1" expected="$2" base="$3" filter="$4" lock out status
  shift 4
  lock="$tmp/lock.json"
  jq "$filter" "$fixtures/$base" >"$lock"
  out="$("$script" "$lock" 2>&1)"
  status=$?
  report "$name" "$expected" "$status" "$out" "$@"
}

# check_file name expected-exit path [text...]: runs the check on a path as it is.
check_file() {
  local name="$1" expected="$2" path="$3" out status
  shift 3
  out="$("$script" "$path" 2>&1)"
  status=$?
  report "$name" "$expected" "$status" "$out" "$@"
}

P='.packages'

check "all single, nested layout" 0 layout-nested.json '.'
check "all single, hoisted layout" 0 layout-hoisted.json '.'

check "web react at root and nested under a web dependency" 1 layout-nested.json \
  "$P[\"apps/web\"].dependencies.x = \"^1.0.0\"
   | $P[\"node_modules/x\"] = {version: \"1.0.0\", dependencies: {react: \"^18.0.0\"}}
   | $P[\"node_modules/x/node_modules/react\"] = {version: \"18.3.1\"}" \
  "node_modules/react" "node_modules/x/node_modules/react"

check "@nestjs/common twice in the API tree, same version" 1 layout-nested.json \
  "$P[\"apps/api\"].dependencies.y = \"^1.0.0\"
   | $P[\"apps/api/node_modules/y\"] = {version: \"1.0.0\", dependencies: {\"@nestjs/common\": \"^11.0.0\"}}
   | $P[\"apps/api/node_modules/y/node_modules/@nestjs/common\"] = {version: \"11.1.3\"}" \
  "apps/api/node_modules/@nestjs/common" "apps/api/node_modules/y/node_modules/@nestjs/common"

check "@nestjs/common twice in the API tree, hoisted layout" 1 layout-hoisted.json \
  "$P[\"apps/api\"].dependencies.y = \"^1.0.0\"
   | $P[\"node_modules/y\"] = {version: \"1.0.0\", dependencies: {\"@nestjs/common\": \"^11.0.0\"}}
   | $P[\"node_modules/y/node_modules/@nestjs/common\"] = {version: \"11.1.3\"}" \
  "node_modules/@nestjs/common" "node_modules/y/node_modules/@nestjs/common"

check "API-own react next to the root react" 0 layout-nested.json \
  "$P[\"apps/api\"].dependencies.resend = \"^4.0.0\"
   | $P[\"apps/api/node_modules/resend\"] = {version: \"4.0.0\", dependencies: {\"@react-email/render\": \"1.0.0\"}}
   | $P[\"apps/api/node_modules/@react-email/render\"] = {version: \"1.0.0\", peerDependencies: {react: \"^19.0.0\", \"react-dom\": \"^19.0.0\"}}
   | $P[\"apps/api/node_modules/react\"] = {version: \"19.1.0\"}
   | $P[\"apps/api/node_modules/react-dom\"] = {version: \"19.1.0\"}"

check "API-own react nested under a hoisted API package" 0 layout-hoisted.json \
  "$P[\"apps/api\"].dependencies.resend = \"^4.0.0\"
   | $P[\"node_modules/resend\"] = {version: \"4.0.0\", dependencies: {\"@react-email/render\": \"1.0.0\"}}
   | $P[\"node_modules/@react-email/render\"] = {version: \"1.0.0\", dependencies: {react: \"19.1.0\"}}
   | $P[\"node_modules/@react-email/render/node_modules/react\"] = {version: \"19.1.0\"}"

check "web package absent" 1 layout-nested.json "del($P[\"node_modules/zustand\"])" "zustand"
check "API package absent" 1 layout-nested.json "del($P[\"apps/api/node_modules/rxjs\"])" "rxjs"

check "react and react-dom versions differ" 1 layout-nested.json \
  "$P[\"node_modules/react\"].version = \"19.3.1\" | $P[\"node_modules/react-dom\"].version = \"19.3.0\"" \
  "19.3.1" "19.3.0"

check "motion-dom below the framer-motion minimum" 1 layout-nested.json \
  "$P[\"node_modules/motion-dom\"].version = \"12.23.0\"" "motion-dom"
check "motion-utils on another major" 1 layout-nested.json \
  "$P[\"node_modules/motion-utils\"].version = \"13.0.0\"" "motion-utils"
check "motion-dom on a later minor than the framer-motion minimum" 1 layout-nested.json \
  "$P[\"node_modules/motion-dom\"].version = \"12.24.1\"" "motion-dom" "12.24.1"
check "motion-dom on a later patch of the framer-motion minimum" 0 layout-nested.json \
  "$P[\"node_modules/motion-dom\"].version = \"12.23.28\""
# The tree that broke next build: framer-motion 12.23.25 with motion-dom 12.43.0.
check "motion packages on a later line than framer-motion declares" 1 layout-nested.json \
  "$P[\"node_modules/motion-dom\"].version = \"12.43.0\"
   | $P[\"node_modules/motion-utils\"].version = \"12.39.0\"" \
  "motion-dom" "12.43.0" "motion-utils" "12.39.0"
# framer-motion 12.43.0 declares ^12.43.0 and ^12.39.0 (npm view framer-motion@12.43.0).
check "motion packages on the line a later framer-motion declares" 0 layout-nested.json \
  "$P[\"node_modules/framer-motion\"].version = \"12.43.0\"
   | $P[\"node_modules/framer-motion\"].dependencies = {\"motion-dom\": \"^12.43.0\", \"motion-utils\": \"^12.39.0\"}
   | $P[\"node_modules/motion-dom\"].version = \"12.43.0\"
   | $P[\"node_modules/motion-utils\"].version = \"12.39.0\""

check "two socket.io-parser majors" 1 layout-nested.json \
  "$P[\"apps/api/node_modules/socket.io-parser\"].version = \"3.4.3\"" \
  "socket.io-parser" "3.4.3" "4.2.5"
check "socket.io-parser absent" 1 layout-hoisted.json \
  "del($P[\"node_modules/socket.io-parser\"])" "socket.io-parser"

# The Nest CLI code generators pin rxjs exactly and run in the CLI process only.
devkit="$P[\"apps/api\"].devDependencies = {\"@nestjs/cli\": \"^11.0.7\"}
   | $P[\"apps/api/node_modules/@nestjs/cli\"] = {version: \"11.0.7\", dev: true,
       dependencies: {\"@angular-devkit/core\": \"19.2.15\"}}
   | $P[\"apps/api/node_modules/@angular-devkit/core\"] = {version: \"19.2.15\", dev: true,
       dependencies: {rxjs: \"7.8.1\"}}
   | $P[\"apps/api/node_modules/@angular-devkit/core/node_modules/rxjs\"] = {version: \"7.8.1\", dev: true}"
check "rxjs copy used only by the Nest CLI code generators" 0 layout-nested.json "$devkit"
check "rxjs copy of the code generators not marked dev" 1 layout-nested.json \
  "$devkit | del($P[\"apps/api/node_modules/@angular-devkit/core/node_modules/rxjs\"].dev)" \
  "apps/api/node_modules/@angular-devkit/core/node_modules/rxjs"
check "rxjs copy used by another dev package" 1 layout-nested.json \
  "$devkit
   | $P[\"apps/api\"].devDependencies.z = \"^1.0.0\"
   | $P[\"apps/api/node_modules/z\"] = {version: \"1.0.0\", dependencies: {rxjs: \"7.8.1\"}}
   | $P[\"apps/api/node_modules/z/node_modules/rxjs\"] = {version: \"7.8.1\", dev: true}" \
  "apps/api/node_modules/z/node_modules/rxjs"

check "rxjs copy reached through a code generator that is not marked dev" 1 layout-nested.json \
  "$devkit | del($P[\"apps/api/node_modules/@angular-devkit/core\"].dev)" \
  "apps/api/node_modules/@angular-devkit/core/node_modules/rxjs"
check "rxjs copy of the code generators marked devOptional" 0 layout-nested.json \
  "$devkit | $P[\"apps/api/node_modules/@angular-devkit/core\"] |= (del(.dev) | .devOptional = true)
   | $P[\"apps/api/node_modules/@angular-devkit/core/node_modules/rxjs\"]
       |= (del(.dev) | .devOptional = true)"

# @nestjs/platform-socket.io pins socket.io exactly; a refresh can install a second copy.
platform="$P[\"apps/api\"].dependencies[\"@nestjs/platform-socket.io\"] = \"^11.1.3\"
   | $P[\"apps/api/node_modules/@nestjs/platform-socket.io\"] = {version: \"11.1.3\",
       dependencies: {\"socket.io\": \"4.8.1\"}}"
check "one socket.io, also resolved by the Nest adapter" 0 layout-nested.json "$platform"
check "second socket.io nested under the Nest adapter" 1 layout-nested.json \
  "$platform
   | $P[\"apps/api/node_modules/@nestjs/platform-socket.io\"].dependencies[\"socket.io\"] = \"4.8.3\"
   | $P[\"apps/api/node_modules/@nestjs/platform-socket.io/node_modules/socket.io\"] =
       {version: \"4.8.3\"}" \
  "socket.io" "apps/api/node_modules/socket.io" \
  "apps/api/node_modules/@nestjs/platform-socket.io/node_modules/socket.io"

# @nestjs/config pins dotenv exactly; the API must load the copy that @nestjs/config loads.
config="$P[\"apps/api\"].dependencies[\"@nestjs/config\"] = \"^4.0.0\"
   | $P[\"apps/api/node_modules/@nestjs/config\"] = {version: \"4.0.3\",
       dependencies: {dotenv: \"17.4.1\"}}"
check "one dotenv, shared by the API and @nestjs/config" 0 layout-nested.json "$config"
check "API and @nestjs/config on different dotenv copies" 1 layout-nested.json \
  "$config
   | $P[\"apps/api/node_modules/dotenv\"].version = \"17.4.2\"
   | $P[\"apps/api/node_modules/@nestjs/config/node_modules/dotenv\"] = {version: \"17.4.1\"}" \
  "dotenv" "apps/api/node_modules/dotenv (17.4.2)" \
  "apps/api/node_modules/@nestjs/config/node_modules/dotenv (17.4.1)"
check "dotenv-expand with its own nested dotenv" 0 layout-hoisted.json \
  "$P[\"apps/api\"].dependencies[\"@nestjs/config\"] = \"^4.0.0\"
   | $P[\"node_modules/@nestjs/config\"] = {version: \"4.0.3\",
       dependencies: {dotenv: \"17.4.1\", \"dotenv-expand\": \"12.0.3\"}}
   | $P[\"node_modules/dotenv-expand\"] = {version: \"12.0.3\", dependencies: {dotenv: \"^16.4.5\"}}
   | $P[\"node_modules/dotenv-expand/node_modules/dotenv\"] = {version: \"16.6.1\"}"
check "API dotenv absent" 1 layout-nested.json "del($P[\"apps/api/node_modules/dotenv\"])" "dotenv"

# Lockfile shapes that the walk must handle.
check "second react reached only through peerDependencies" 1 layout-nested.json \
  "$P[\"apps/web\"].dependencies.x = \"^1.0.0\"
   | $P[\"node_modules/x\"] = {version: \"1.0.0\", peerDependencies: {react: \"^18.0.0\"}}
   | $P[\"node_modules/x/node_modules/react\"] = {version: \"18.3.1\"}" \
  "node_modules/react" "node_modules/x/node_modules/react"
check "second react reached only through optionalDependencies" 1 layout-nested.json \
  "$P[\"apps/web\"].dependencies.x = \"^1.0.0\"
   | $P[\"node_modules/x\"] = {version: \"1.0.0\", optionalDependencies: {react: \"^18.0.0\"}}
   | $P[\"node_modules/x/node_modules/react\"] = {version: \"18.3.1\"}" \
  "node_modules/react" "node_modules/x/node_modules/react"
check "second react reached only through a web devDependency" 1 layout-nested.json \
  "$P[\"apps/web\"].devDependencies.x = \"^1.0.0\"
   | $P[\"node_modules/x\"] = {version: \"1.0.0\", dev: true, dependencies: {react: \"^18.0.0\"}}
   | $P[\"node_modules/x/node_modules/react\"] = {version: \"18.3.1\", dev: true}" \
  "node_modules/react" "node_modules/x/node_modules/react"
check "second react reached through a workspace link entry" 1 layout-nested.json \
  "$P[\"apps/web\"].dependencies.lib = \"*\"
   | $P[\"node_modules/lib\"] = {resolved: \"packages/lib\", link: true}
   | $P[\"packages/lib\"] = {name: \"lib\", version: \"1.0.0\", dependencies: {react: \"^18.0.0\"}}
   | $P[\"packages/lib/node_modules/react\"] = {version: \"18.3.1\"}" \
  "node_modules/react" "packages/lib/node_modules/react"
check "nested copy of a scoped package" 1 layout-nested.json \
  "$P[\"apps/web\"].dependencies.x = \"^1.0.0\"
   | $P[\"node_modules/x\"] = {version: \"1.0.0\", dependencies: {\"@mui/material\": \"^7.0.0\"}}
   | $P[\"node_modules/x/node_modules/@mui/material\"] = {version: \"7.0.0\"}" \
  "@mui/material" "node_modules/@mui/material" "node_modules/x/node_modules/@mui/material"
check "dependency cycle" 0 layout-nested.json \
  "$P[\"apps/web\"].dependencies.a = \"^1.0.0\"
   | $P[\"node_modules/a\"] = {version: \"1.0.0\", dependencies: {b: \"^1.0.0\", react: \"*\"}}
   | $P[\"node_modules/b\"] = {version: \"1.0.0\", dependencies: {a: \"^1.0.0\"}}"

check "lockfile version 2" 0 layout-nested.json '.lockfileVersion = 2'
check "lockfile version 99" 2 layout-nested.json '.lockfileVersion = 99' "lockfileVersion"
check "lockfile version 1" 2 layout-nested.json '.lockfileVersion = 1' "lockfileVersion"
check "lockfile version missing" 2 layout-nested.json 'del(.lockfileVersion)' "lockfileVersion"

# Without jq on PATH the check exits 2. bash stays reachable for the shebang.
nojq="$tmp/nojq"
mkdir -p "$nojq"
ln -s "$(command -v bash)" "$nojq/bash"
jq '.' "$fixtures/layout-nested.json" >"$tmp/lock.json"
out="$(PATH="$nojq" "$script" "$tmp/lock.json" 2>&1)"
report "jq not on PATH" 2 "$?" "$out" "jq not found"

printf '{"packages": {' >"$tmp/malformed.json"
check_file "malformed JSON" 2 "$tmp/malformed.json"
printf '{"name": "x"}' >"$tmp/no-packages.json"
check_file "no packages map" 2 "$tmp/no-packages.json"
check_file "missing file" 2 "$tmp/does-not-exist.json"

exit "$fail"
