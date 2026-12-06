#!/usr/bin/env bash
# Exit 0 only when the DB_HOST the API would use is localhost or 127.0.0.1.
# Checks the process environment (it wins over the file in dotenv and Nest) and
# the value that the dotenv package, the parser the API uses, resolves from the
# given env file. Fails closed on any error. Never prints a host value.
set -u
file="${1:-}"
root="$(cd "$(dirname "$0")/.." && pwd)"

is_local() {
  case "$1" in
    localhost | 127.0.0.1) return 0 ;;
    *) return 1 ;;
  esac
}

if [ -n "${DB_HOST:-}" ] && ! is_local "$DB_HOST"; then
  echo "guard: DB_HOST in the environment is not localhost or 127.0.0.1; refusing to run" >&2
  exit 1
fi

if [ -z "$file" ] || [ ! -f "$file" ]; then
  echo "guard: env file not found: ${file:-<none>}" >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "guard: node not found; cannot check $file; refusing to run" >&2
  exit 1
fi

# Prints only "local" or "not-local". Any error leaves the output empty.
result="$(
  GUARD_FILE="$file" GUARD_ROOT="$root" node -e '
    const { createRequire } = require("module");
    const fs = require("fs");
    const req = createRequire(process.env.GUARD_ROOT + "/apps/api/package.json");
    const dotenv = req("dotenv");
    const host = dotenv.parse(fs.readFileSync(process.env.GUARD_FILE)).DB_HOST;
    console.log(host === "localhost" || host === "127.0.0.1" ? "local" : "not-local");
  ' 2>/dev/null
)"

case "$result" in
  local) exit 0 ;;
  not-local)
    echo "guard: DB_HOST in $file is missing or not localhost or 127.0.0.1; refusing to run" >&2
    exit 1
    ;;
  *)
    echo "guard: could not parse $file with dotenv; refusing to run" >&2
    exit 1
    ;;
esac
