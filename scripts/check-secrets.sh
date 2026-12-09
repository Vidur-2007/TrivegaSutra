#!/usr/bin/env bash
# Fails if a key-like string is in a tracked or staged file (master spec §10),
# or if any .env file other than .env.example is tracked.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

PATTERN='AIza[0-9A-Za-z_-]{30,}|gsk_[0-9A-Za-z]{20,}|sk-[0-9A-Za-z]{20,}'
bad=0

# Working-tree copy of tracked files. Print file:line only, never the match itself.
if git grep -I -l -E "$PATTERN" -- . >/dev/null 2>&1; then
  echo "✗ key-like string in tracked files:"
  git grep -I -n -E "$PATTERN" -- . | cut -d: -f1,2 | sed 's/^/  /'
  bad=1
fi

# Staged (index) copy.
if git grep --cached -I -l -E "$PATTERN" -- . >/dev/null 2>&1; then
  echo "✗ key-like string in staged files:"
  git grep --cached -I -n -E "$PATTERN" -- . | cut -d: -f1,2 | sed 's/^/  /'
  bad=1
fi

# No env files except the example.
envs="$(git ls-files | grep -E '(^|/)\.env' | grep -v -E '(^|/)\.env\.example$' || true)"
if [ -n "$envs" ]; then
  echo "✗ env file tracked:"
  printf '  %s\n' $envs
  bad=1
fi

if [ "$bad" -ne 0 ]; then
  echo "check-secrets: FAILED"
  exit 1
fi
echo "check-secrets: OK — no secrets in tracked or staged files"
