#!/usr/bin/env bash
# Tests scripts/assert-local-db.sh with temporary env files.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
guard="$here/assert-local-db.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0

# The guard also reads DB_HOST from the process environment, so every
# file-only case runs with DB_HOST removed from the environment.
check() { # name expected-exit file [env-DB_HOST]
  local name="$1" expected="$2" file="$3" out status
  if [ "$#" -ge 4 ]; then
    out="$(env DB_HOST="$4" "$guard" "$file" 2>&1)"
  else
    out="$(env -u DB_HOST "$guard" "$file" 2>&1)"
  fi
  status=$?
  if [ "$status" -eq "$expected" ]; then
    echo "ok   $name"
  else
    echo "FAIL $name (expected exit $expected, got $status): $out"
    fail=1
  fi
}

printf 'PORT=8080\nDB_HOST=localhost\n' >"$tmp/localhost.env"
printf 'DB_HOST=127.0.0.1\n' >"$tmp/loopback.env"
printf 'DB_HOST=db.example.com\n' >"$tmp/remote.env"
printf 'DB_HOST="db.example.com"\n' >"$tmp/quoted-remote.env"
printf 'PORT=8080\n' >"$tmp/nohost.env"

printf 'export DB_HOST=db.example.com\n' >"$tmp/export-remote.env"
printf 'DB_HOST = db.example.com\n' >"$tmp/spaced-remote.env"
printf 'DB_HOST=localhost\nDB_HOST=db.example.com\n' >"$tmp/local-then-remote.env"
printf 'DB_HOST=db.example.com\nDB_HOST=localhost\n' >"$tmp/remote-then-local.env"
printf 'DB_HOST=localhost\nexport DB_HOST=db.example.com\n' >"$tmp/local-then-export-remote.env"
printf 'DB_HOST=localhost\nDB_HOST = db.example.com\n' >"$tmp/local-then-spaced-remote.env"
printf 'export DB_HOST = "localhost"  \n' >"$tmp/export-spaced-local.env"

printf 'DB_HOST=localhost\nDB_HOST: db.example.com\n' >"$tmp/local-then-colon.env"
printf 'DB_HOST: db.example.com\nDB_HOST=localhost\n' >"$tmp/colon-then-local.env"
printf 'DB_HOST: db.example.com\n' >"$tmp/colon-only.env"
printf 'DB_HOST="localhost'"'"'\n' >"$tmp/mismatched-quotes.env"
printf 'DB_HOST=localhost # c\n' >"$tmp/comment-plain.env"
printf 'DB_HOST="localhost" # c\n' >"$tmp/comment-quoted.env"

printf 'DB_HOST=localhost\nX=1\rDB_HOST=r.com\n' >"$tmp/lone-cr.env"
printf 'DB_HOST=localhost\n\xc2\xa0DB_HOST=r.com\n' >"$tmp/nbsp-key.env"
printf 'DB_HOST=localhost\n\xef\xbb\xbfDB_HOST=r.com\n' >"$tmp/bom-key.env"

printf 'DB_HOST=`localhost`\n' >"$tmp/backtick-local.env"
printf '\xef\xbb\xbfDB_HOST=localhost\n' >"$tmp/bom-start-local.env"
printf 'DB_HOST=\n' >"$tmp/empty.env"

check "localhost" 0 "$tmp/localhost.env"
check "127.0.0.1" 0 "$tmp/loopback.env"
check "remote host" 1 "$tmp/remote.env"
check "quoted remote host" 1 "$tmp/quoted-remote.env"
check "missing DB_HOST" 1 "$tmp/nohost.env"
check "missing file" 1 "$tmp/does-not-exist.env"
check "export remote" 1 "$tmp/export-remote.env"
check "spaced remote" 1 "$tmp/spaced-remote.env"
check "local then remote" 1 "$tmp/local-then-remote.env"
check "remote then local (dotenv: last wins, local)" 0 "$tmp/remote-then-local.env"
check "local then export remote" 1 "$tmp/local-then-export-remote.env"
check "local then spaced remote" 1 "$tmp/local-then-spaced-remote.env"
check "export spaced quoted local" 0 "$tmp/export-spaced-local.env"
check "local then colon remote" 1 "$tmp/local-then-colon.env"
check "colon remote then local (dotenv: last wins, local)" 0 "$tmp/colon-then-local.env"
check "colon only" 1 "$tmp/colon-only.env"
check "mismatched quotes" 1 "$tmp/mismatched-quotes.env"
check "inline comment" 0 "$tmp/comment-plain.env"
check "quoted with inline comment" 0 "$tmp/comment-quoted.env"
check "lone CR line break" 1 "$tmp/lone-cr.env"
check "NBSP before key" 1 "$tmp/nbsp-key.env"
check "BOM before key" 1 "$tmp/bom-key.env"
check "backtick quotes, local" 0 "$tmp/backtick-local.env"
check "BOM at file start, local" 0 "$tmp/bom-start-local.env"
check "empty value" 1 "$tmp/empty.env"
check "remote in environment" 1 "$tmp/localhost.env" db.example.com
check "local in environment" 0 "$tmp/localhost.env" 127.0.0.1

# Fail closed when node is not available.
out="$(env -u DB_HOST PATH=/usr/bin:/bin "$guard" "$tmp/localhost.env" 2>&1)"
status=$?
if PATH=/usr/bin:/bin command -v node >/dev/null 2>&1; then
  echo "skip no-node case (node is in /usr/bin)"
elif [ "$status" -eq 1 ]; then
  echo "ok   no node fails closed"
else
  echo "FAIL no node (expected exit 1, got $status): $out"
  fail=1
fi

exit "$fail"
