#!/usr/bin/env bash
# Fails if any local or remote-tracking branch other than main exists.
# Allowed: refs/heads/main, refs/remotes/origin/main (and the origin/HEAD symref).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

bad=0
# (no process substitution: it is unavailable in some Git-for-Windows shells)
refs="$(git for-each-ref --format='%(refname)' refs/heads refs/remotes)"
for ref in $refs; do
  case "$ref" in
    refs/heads/main|refs/remotes/origin/main|refs/remotes/origin/HEAD) ;;
    *) echo "✗ unexpected branch: $ref"; bad=1 ;;
  esac
done
echo "Branches: ${refs//$'\n'/, }"

current="$(git symbolic-ref -q HEAD || echo detached)"
if [ "$current" != "refs/heads/main" ]; then
  echo "✗ HEAD is $current, expected refs/heads/main"
  bad=1
fi

if [ "$bad" -ne 0 ]; then
  echo "check-branches: FAILED — this repository must have exactly one branch: main"
  exit 1
fi
echo "check-branches: OK — only main"
