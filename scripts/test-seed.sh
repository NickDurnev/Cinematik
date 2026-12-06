#!/usr/bin/env bash
# Checks the seeded local users against the running local API (http://localhost:8080).
# Expects 2xx and an access token for both users, and 401 for a wrong password.
set -u
api="${API_URL:-http://localhost:8080}"
password="${SEED_PASSWORD:-Password123}"
fail=0

signin() {
  curl -s -o "$2" -w '%{http_code}' -X POST "$api/auth/signin" \
    -H 'Content-Type: application/json' \
    --data "{\"email\":\"$1\",\"password\":\"$3\"}"
}

body="$(mktemp)"
trap 'rm -f "$body"' EXIT

for email in alice@example.com bob@example.com; do
  code="$(signin "$email" "$body" "$password")"
  if [[ "$code" == 2* ]] && grep -q '"access_token"' "$body"; then
    echo "ok:   $email signin -> $code with access token"
  else
    echo "FAIL: $email signin -> $code (expected 2xx with access token)"
    fail=1
  fi
done

code="$(signin alice@example.com "$body" "WrongPassword999")"
if [ "$code" = "401" ]; then
  echo "ok:   wrong password -> 401"
else
  echo "FAIL: wrong password -> $code (expected 401)"
  fail=1
fi

exit "$fail"
