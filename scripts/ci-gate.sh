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

while IFS=$'\t' read -r job result; do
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
done < <(printf '%s' "$input" | jq -r 'to_entries[] | [.key, (.value.result // "unknown")] | @tsv')

exit "$fail"
