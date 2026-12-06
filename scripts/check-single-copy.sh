#!/usr/bin/env bash
# Checks that the packages that must exist once are installed once.
# Usage: scripts/check-single-copy.sh [lockfile]   (default: package-lock.json)
# Reads the `packages` map of the lockfile with jq; no install is needed.
# Exits 0 when every rule passes, 1 on a violation (one line per violation, naming the package and
# every path), 2 when jq is not installed, or the lockfile is missing, unreadable, malformed or not
# lockfileVersion 2 or 3.
# Tested by test-check-single-copy.sh.
#
# Rules:
# - Scope of a workspace (`apps/web`, `apps/api`): every install path that its code can load.
#   The scope starts at the workspace entry. For each `dependencies`, `devDependencies` (workspace
#   entry only), `optionalDependencies` and `peerDependencies` name of an entry in the scope, the
#   path that Node resolves is added: the nearest `node_modules/<name>` upward from the entry's
#   path. A link entry is followed to its `resolved` path. This is correct for any layout: the API
#   tree nested under apps/api/node_modules/ or hoisted to the root node_modules/.
# - Web scope: exactly one path each for react, react-dom, @emotion/react, @emotion/styled,
#   @emotion/cache, @mui/material, @mui/system, framer-motion, motion-dom, motion-utils,
#   @tanstack/react-query, zustand, next.
# - API scope: exactly one path each for @nestjs/common, @nestjs/core, class-validator,
#   class-transformer, reflect-metadata, rxjs, socket.io. (@nestjs/platform-socket.io pins
#   socket.io exactly, so a refresh can install a second copy.)
#   Exception: a copy of rxjs is not counted when its entry is marked `dev` or `devOptional` and
#   every package that resolves it is @angular-devkit/core or @angular-devkit/schematics, itself
#   marked `dev` or `devOptional`. These are the Nest CLI code generators: they pin rxjs exactly
#   and run only in the CLI process, never in the API process.
# - API scope: exactly one path for dotenv among the paths that the API workspace entry or
#   @nestjs/config resolve. @nestjs/config pins dotenv exactly and the API reads the same env
#   files, so both must load one copy. Copies that other packages resolve are not counted
#   (dotenv-expand brings its own dotenv on an older major).
# - In the web scope, react and react-dom have the same version.
# - In the web scope, motion-dom and motion-utils match the ranges in the `dependencies` of
#   framer-motion: same major and minor as the range minimum, and not lower than the minimum.
#   framer-motion imports internals of both, so a later minor can break the build.
# - Every installed copy of socket.io-parser (any path) has the same major; at least one exists.
set -euo pipefail

lock="${1:-package-lock.json}"

if ! command -v jq >/dev/null 2>&1; then
  echo "ERROR jq not found; install jq to run this check"
  exit 2
fi

if [ ! -r "$lock" ] || [ ! -f "$lock" ]; then
  echo "ERROR cannot read lockfile: $lock"
  exit 2
fi
if ! jq -e '(.packages | type) == "object"' "$lock" >/dev/null 2>&1; then
  echo "ERROR lockfile is malformed or has no packages map: $lock"
  exit 2
fi
if ! jq -e '.lockfileVersion == 2 or .lockfileVersion == 3' "$lock" >/dev/null 2>&1; then
  echo "ERROR lockfileVersion must be 2 or 3: $lock"
  exit 2
fi

# Run jq outside a process substitution so that a jq failure fails the check.
if ! violations="$(jq -r '
  .packages as $pk

  # The path Node resolves for $dep from the entry at $from, or null.
  | def resolve($from; $dep):
      (if $from == "" then [] else ($from | split("/")) end) as $s
      | first(
          range($s | length; -1; -1) as $i
          | $s[0:$i]
          | select(length == 0 or .[-1] != "node_modules")
          | (. + ["node_modules"] + ($dep | split("/"))) | join("/")
          | select($pk[.] != null)
        ) // null
      | if . != null and $pk[.].link == true then $pk[.].resolved else . end;

    def deps($k; $start):
      $pk[$k] | (.dependencies // {}) + (.optionalDependencies // {}) + (.peerDependencies // {})
        + (if $k == $start then .devDependencies // {} else {} end)
      | keys[];

    # Every [from, to] edge reachable from the workspace entry $start.
    def edges($start):
      {seen: {($start): true}, queue: [$start], edges: []}
      | until(.queue | length == 0;
          .queue[0] as $k
          | .queue |= .[1:]
          | reduce deps($k; $start) as $d (.;
              resolve($k; $d) as $r
              | if $r == null then .
                else .edges += [[$k, $r]]
                  | if .seen[$r] then . else .seen[$r] = true | .queue += [$r] end
                end))
      | .edges;

    def name: sub("^.*node_modules/"; "");
    def ver($k): $pk[$k].version // "?";
    def devonly($k): $pk[$k].dev == true or $pk[$k].devOptional == true;
    def nums: split("-")[0] | split(".") | map(tonumber? // 0);
    def listing($paths): $paths | map("\(.) (\(ver(.)))") | join(", ");

    # Allowed extra copies: package name -> names of the packages that may resolve them.
    {rxjs: ["@angular-devkit/core", "@angular-devkit/schematics"]} as $allow

    | def copies($edges; $pkg):
        [$edges[] | .[1] | select(name == $pkg)] | unique
        | map(. as $p
            | select(
                ($allow[$pkg] == null)
                or (devonly($p) | not)
                or ([$edges[] | select(.[1] == $p) | .[0]]
                    | any(. as $from
                      | (devonly($from) | not)
                        or (($from | name) as $n | $allow[$pkg] | index($n) | not)))));

      def single($scope; $edges; $pkgs):
        $pkgs[] as $pkg
        | copies($edges; $pkg) as $c
        | if ($c | length) == 0 then "FAIL \($pkg): absent from the \($scope) scope"
          elif ($c | length) > 1 then
            "FAIL \($pkg): \($c | length) copies in the \($scope) scope: \(listing($c))"
          else empty end;

      # The single rule, counting only the copies that the packages named $from resolve.
      def single_from($scope; $edges; $pkg; $from):
        [$edges[] | select((.[0] | name) as $n | $from | index($n)) | .[1] | select(name == $pkg)]
        | unique
        | if length == 0 then "FAIL \($pkg): absent from the \($scope) scope"
          elif length > 1 then
            "FAIL \($pkg): \(length) copies resolved by \($from | join(" or ")): \(listing(.))"
          else empty end;

      def only($edges; $pkg): copies($edges; $pkg) | if length == 1 then .[0] else null end;

      def caret($pkg; $range; $path):
        ($range | sub("^[\\^~>=v ]+"; "") | split(" ")[0]) as $min
        | if $path == null then empty
          elif ($min | test("^[0-9]+\\.[0-9]+\\.[0-9]+")) | not then
            "FAIL \($pkg): cannot read the framer-motion range \($range)"
          elif (ver($path) | nums) as $v | ($min | nums) as $m
            | ($v[0] == $m[0] and $v[1] == $m[1] and $v >= $m) then empty
          else "FAIL \($pkg): \($path) (\(ver($path))) is off the release line of framer-motion range \($range)"
          end;

    edges("apps/web") as $web
    | edges("apps/api") as $api
    | [
        single("web"; $web; ["react", "react-dom", "@emotion/react", "@emotion/styled",
          "@emotion/cache", "@mui/material", "@mui/system", "framer-motion", "motion-dom",
          "motion-utils", "@tanstack/react-query", "zustand", "next"]),
        single("API"; $api; ["@nestjs/common", "@nestjs/core", "class-validator",
          "class-transformer", "reflect-metadata", "rxjs", "socket.io"]),
        single_from("API"; $api; "dotenv"; ["apps/api", "@nestjs/config"]),

        (only($web; "react") as $r | only($web; "react-dom") as $d
          | if $r != null and $d != null and ver($r) != ver($d) then
              "FAIL react/react-dom: versions differ: \($r) (\(ver($r))), \($d) (\(ver($d)))"
            else empty end),

        (only($web; "framer-motion") as $fm
          | select($fm != null)
          | ("motion-dom", "motion-utils") as $m
          | ($pk[$fm].dependencies[$m]) as $range
          | if $range == null then "FAIL \($m): \($fm) does not declare it"
            else caret($m; $range; only($web; $m)) end),

        ([$pk | keys[] | select(test("(^|/)node_modules/socket\\.io-parser$"))] as $sp
          | if ($sp | length) == 0 then "FAIL socket.io-parser: not installed"
            elif ($sp | map(ver(.) | split(".")[0]) | unique | length) > 1 then
              "FAIL socket.io-parser: copies on different majors: \(listing($sp))"
            else empty end)
      ]
    | .[]
  ' "$lock")"; then
  echo "ERROR could not evaluate the lockfile: $lock"
  exit 2
fi

if [ -n "$violations" ]; then
  printf '%s\n' "$violations"
  echo "Fix the cause: align the ranges, or reinstall the package in its workspace so that npm"
  echo "places one copy. A root overrides entry needs its reason in the PR. A dev-only tool with"
  echo "its own private copy gets a narrow, commented exception in this script (like rxjs), not"
  echo "an override. Never bypass this check."
  exit 1
fi
echo "ok   single-copy check passed: $lock"
