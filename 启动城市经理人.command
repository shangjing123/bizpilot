#!/bin/zsh
set -eu
cd -- "$(dirname -- "$0")"
url='http://127.0.0.1:18765/login/'
is_bizpilot_city() {
  /usr/bin/curl -fsS --max-time 2 "$url" 2>/dev/null | /usr/bin/grep -q '<title>登录 · 商拓副驾</title>'
}
if is_bizpilot_city; then
  /usr/bin/open "$url"
  exit 0
fi
if ! command -v python3 >/dev/null; then
  echo '本机需要 Python 3.9 以上版本。'
  exit 1
fi
PYTHON="$(command -v python3)"
"$PYTHON" -I -B -c 'import runpy,sys,os; sys.path.insert(0,os.getcwd());runpy.run_path("bizpilot.py",run_name="__main__")' serve --port 18765 &
city_pid=$!
trap 'kill -TERM "$city_pid" 2>/dev/null || true' EXIT
for i in {1..40}; do
  if is_bizpilot_city; then
    echo '商拓副驾已启动。保持此窗口打开，按 Control + C 可以停止。'
    /usr/bin/open "$url"
    wait "$city_pid"
    exit 0
  fi
  /bin/sleep 0.25
done
echo '工作台未启动，请检查本机端口 18765 是否已被占用。'
exit 1
