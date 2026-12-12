#!/usr/bin/env bash
# Creates apps/api/.env.stage.local, apps/api/.env.stage.test and apps/web/.env.local from the
# templates.
# Idempotent: never overwrites an existing file. Never prints a value.
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
api_env="$root/apps/api/.env.stage.local"
test_env="$root/apps/api/.env.stage.test"
web_env="$root/apps/web/.env.local"

# get_value FILE KEY: print the value of KEY (quotes stripped), or nothing.
get_value() {
  [ -f "$1" ] || return 0
  local line v
  line="$(grep -E "^[[:space:]]*$2=" "$1" | tail -n 1 || true)"
  [ -n "$line" ] || return 0
  v="${line#*=}"
  v="${v%$'\r'}"
  v="${v#\"}"; v="${v%\"}"
  v="${v#\'}"; v="${v%\'}"
  printf '%s' "$v"
}

# set_value FILE KEY VALUE: replace the KEY line (value passed through the environment).
set_value() {
  local tmp
  tmp="$(mktemp)"
  trap 'rm -f "$tmp"' EXIT INT TERM
  KEY="$2" VAL="$3" awk 'BEGIN { k = ENVIRON["KEY"] "="; v = ENVIRON["VAL"] }
    index($0, k) == 1 { print k v; next } { print }' "$1" >"$tmp"
  cat "$tmp" >"$1"
  rm -f "$tmp"
  trap - EXIT INT TERM
}

# find_tmdb_key: print the first TMDB key found in the other env files, or nothing.
# The stage test file is not a source: its template holds a dummy key.
find_tmdb_key() {
  local src v
  for src in \
    "$root/apps/api/.env.stage.dev:TMDB_API_KEY" \
    "$root/apps/web/.env:NEXT_PUBLIC_IMDB_API_KEY" \
    "$api_env:TMDB_API_KEY"; do
    v="$(get_value "${src%%:*}" "${src##*:}")"
    if [ -n "$v" ]; then
      printf '%s' "$v"
      return 0
    fi
  done
}

if [ -f "$api_env" ]; then
  echo "kept: apps/api/.env.stage.local (exists)"
else
  cp "$root/apps/api/.env.stage.local.example" "$api_env"
  chmod 600 "$api_env"
  set_value "$api_env" JWT_SECRET "$(openssl rand -hex 32)"
  tmdb="$(find_tmdb_key)"
  if [ -n "$tmdb" ]; then
    set_value "$api_env" TMDB_API_KEY "$tmdb"
    echo "created: apps/api/.env.stage.local (JWT_SECRET random, TMDB_API_KEY copied)"
  else
    echo "created: apps/api/.env.stage.local (JWT_SECRET random)"
    echo "fill: set TMDB_API_KEY= in apps/api/.env.stage.local"
  fi
fi

if [ -f "$web_env" ]; then
  echo "kept: apps/web/.env.local (exists)"
else
  cp "$root/apps/web/.env.local.example" "$web_env"
  chmod 600 "$web_env"
  if [ ! -f "$root/apps/web/.env" ]; then
    printf 'NEXT_PUBLIC_IMDB_API_KEY=\n' >>"$web_env"
    tmdb="$(find_tmdb_key)"
    if [ -n "$tmdb" ]; then
      set_value "$web_env" NEXT_PUBLIC_IMDB_API_KEY "$tmdb"
      echo "created: apps/web/.env.local (NEXT_PUBLIC_IMDB_API_KEY copied)"
    else
      echo "created: apps/web/.env.local"
      echo "fill: set NEXT_PUBLIC_IMDB_API_KEY= in apps/web/.env.local"
    fi
  else
    echo "created: apps/web/.env.local (NEXT_PUBLIC_IMDB_API_KEY comes from apps/web/.env)"
  fi
fi

if [ -f "$test_env" ]; then
  echo "kept: apps/api/.env.stage.test (exists)"
else
  cp "$root/apps/api/.env.stage.test.example" "$test_env"
  chmod 600 "$test_env"
  echo "created: apps/api/.env.stage.test"
fi
