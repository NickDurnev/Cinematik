#!/usr/bin/env bash
# Check that docs/socket-contract.md lists exactly the socket.io events of the
# /pairs namespace that the code uses, on the API and on the web side.
#
# Run from anywhere: scripts/check-socket-contract.sh   (no arguments)
# Exit 0: the doc tables and the code agree.
# Exit 1: they differ (each difference is printed), the doc is missing, or an
#         event name in the code is not a plain string that can be resolved.
#
# Sources:
#   doc     docs/socket-contract.md: first-column `name` of the table rows
#           between <!-- client-events:begin/end --> (client -> server) and
#           <!-- server-events:begin/end --> (server -> client).
#   gateway apps/api/src/pairs/pairs.gateway.ts:
#             client -> server: @SubscribeMessage("name")
#             server -> client: .emit("name", ...) on any receiver, and
#             .emit(variable, ...) where `const variable = ...;` holds the
#             names as string literals (the presence broadcast sends
#             user-online / user-offline this way).
#   web     apps/web/src/services/websocket.ts:
#             server -> client: this.on("name", ...) (the typed wrappers)
#             client -> server: this.emit("name", ...)
#             and the `const events = [...]` list that registers the socket
#             listeners; it must hold the same names as the this.on wrappers.
#
# Checks (each in both directions):
#   doc client events == gateway @SubscribeMessage == web this.emit
#   doc server events == gateway .emit           == web this.on
#   web events list   == web this.on
#
# Limits: only event NAMES are compared, not payloads or the other columns.
# Calls are found in the whole file, also across line breaks. A name that is
# not a string literal and not a resolvable `const` fails the check instead
# of being guessed. socket.io built-in events are not in these patterns.
#
# Portable: POSIX tr / grep -E / sed -E / sort / comm only (GNU and BSD).

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DOC="docs/socket-contract.md"
GATEWAY="apps/api/src/pairs/pairs.gateway.ts"
WEB="apps/web/src/services/websocket.ts"

SP='[[:space:]]*'
Q="[\"'\`]"
STR="${Q}[^\"'\`]+${Q}"
IDENT='[A-Za-z_][A-Za-z0-9_]*'

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

failed=0

fail() {
  echo "ERROR: $*" >&2
  failed=1
}

# flat FILE: the file on one line, so a call split over lines still matches.
flat() {
  tr '\n' ' ' < "$1"
}

# strings: print the text of every string literal on stdin, one per line.
strings() {
  grep -oE "$STR" | sed -E "s/^${Q}(.*)${Q}$/\1/" || true
}

# calls FILE PREFIX OUT: event names of every PREFIX( call in FILE.
# A literal first argument is taken as is; an identifier is resolved through
# `const NAME = ...;` in the same file; anything else fails the check.
calls() {
  local file="$1" prefix="$2" out="$3" hit arg ident rhs names
  : > "$out"
  flat "$file" | grep -oE "${prefix}\(${SP}[^[:space:]][^,)]*" > "$tmp/hits" || true
  while IFS= read -r hit; do
    arg="$(printf '%s\n' "$hit" | sed -E "s/^${prefix}\(${SP}//")"
    if printf '%s\n' "$arg" | grep -qE '[$][{]'; then
      fail "$file: event name built with \${...} cannot be checked: $arg"
    elif printf '%s\n' "$arg" | grep -qE "^${STR}$"; then
      printf '%s\n' "$arg" | strings >> "$out"
    elif printf '%s\n' "$arg" | grep -qE "^${IDENT}${SP}$"; then
      ident="$(printf '%s\n' "$arg" | sed -E "s/^(${IDENT}).*$/\1/")"
      rhs="$(flat "$file" | grep -oE "(const|let|var)[[:space:]]+${ident}${SP}=[^;]*;" || true)"
      names="$(printf '%s\n' "$rhs" | strings)"
      if [ -z "$names" ]; then
        fail "$file: cannot resolve the event name variable '$ident'"
      else
        printf '%s\n' "$names" >> "$out"
      fi
    else
      fail "$file: cannot read the event name in: ${prefix}($arg"
    fi
  done < "$tmp/hits"
  sort -u -o "$out" "$out"
}

# doc_table BEGIN_MARKER END_MARKER OUT: first-column names of the table rows.
doc_table() {
  : > "$3"
  [ -f "$DOC" ] || return 0
  sed -n "/<!-- $1 -->/,/<!-- $2 -->/p" "$DOC" \
    | grep -E "^\|${SP}\`[^\`]+\`" \
    | sed -E "s/^\|${SP}\`([^\`]+)\`.*$/\1/" \
    | sort -u > "$3" || true
}

# compare LABEL_A FILE_A LABEL_B FILE_B: print the names in one set only.
compare() {
  local only_a only_b
  only_a="$(comm -23 "$2" "$4")"
  only_b="$(comm -13 "$2" "$4")"
  if [ -n "$only_a" ]; then
    echo "In $1 but not in $3:"
    printf '%s\n' "$only_a" | sed 's/^/  - /'
    failed=1
  fi
  if [ -n "$only_b" ]; then
    echo "In $3 but not in $1:"
    printf '%s\n' "$only_b" | sed 's/^/  - /'
    failed=1
  fi
}

for f in "$GATEWAY" "$WEB"; do
  [ -f "$f" ] || { echo "ERROR: $f not found" >&2; exit 1; }
done
if [ ! -f "$DOC" ]; then
  fail "$DOC not found"
fi

# Code.
calls "$GATEWAY" '@SubscribeMessage' "$tmp/gw-client"
calls "$GATEWAY" '\.emit' "$tmp/gw-server"
calls "$WEB" 'this\.on' "$tmp/web-on"
calls "$WEB" 'this\.emit' "$tmp/web-emit"
flat "$WEB" | grep -oE "const[[:space:]]+events${SP}=${SP}\[[^]]*\]" | strings \
  | sort -u > "$tmp/web-list" || true

# Doc.
doc_table 'client-events:begin' 'client-events:end' "$tmp/doc-client"
doc_table 'server-events:begin' 'server-events:end' "$tmp/doc-server"

compare "$DOC (client -> server)" "$tmp/doc-client" "$GATEWAY (@SubscribeMessage)" "$tmp/gw-client"
compare "$DOC (client -> server)" "$tmp/doc-client" "$WEB (this.emit)" "$tmp/web-emit"
compare "$DOC (server -> client)" "$tmp/doc-server" "$GATEWAY (.emit)" "$tmp/gw-server"
compare "$DOC (server -> client)" "$tmp/doc-server" "$WEB (this.on)" "$tmp/web-on"
compare "$WEB (const events list)" "$tmp/web-list" "$WEB (this.on)" "$tmp/web-on"

if [ "$failed" -ne 0 ]; then
  exit 1
fi

echo "OK: $DOC matches the code ($(wc -l < "$tmp/doc-client" | tr -d ' ') client events," \
  "$(wc -l < "$tmp/doc-server" | tr -d ' ') server events)."
