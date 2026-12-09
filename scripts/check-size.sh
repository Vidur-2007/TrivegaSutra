#!/usr/bin/env bash
# Prints the size of tracked (and staged) files and fails above 8 MB (hard limit is 10 MB).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

LIMIT=$((8 * 1024 * 1024))

bytes=0
count=0
largest=""
# (no process substitution: it is unavailable in some Git-for-Windows shells)
files="$(git -c core.quotepath=off ls-files)"
while IFS= read -r f; do
  [ -n "$f" ] && [ -f "$f" ] || continue
  s=$(wc -c < "$f" | tr -d ' ')
  bytes=$((bytes + s))
  count=$((count + 1))
  largest+="$s	$f"$'\n'
done <<< "$files"

echo "Tracked files: $count"
echo "Tracked size:  $bytes bytes ($(awk "BEGIN { printf \"%.2f\", $bytes / 1048576 }") MB)"
if [ "$count" -gt 0 ]; then
  echo "du of tracked files: $(git ls-files -z | xargs -0 du -ch 2>/dev/null | tail -1 | cut -f1)"
  echo "Largest tracked files:"
  printf '%s' "$largest" | sort -rn | head -5 | awk -F'\t' '{ printf "  %8.1f KB  %s\n", $1 / 1024, $2 }'
fi
echo ".git directory: $(du -sh .git 2>/dev/null | cut -f1)"

if [ "$bytes" -gt "$LIMIT" ]; then
  echo "check-size: FAILED — tracked size above 8 MB"
  exit 1
fi
echo "check-size: OK — under 8 MB"
