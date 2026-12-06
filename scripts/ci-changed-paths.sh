#!/usr/bin/env bash
# Reads changed file names on stdin (one per line) and prints which path groups changed:
#   api=true|false
#   web=true|false
#   shared=true|false
# Callers must pass unquoted names (git -c core.quotePath=false diff --no-renames --name-only).
# Git still quotes a name with a double quote, backslash, tab or newline; a line that starts
# with a double quote sets every group to true.
# Used by the `changes` job in .github/workflows/ci.yml. Tested by test-ci-changed-paths.sh.
set -euo pipefail

api=false
web=false
shared=false

while IFS= read -r path || [ -n "$path" ]; do
  case "$path" in
    \"*) api=true web=true shared=true ;;
    apps/api/*) api=true ;;
    apps/web/*) web=true ;;
    package.json | package-lock.json | biome.json | .nvmrc | Makefile) shared=true ;;
    .github/workflows/* | scripts/* | packages/*) shared=true ;;
  esac
done

echo "api=$api"
echo "web=$web"
echo "shared=$shared"
