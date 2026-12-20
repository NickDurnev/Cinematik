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

check "api only" "api=true web=false shared=false e2e=false" $'apps/api/src/x.ts\n'
check "web only" "api=false web=true shared=false e2e=false" $'apps/web/src/y.tsx\n'
check "docs only" "api=false web=false shared=false e2e=false" $'docs/a.md\n'
check "claude rules only" "api=false web=false shared=false e2e=false" $'.claude/rules/x.md\n'
check "lockfile is shared" "api=false web=false shared=true e2e=false" $'package-lock.json\n'
check "workflow is shared" "api=false web=false shared=true e2e=false" $'.github/workflows/ci.yml\n'
check "scripts are shared" "api=false web=false shared=true e2e=false" $'scripts/foo.sh\n'
check "packages are shared" "api=false web=false shared=true e2e=false" $'packages/contract/x.ts\n'
check "packages as a file name is none" "api=false web=false shared=false e2e=false" $'packages\n'
check "api and web" "api=true web=true shared=false e2e=false" $'apps/api/a.ts\napps/web/b.ts\n'
check "empty input" "api=false web=false shared=false e2e=false" ''
check "path with spaces" "api=true web=false shared=false e2e=false" $'apps/api/my file.ts\n'
check "apiary is not api" "api=false web=false shared=false e2e=false" $'apps/apiary/x\n'
check "no trailing newline" "api=false web=true shared=false e2e=false" 'apps/web/z.ts'
check "non-ascii path" "api=true web=false shared=false e2e=false" $'apps/api/\u00e9.ts\n'
check "quoted path is all groups" "api=true web=true shared=true e2e=true" $'"apps/web/a\\tb.tsx"\n'
check "e2e only" "api=false web=false shared=false e2e=true" $'e2e/pair.spec.ts\n'
check "e2e helper" "api=false web=false shared=false e2e=true" $'e2e/helpers/db.ts\n'
check "api is not e2e" "api=true web=false shared=false e2e=false" $'apps/api/x\n'
check "e2e2 is not e2e" "api=false web=false shared=false e2e=false" $'e2e2/x\n'
check "e2e as a file name is none" "api=false web=false shared=false e2e=false" $'e2e\n'
check "e2e and web" "api=false web=true shared=false e2e=true" $'e2e/x.ts\napps/web/y.tsx\n'

exit "$fail"
