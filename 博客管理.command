#!/bin/bash
# saubaka BLOG · 本机管理
# 双击打开菜单。也可以在终端里直接用：
#   ./博客管理.command start | stop | restart [dev|qa|all]
#   ./博客管理.command status
#   ./博客管理.command open | admin | log [dev|qa]
#   ./博客管理.command backup | test | reset-qa | install
# 网站在后台运行，关掉这个窗口不会停掉它们；日志和进程号在 .run/ 里。

cd "$(dirname "$0")" || exit 1
ROOT="$(pwd -P)"
PY="$ROOT/.venv/bin/python"
RUN="$ROOT/.run"
DEV_PORT="${BLOG_DEV_PORT:-5400}"
QA_PORT="${BLOG_QA_PORT:-5410}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
mkdir -p "$RUN"

if [ -t 1 ]; then
  B=$'\033[1m'; DIM=$'\033[2m'; GR=$'\033[32m'; RD=$'\033[31m'; YE=$'\033[33m'; BL=$'\033[36m'; NC=$'\033[0m'
else
  B=''; DIM=''; GR=''; RD=''; YE=''; BL=''; NC=''
fi
ok()   { printf '  %s✓%s %s\n' "$GR" "$NC" "$*"; }
warn() { printf '  %s!%s %s\n' "$YE" "$NC" "$*"; }
bad()  { printf '  %s✗%s %s\n' "$RD" "$NC" "$*"; }
note() { printf '  %s%s%s\n' "$DIM" "$*" "$NC"; }

port_of() { if [ "$1" = qa ]; then echo "$QA_PORT"; else echo "$DEV_PORT"; fi; }
app_of()  { if [ "$1" = qa ]; then echo wsgi_qa; else echo wsgi; fi; }
name_of() { if [ "$1" = qa ]; then echo 'QA 站'; else echo '开发站'; fi; }
url_of()  { echo "http://localhost:$(port_of "$1")"; }
version() { sed -n "s/^VERSION = '\(.*\)'/\1/p" "$ROOT/app/version.py" 2>/dev/null; }

pname() { basename "$(ps -o comm= -p "$1" 2>/dev/null)" 2>/dev/null; }
listener() { lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null | head -n 1; }

# 端口上的进程是不是这个博客：命令里是 flask 加对应的 app，而且是在这个文件夹里启动的
ours() {
  local pid="$1" app="$2" cmd cwd
  cmd="$(ps -o command= -p "$pid" 2>/dev/null)"
  case "$cmd" in *flask*"--app $app "*) ;; *) return 1 ;; esac
  cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1)"
  cwd="$(printf '%b' "$cwd")"
  [ "$cwd" = "$ROOT" ]
}

need_venv() {
  [ -x "$PY" ] && return 0
  bad '还没有运行环境（.venv），先选「安装 / 更新依赖」'
  return 1
}

up() { local code; code="$(curl -s -o /dev/null -m 2 -w '%{http_code}' "http://127.0.0.1:$1/" 2>/dev/null)"; [ -n "$code" ] && [ "$code" != 000 ]; }

start_one() {
  local w="$1" port app name pid log i
  port="$(port_of "$w")"; app="$(app_of "$w")"; name="$(name_of "$w")"; log="$RUN/$w.log"
  need_venv || return 1
  pid="$(listener "$port")"
  if [ -n "$pid" ]; then
    if ours "$pid" "$app"; then ok "$name 已经在运行：$(url_of "$w")"; return 0; fi
    bad "端口 $port 被别的程序占着（PID $pid · $(pname "$pid")），$name 没有启动"
    return 1
  fi
  if [ "$w" = qa ] && [ ! -f "$ROOT/data-qa/blog.sqlite3" ]; then
    note 'QA 站还没有数据，先建一份示例数据'
    qa_seed || return 1
  fi
  printf '\n==== %s 启动 %s ====\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$name" >>"$log"
  nohup "$PY" -m flask --app "$app" run --host 127.0.0.1 --port "$port" --no-reload >>"$log" 2>&1 </dev/null &
  pid=$!
  echo "$pid" >"$RUN/$w.pid"
  disown "$pid" 2>/dev/null
  for i in $(seq 1 60); do
    if up "$port"; then ok "$name 已启动：$(url_of "$w")"; return 0; fi
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.25
  done
  bad "$name 没能启动，日志最后几行："
  tail -n 15 "$log" | sed 's/^/    /'
  return 1
}

stop_one() {
  local w="$1" port app name pid i
  port="$(port_of "$w")"; app="$(app_of "$w")"; name="$(name_of "$w")"
  pid="$(listener "$port")"
  if [ -z "$pid" ]; then note "$name 没在运行"; rm -f "$RUN/$w.pid"; return 0; fi
  if ! ours "$pid" "$app"; then
    bad "端口 $port 上不是本站（PID $pid · $(pname "$pid")），没有动它"
    return 1
  fi
  kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do kill -0 "$pid" 2>/dev/null || break; sleep 0.15; done
  kill -0 "$pid" 2>/dev/null && kill -9 "$pid" 2>/dev/null
  rm -f "$RUN/$w.pid"
  ok "$name 已停止"
}

restart_one() { stop_one "$1" && start_one "$1"; }

targets() { case "$1" in qa) echo qa ;; all) echo dev qa ;; *) echo dev ;; esac; }

state_line() {
  local w="$1" port pid label
  port="$(port_of "$w")"; pid="$(listener "$port")"
  if [ "$w" = qa ]; then label='QA 站 '; else label='开发站'; fi
  if [ -z "$pid" ]; then
    printf '  %s  %s○ 已停止%s\n' "$label" "$DIM" "$NC"
  elif ours "$pid" "$(app_of "$w")"; then
    printf '  %s  %s● 运行中%s  %s%s%s\n' "$label" "$GR" "$NC" "$BL" "$(url_of "$w")" "$NC"
  else
    printf '  %s  %s! 端口 %s 被别的程序占着%s\n' "$label" "$YE" "$port" "$NC"
  fi
}

no_admin() {
  [ -x "$PY" ] || return 1
  "$PY" - "$ROOT/data/blog.sqlite3" <<'PYEOF' 2>/dev/null
import sqlite3, sys, os
p = sys.argv[1]
if not os.path.exists(p):
    sys.exit(0)
con = sqlite3.connect(f'file:{p}?mode=ro', uri=True)
try:
    n = con.execute('SELECT COUNT(*) FROM users').fetchone()[0]
except sqlite3.Error:
    n = 0
sys.exit(0 if n == 0 else 1)
PYEOF
}

status() {
  state_line dev
  state_line qa
  if no_admin; then warn '开发站还没有管理员：打开后台创建，安装口令在菜单「k」'; fi
}

ensure_running() {
  local w="$1"
  ours_running "$w" && return 0
  start_one "$w"
}
ours_running() { local pid; pid="$(listener "$(port_of "$1")")"; [ -n "$pid" ] && ours "$pid" "$(app_of "$1")"; }

open_site() {
  local w="$1" path="$2"
  ensure_running "$w" || return 1
  open "$(url_of "$w")$path"
  ok "已在浏览器打开 $(url_of "$w")$path"
}

show_log() {
  local w="$1" log="$RUN/$1.log"
  if [ ! -f "$log" ]; then note "$(name_of "$w") 还没有日志"; return 0; fi
  printf '  %s%s 日志（最后 40 行）%s\n' "$B" "$(name_of "$w")" "$NC"
  tail -n 40 "$log" | sed 's/^/    /'
}

follow_log() {
  local log="$RUN/$1.log"
  [ -f "$log" ] || { note "$(name_of "$1") 还没有日志"; return 0; }
  note '实时日志，按 Ctrl+C 返回'
  trap 'true' INT
  tail -n 20 -f "$log"
  trap - INT
  echo
}

backup() {
  need_venv || return 1
  local f
  f="$("$PY" -m flask --app wsgi backup 2>&1 | tail -n 1)"
  if [ -f "$ROOT/data/backups/$f" ]; then
    ok "已备份：data/backups/$f"
    if [ "$1" = reveal ]; then open -R "$ROOT/data/backups/$f"; fi
  else
    bad "备份失败：$f"; return 1
  fi
}

qa_seed() {
  if [ ! -f "$ROOT/data/qa-credentials.json" ]; then
    bad '缺少 data/qa-credentials.json（QA 站的管理员账号），没法建 QA 数据'
    return 1
  fi
  if bash "$ROOT/scripts/qa-reset.sh" >/dev/null 2>"$RUN/qa-reset.err"; then
    ok 'QA 数据已重建'
  else
    bad 'QA 数据重建失败：'; sed 's/^/    /' "$RUN/qa-reset.err"; return 1
  fi
}

reset_qa() {
  need_venv || return 1
  local was=0
  ours_running qa && was=1
  if [ "$was" = 1 ]; then stop_one qa || return 1; fi
  qa_seed || return 1
  if [ "$was" = 1 ]; then start_one qa; fi
}

run_tests() {
  need_venv || return 1
  if ! "$PY" -m pytest --version >/dev/null 2>&1; then bad '没装 pytest，先选「安装 / 更新依赖」'; return 1; fi
  "$PY" -m pytest -q
}

find_uv() {
  command -v uv 2>/dev/null && return 0
  local p
  for p in "$HOME/.local/bin/uv" "$HOME/.cargo/bin/uv" /opt/homebrew/bin/uv /usr/local/bin/uv; do
    [ -x "$p" ] && { echo "$p"; return 0; }
  done
  return 1
}

install_deps() {
  local uv
  uv="$(find_uv)" || { bad '没找到 uv。装好 uv 之后再选这一项：https://docs.astral.sh/uv/'; return 1; }
  if [ ! -x "$PY" ]; then
    "$uv" venv --python 3.12 "$ROOT/.venv" || { bad '建 .venv 失败'; return 1; }
  fi
  if "$uv" pip install --python "$PY" -r "$ROOT/requirements.txt" pytest; then
    ok '依赖已装好'
  else
    bad '安装失败'; return 1
  fi
}

setup_token() {
  need_venv || return 1
  local out
  out="$("$PY" -m flask --app wsgi setup-token 2>&1 | tail -n 1)"
  case "$out" in
    *已经有管理员*) note '已经有管理员了，用不到安装口令' ;;
    *) printf '    %s\n' "$out"; note '打开后台创建管理员时填这个口令' ;;
  esac
}

confirm() { local a; read -r -p "  $1 [y/N] " a; [ "$a" = y ] || [ "$a" = Y ]; }

pick_site() {
  local a
  read -r -p "  哪个站？1 开发站（默认）· 2 QA 站：" a
  if [ "$a" = 2 ]; then echo qa; else echo dev; fi
}

pause() { echo; read -rsn1 -p "  ${DIM}按任意键返回菜单${NC}" _ || { echo; exit 0; }; echo; }

menu() {
  printf '\033]0;saubaka BLOG 管理\007'
  while true; do
    clear
    printf '\n  %ssaubaka BLOG%s  %sv%s · %s%s\n' "$B" "$NC" "$DIM" "$(version)" "$ROOT" "$NC"
    printf '  %s────────────────────────────────────────%s\n' "$DIM" "$NC"
    status
    printf '  %s────────────────────────────────────────%s\n' "$DIM" "$NC"
    printf '   %s1%s 启动开发站    %s2%s 停止开发站    %s3%s 重启开发站\n' "$B" "$NC" "$B" "$NC" "$B" "$NC"
    printf '   %s4%s 启动 QA 站    %s5%s 停止 QA 站    %s6%s 重启 QA 站\n' "$B" "$NC" "$B" "$NC" "$B" "$NC"
    printf '   %sa%s 全部启动      %ss%s 全部停止\n' "$B" "$NC" "$B" "$NC"
    printf '   %s7%s 打开前台      %s8%s 打开后台      %s9%s 看日志\n' "$B" "$NC" "$B" "$NC" "$B" "$NC"
    printf '   %sb%s 立即备份      %sr%s 重置 QA 数据  %st%s 跑测试\n' "$B" "$NC" "$B" "$NC" "$B" "$NC"
    printf '   %si%s 安装 / 更新依赖                %sk%s 安装口令\n' "$B" "$NC" "$B" "$NC"
    printf '   %sq%s 退出 %s（网站会继续在后台运行）%s\n\n' "$B" "$NC" "$DIM" "$NC"
    read -rsn1 -p '  选择：' c || { echo; exit 0; }
    echo "$c"; echo
    case "$c" in
      1) start_one dev ;;
      2) stop_one dev ;;
      3) restart_one dev ;;
      4) start_one qa ;;
      5) stop_one qa ;;
      6) restart_one qa ;;
      a|A) start_one dev; start_one qa ;;
      s|S) stop_one dev; stop_one qa ;;
      7) open_site "$(pick_site)" / ;;
      8) open_site "$(pick_site)" /admin/ ;;
      9) w="$(pick_site)"; show_log "$w"; echo; if confirm '看实时日志？'; then follow_log "$w"; fi ;;
      b|B) backup reveal ;;
      r|R) if confirm 'data-qa 里的数据会全部换成示例数据，继续？'; then reset_qa; fi ;;
      t|T) run_tests ;;
      i|I) install_deps ;;
      k|K) setup_token ;;
      q|Q) echo; exit 0 ;;
      '') continue ;;
      *) warn "没有「$c」这一项" ;;
    esac
    pause
  done
}

usage() {
  cat <<EOF
用法：$(basename "$0") [命令] [dev|qa|all]
  start | stop | restart [dev|qa|all]   启动 / 停止 / 重启，默认 dev
  status                                两个站的状态
  open | admin [dev|qa]                 在浏览器打开前台 / 后台
  log [dev|qa]                          日志最后 40 行
  backup                                备份开发站的数据
  reset-qa                              重建 QA 站的示例数据
  test                                  跑后端测试
  install                               安装 / 更新依赖
不带命令时打开菜单。
EOF
}

case "$1" in
  '') menu ;;
  start)   for w in $(targets "$2"); do start_one "$w"; done ;;
  stop)    for w in $(targets "$2"); do stop_one "$w"; done ;;
  restart) for w in $(targets "$2"); do restart_one "$w"; done ;;
  status)  status ;;
  open)    open_site "$(targets "$2" | cut -d' ' -f1)" / ;;
  admin)   open_site "$(targets "$2" | cut -d' ' -f1)" /admin/ ;;
  log)     show_log "$(targets "$2" | cut -d' ' -f1)" ;;
  backup)  backup ;;
  reset-qa) reset_qa ;;
  test)    run_tests ;;
  install) install_deps ;;
  -h|--help|help) usage ;;
  *) usage; exit 1 ;;
esac
