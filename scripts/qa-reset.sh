#!/bin/bash
# 重建 QA 实例的数据：只动 data-qa，不碰开发库 data。先停掉 5410 的服务再跑。
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf ./data-qa
export BLOG_ADMIN_PASSWORD="$(.venv/bin/python -c "import json;print(json.load(open('data/qa-credentials.json'))['password'])")"
.venv/bin/flask --app wsgi_qa create-admin sau >/dev/null
.venv/bin/flask --app wsgi_qa seed --danmaku   # QA 要测弹幕开关
