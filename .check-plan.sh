#!/usr/bin/env bash
cd /d/vip/AI/code/totalkai || exit 1
PLAN="docs/superpowers/plans/2026-12-13-site-secondary-pages.md"
echo "=== before ==="
grep -c '^\- \[ \] \*\*Step' "$PLAN"
# 勾选所有已完成的 Step 任务
sed -i 's/^- \[ \] \*\*Step/- [x] **Step/g' "$PLAN"
echo "=== after ==="
echo "remaining unchecked: $(grep -c '^\- \[ \]' "$PLAN" || echo 0)"
echo "checked: $(grep -c '^\- \[x\]' "$PLAN")"
