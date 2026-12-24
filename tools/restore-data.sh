#!/usr/bin/env bash
# Restores data/imported/ from the `data` branch before a run (the workflow's first data step).
# Only a branch that really doesn't exist yet (git ls-remote exit 2) lets the run go on empty; any other failure
# (network, auth, a broken archive) stops the run, so a scan never starts from nothing and saves partial imports
# over the catalog. Usage: bash tools/restore-data.sh   (DATA_REMOTE and RETRY_SECONDS: tests only)
set -euo pipefail
remote="${DATA_REMOTE:-origin}"
mkdir -p data/imported
rc=0
for try in 1 2 3; do
  set +e; git ls-remote --exit-code --heads "$remote" data >/dev/null; rc=$?; set -e
  [ "$rc" -eq 0 ] || [ "$rc" -eq 2 ] && break
  echo "Could not reach the data branch (git ls-remote exit $rc), try $try of 3"; [ "$try" -lt 3 ] && sleep $((try * ${RETRY_SECONDS:-5}))
done
if [ "$rc" -eq 2 ]; then echo "No data branch yet."; exit 0; fi
if [ "$rc" -ne 0 ]; then echo "::error::Could not read the data branch; stopping so a partial import never replaces the catalog."; exit 1; fi
git fetch -q --depth 1 "$remote" data
git archive FETCH_HEAD imported | tar -x -C data
ls data/imported/*.json >/dev/null 2>&1 || { echo "::error::The data branch has no imports; stopping."; exit 1; }
ls -la data/imported
