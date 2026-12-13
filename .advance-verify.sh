#!/usr/bin/env bash
cd /d/vip/AI/code/totalkai || exit 1
COMET_ENV="D:/Users/tao.huang/.codebuddy/skills/comet/scripts/comet-env.sh"
. "$COMET_ENV"
echo "=== build guard --apply ==="
"$COMET_BASH" "$COMET_GUARD" site-secondary-pages build --apply 2>&1 | tail -12
echo "=== state ==="
grep -E '^(phase|verify_mode|verify_result):' openspec/changes/site-secondary-pages/.comet.yaml
