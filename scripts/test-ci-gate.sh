#!/usr/bin/env bash
# Tests scripts/ci-gate.sh with toJSON(needs)-style input.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
gate="$here/ci-gate.sh"
fail=0

# json() builds the needs object from name=result pairs.
json() {
  local out="" pair
  for pair in "$@"; do
    out="$out${out:+,}\"${pair%%=*}\":{\"result\":\"${pair#*=}\",\"outputs\":{}}"
  done
  printf '{%s}' "$out"
}

check() { # name expected-exit input -- required-jobs...
  local name="$1" expected="$2" input="$3" out status
  shift 3
  out="$(printf '%s' "$input" | "$gate" "$@" 2>&1)"
  status=$?
  if [ "$status" -eq "$expected" ]; then
    echo "ok   $name"
  else
    echo "FAIL $name (expected exit $expected, got $status): $out"
    fail=1
  fi
}

req=(changes lint repo)

check "all success" 0 "$(json changes=success lint=success api=success web=success repo=success)" "${req[@]}"
check "api skipped" 0 "$(json changes=success lint=success api=skipped web=success repo=success)" "${req[@]}"
check "api and web skipped" 0 "$(json changes=success lint=success api=skipped web=skipped repo=success)" "${req[@]}"
check "lint skipped" 1 "$(json changes=success lint=skipped api=success web=success repo=success)" "${req[@]}"
check "changes failed, work skipped" 1 "$(json changes=failure lint=success api=skipped web=skipped repo=success)" "${req[@]}"
check "web cancelled" 1 "$(json changes=success lint=success api=success web=cancelled repo=success)" "${req[@]}"
check "api failure" 1 "$(json changes=success lint=success api=failure web=success repo=success)" "${req[@]}"
check "repo failure" 1 "$(json changes=success lint=success api=success web=success repo=failure)" "${req[@]}"
check "required job missing" 1 "$(json changes=success lint=success api=success web=success)" "${req[@]}"
check "react-doctor skipped" 0 "$(json changes=success lint=success api=success web=success repo=success react-doctor=skipped)" "${req[@]}"
check "react-doctor success" 0 "$(json changes=success lint=success api=skipped web=success repo=success react-doctor=success)" "${req[@]}"
check "react-doctor failure" 1 "$(json changes=success lint=success api=success web=success repo=success react-doctor=failure)" "${req[@]}"
check "malformed JSON" 1 'not json' "${req[@]}"
check "empty input" 1 '' "${req[@]}"

check "all values are strings" 1 '{"changes":"x","lint":"x","repo":"x"}' "${req[@]}"
check "optional job is a string" 1 '{"changes":{"result":"success"},"lint":{"result":"success"},"repo":{"result":"success"},"api":"boom"}' "${req[@]}"
check "job without result" 1 '{"changes":{"result":"success"},"lint":{"outputs":{}},"repo":{"result":"success"}}' "${req[@]}"
check "empty object" 1 '{}' "${req[@]}"
check "non-string result" 1 '{"changes":{"result":"success"},"lint":{"result":1},"repo":{"result":"success"}}' "${req[@]}"

exit "$fail"
