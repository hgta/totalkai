#!/usr/bin/env bash
cd /d/vip/AI/code/totalkai || exit 1
COMET_ENV="D:/Users/tao.huang/.codebuddy/skills/comet/scripts/comet-env.sh"
. "$COMET_ENV"
export COMET_SKIP_BUILD=1
echo "=== build guard --apply (skip redundant build) ==="
"$COMET_BASH" "$COMET_GUARD" site-secondary-pages build --apply 2>&1 | tail -14
echo "=== state ==="
grep -E '^(phase|verify_mode|verify_result):' openspec/changes/site-secondary-pages/.comet.yaml
