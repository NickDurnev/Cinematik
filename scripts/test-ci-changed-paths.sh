#!/usr/bin/env bash
# Tests scripts/ci-changed-paths.sh with file lists on stdin.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
script="$here/ci-changed-paths.sh"
fail=0

check() { # name expected-output input
  local name="$1" expected="$2" input="$3" out
  out="$(printf '%s' "$input" | "$script" 2>&1 | tr '\n' ' ')"
  out="${out% }"
  if [ "$out" = "$expected" ]; then
    echo "ok   $name"
  else
    echo "FAIL $name (expected '$expected', got '$out')"
    fail=1
  fi
}

check "api only" "api=true web=false shared=false" $'apps/api/src/x.ts\n'
check "web only" "api=false web=true shared=false" $'apps/web/src/y.tsx\n'
check "docs only" "api=false web=false shared=false" $'docs/a.md\n'
check "claude rules only" "api=false web=false shared=false" $'.claude/rules/x.md\n'
check "lockfile is shared" "api=false web=false shared=true" $'package-lock.json\n'
check "workflow is shared" "api=false web=false shared=true" $'.github/workflows/ci.yml\n'
check "scripts are shared" "api=false web=false shared=true" $'scripts/foo.sh\n'
check "packages are shared" "api=false web=false shared=true" $'packages/contract/x.ts\n'
check "packages as a file name is none" "api=false web=false shared=false" $'packages\n'
check "api and web" "api=true web=true shared=false" $'apps/api/a.ts\napps/web/b.ts\n'
check "empty input" "api=false web=false shared=false" ''
check "path with spaces" "api=true web=false shared=false" $'apps/api/my file.ts\n'
check "apiary is not api" "api=false web=false shared=false" $'apps/apiary/x\n'
check "no trailing newline" "api=false web=true shared=false" 'apps/web/z.ts'
check "non-ascii path" "api=true web=false shared=false" $'apps/api/\u00e9.ts\n'
check "quoted path is all groups" "api=true web=true shared=true" $'"apps/web/a\\tb.tsx"\n'

exit "$fail"
