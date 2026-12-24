#!/usr/bin/env bash
# Saves data/imported/*.json to the `data` branch as one overwritten commit (no history growth).
# Uses the credentials actions/checkout already set up, so the token never appears in a URL or an error message.
# Usage (in the workflow): bash tools/save-data.sh "<commit message>"
#
# Safety (the branch is overwritten, so a bad save would lose the catalog): before pushing it reads the branch
# as it is and refuses to save when
#  - the branch exists but can't be read (a network or auth error is never taken for "no branch yet");
#  - a file on the branch is missing here (the restore failed or a tool deleted it);
#  - the imports as a whole, or one of the catalog files, are under half their size on the branch.
# SAVE_DATA_ALLOW_SHRINK=1 saves anyway (for a deliberate clean-up, by hand). DATA_REMOTE and SAVE_DATA_WORK
# override the remote and the work folder (tests only).
set -euo pipefail
ls data/imported/*.json >/dev/null 2>&1 || { echo "No imports to save."; exit 0; }
src="$PWD/data/imported"
remote="${DATA_REMOTE:-https://github.com/${GITHUB_REPOSITORY}.git}"
work="${SAVE_DATA_WORK:-/tmp/data}"
header="$(git config --get http.https://github.com/.extraheader || true)"
gitr() { git -c http.https://github.com/.extraheader="$header" "$@"; }
SHRINK_PCT=50
CATALOG_FILES="models.json datasets.json apps-researched.json hosts-researched.json providers.json"

rm -rf "$work" && mkdir -p "$work/imported" && cp "$src"/*.json "$work/imported/"
cd "$work" && git init -q -b data

# What's on the branch now.
set +e; gitr ls-remote --exit-code --heads "$remote" data >/dev/null; rc=$?; set -e
if [ "$rc" -eq 2 ]; then
  echo "No data branch yet: first save."
elif [ "$rc" -ne 0 ]; then
  echo "::error::Could not read the data branch (git ls-remote exit $rc); not saving, so the catalog there is kept."; exit 1
else
  gitr fetch -q --depth 1 "$remote" data || { echo "::error::Could not fetch the data branch; not saving."; exit 1; }
  problems=""; prev_total=0; new_total=0
  while IFS=$'\t' read -r meta path; do
    size="${meta##* }"; name="${path#imported/}"
    case "$name" in *.json) ;; *) continue ;; esac
    case "$name" in */*) continue ;; esac
    prev_total=$((prev_total + size))
    if [ ! -f "imported/$name" ]; then problems="$problems\n- $name is on the data branch but missing here"; continue; fi
    now=$(wc -c < "imported/$name")
    for c in $CATALOG_FILES; do
      if [ "$c" = "$name" ] && [ $((now * 100)) -lt $((size * SHRINK_PCT)) ]; then problems="$problems\n- $name shrank from $size to $now bytes"; fi
    done
  done < <(git ls-tree -r -l FETCH_HEAD imported/)
  for f in imported/*.json; do new_total=$((new_total + $(wc -c < "$f"))); done
  if [ "$prev_total" -gt 0 ] && [ $((new_total * 100)) -lt $((prev_total * SHRINK_PCT)) ]; then problems="$problems\n- the imports shrank from $prev_total to $new_total bytes"; fi
  if [ -n "$problems" ]; then
    if [ "${SAVE_DATA_ALLOW_SHRINK:-}" = "1" ]; then
      printf "Saving anyway (SAVE_DATA_ALLOW_SHRINK=1):%b\n" "$problems"
    else
      printf "::error::Not saving: the imports look incomplete next to the data branch, which is kept as it is:%b\n" "$problems"; exit 1
    fi
  fi
fi

git add -A
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -q -m "${1:-Imported data} ($(date -u +%F))"
gitr push -q -f "$remote" data
echo "Saved $(ls imported | wc -l) files to the data branch."
