#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
OUT=../index.html
{
  cat a_head.html
  cat b_core.js
  cat c_view.js
  cat d_sim.js
  cat e_ui.js
  cat f_boot.js
  printf '\n</script>\n</body>\n</html>\n'
} > "$OUT"
echo "built $(wc -c < "$OUT") bytes -> $OUT"
