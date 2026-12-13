#!/usr/bin/env bash
cd /d/vip/AI/code/totalkai || exit 1
COMET_ENV="D:/Users/tao.huang/.codebuddy/skills/comet/scripts/comet-env.sh"
. "$COMET_ENV"
echo "=== guard build --apply (skip build, verified independently) ==="
COMET_SKIP_BUILD=1 "$COMET_BASH" "$COMET_GUARD" evaluation-concepts-content build --apply 2>&1 | tail -20
echo "=== state ==="
grep -E '^(phase|verify_result|build_mode|isolation|tdd_mode|review_mode):' openspec/changes/evaluation-concepts-content/.comet.yaml
echo "=== next ==="
"$COMET_BASH" "$COMET_STATE" next evaluation-concepts-content 2>&1 | tail -3
