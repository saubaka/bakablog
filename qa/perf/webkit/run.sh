#!/bin/bash
# Record the site in WebKit (the engine of Safari), frame by frame. Chrome, headless or not, does not show what Safari
# shows: in 2026-11 Safari cut the old page of a view transition away at once and redrew the new one only every few
# frames, while Chrome was smooth. Uses Playwright's WebKit build already in ~/Library/Caches/ms-playwright (no package
# installed) and ScreenCaptureKit, which needs the Screen Recording permission (the capture works with the window
# covered by other windows). A WebKit window opens for the length of the recording and closes again.
#   qa/perf/webkit/run.sh <out dir> <seconds> '<steps json>' [upstream, default the QA site]
#   START=<path> opens that page first (default /). The admin: UP_COOKIE="$(.venv/bin/python qa/perf/webkit/login.py)"
#   START='/admin/#/posts' (the proxy logs in for the browser; see login.py)
#   steps: [["selector", ms], ["!selector", ms], ["@/path", ms], ...]  (! scrolls it into view instead of clicking,
#          @ follows a link to that path, e.g. a missing page; "~600" scrolls 600 px further smoothly, "#0" jumps there)
#   then: .venv/bin/python qa/perf/webkit/timeline.py <out dir>     (bursts of change, biggest one-frame jumps, stalls)
#         .venv/bin/python qa/perf/webkit/sheet.py <out dir> <png> <from ms> <to ms>
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
OUT=$1; SECS=$2; STEPS=$3; UP=${4:-http://127.0.0.1:5410}
WK=$(ls -d "$HOME"/Library/Caches/ms-playwright/webkit-* 2>/dev/null | tail -1)
[ -d "$WK/Playwright.app" ] || { echo "no Playwright WebKit build in ~/Library/Caches/ms-playwright"; exit 1; }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/blog-wk-XXXXXX")
trap 'pkill -f "Playwright.*--user-data-dir=$TMP/profile" 2>/dev/null; [ -n "${PX:-}" ] && kill $PX 2>/dev/null; rm -rf "$TMP"' EXIT
swiftc -O "$HERE/cap.swift" -o "$TMP/cap" 2>/dev/null || { echo "swiftc failed (Xcode command line tools?)"; exit 1; }
rm -rf "$OUT"; mkdir -p "$OUT"; : > "$OUT.log"
"$ROOT/.venv/bin/python" "$HERE/proxy.py" 5420 "$UP" "$STEPS" "$OUT.log" & PX=$!; disown $PX
sleep 1
open -n -a "$WK/Playwright.app" --env DYLD_FRAMEWORK_PATH="$WK" --env DYLD_LIBRARY_PATH="$WK" --args --user-data-dir="$TMP/profile" "http://127.0.0.1:5420${START:-/}"
for _ in $(seq 1 50); do grep -q '"x"' "$OUT.log" && break; sleep .2; done
# our own window: another Playwright WebKit (headless, from some other project) may be running too, so look for the
# profile folder made for this recording, not just the program
PID=$(pgrep -f "Playwright.*--user-data-dir=$TMP/profile" | head -1)
[ -n "$PID" ] || { echo "WebKit did not start"; exit 1; }
"$TMP/cap" "$PID" "$SECS" "$OUT"
grep -o '"m":"[^"]*"' "$OUT.log" | grep -i missing
