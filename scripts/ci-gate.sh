#!/usr/bin/env bash
# Decides the result of the `checks` gate job in .github/workflows/ci.yml.
# Reads the JSON of `toJSON(needs)` on stdin. Arguments are the names of jobs that must be
# `success`. Every other job in the JSON must be `success` or `skipped`.
# Prints one line per job. Exits 0 when the gate passes and 1 when it fails.
# Tested by test-ci-gate.sh.
set -euo pipefail

input="$(cat)"

if ! printf '%s' "$input" | jq -e 'type == "object"' >/dev/null 2>&1; then
  echo "FAIL needs JSON is missing or malformed"
  exit 1
fi

fail=0

# A required job that is absent from the JSON is a failure.
for job in "$@"; do
  if ! printf '%s' "$input" | jq -e --arg job "$job" 'has($job)' >/dev/null; then
    echo "FAIL $job: missing from needs"
    fail=1
  fi
done

# Any value that is not an object with a string `result` counts as "unknown" and fails.
# Run jq outside a process substitution so that a jq failure fails the gate.
if ! rows="$(printf '%s' "$input" | jq -r '
  to_entries[]
  | [.key, (if (.value | type) == "object" and (.value.result | type) == "string"
            then .value.result else "unknown" end)]
  | @tsv')"; then
  echo "FAIL could not read job results"
  exit 1
fi

while IFS=$'\t' read -r job result; do
  [ -n "$job" ] || continue
  required=false
  for name in "$@"; do
    if [ "$name" = "$job" ]; then required=true; fi
  done
  if [ "$result" = "success" ] || { [ "$required" = false ] && [ "$result" = "skipped" ]; }; then
    echo "ok   $job: $result"
  else
    echo "FAIL $job: $result"
    fail=1
  fi
done <<<"$rows"

exit "$fail"
