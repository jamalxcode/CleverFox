#!/usr/bin/env bash
# Weekly data snapshot (decision 104): one GitHub release per ISO week (tag data-YYYY-Www) holding the built catalog,
# the imports and meta.json, compressed. Kept as release files, not commits, so the repo doesn't grow by ~8 MB a week.
# The first run of each week saves it; later runs that week see the tag and skip. Never blocks a deploy.
# Usage (in the workflow, with GH_TOKEN and GH_REPO set): bash tools/snapshot.sh
set -euo pipefail
[ -f data/catalog.json ] && ls data/imported/*.json >/dev/null 2>&1 || { echo "Nothing to snapshot (no catalog or imports)."; exit 0; }
week="$(date -u +%G-W%V)"; tag="data-$week"
if gh release view "$tag" >/dev/null 2>&1; then echo "Snapshot $tag already saved this week."; exit 0; fi
out="$(mktemp -d)"
gzip -9c data/catalog.json > "$out/catalog-$week.json.gz"
tar -czf "$out/imported-$week.tar.gz" -C data imported
cp data/meta.json "$out/meta-$week.json"
counts="$(node -e 'const m=require("./data/meta.json");const c=m.counts||{};console.log(Object.entries(c).filter(([,v])=>typeof v==="number").map(([k,v])=>`${v} ${k}s`).join(", "))')"
notes="Weekly CleverFox data snapshot, $(date -u +%F) (week $week): ${counts}.

- catalog-$week.json.gz: the full published catalog (gunzip to read).
- imported-$week.tar.gz: everything the scans collected (data/imported/).
- meta-$week.json: counts, freshness and sources.

Metadata only: no model files. Seed records (with research notes) are not included."
gh release create "$tag" --title "Data snapshot $week" --notes "$notes" --latest=false --target "${GITHUB_SHA:-main}" "$out"/*
echo "Saved snapshot $tag: $(du -sh "$out" | cut -f1)."
