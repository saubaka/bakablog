#!/usr/bin/env bash
# 把站点部署到服务器（一个 Docker 容器）。
# 先在服务器上构建新镜像，换上后在服务器本机检查；检查不通过就退回上一个版本（第一次部署则停掉）。
# 成功后只留当前版本的镜像，服务器上不留旧镜像和旧源码。
# 用法：scripts/deploy.sh            （默认服务器 zouter-4C8G，可用 DEPLOY_HOST 换）
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-zouter-4C8G}"
DIR=/opt/bakablog
VERSION="$(sed -n "s/^VERSION = '\(.*\)'/\1/p" app/version.py)"
[ -n "$VERSION" ] || { echo "读不到版本号（app/version.py）"; exit 1; }
echo "部署 v$VERSION → $HOST:$DIR"

# 1. 上传运行需要的文件（不带数据、测试、文档）到 src.new
echo "· 上传"
# macOS 的 tar 默认会把扩展属性打进包里，服务器的 tar 不认识会一直警告，所以去掉
NOMETA=""; tar --version 2>/dev/null | grep -q bsdtar && NOMETA="--no-mac-metadata --no-xattrs"
COPYFILE_DISABLE=1 tar $NOMETA -czf - --exclude='__pycache__' --exclude='*.pyc' --exclude='.DS_Store' \
    Dockerfile compose.yaml .dockerignore requirements.txt wsgi.py CHANGELOG.md app \
  | ssh "$HOST" "set -e; mkdir -p $DIR/data; chown 1000:1000 $DIR/data; rm -rf $DIR/src.new; mkdir -p $DIR/src.new; tar -xzf - -C $DIR/src.new"

# 2. 构建、换上、检查、必要时退回
ssh "$HOST" "VERSION='$VERSION' DIR='$DIR' bash -s" <<'REMOTE'
set -euo pipefail
cd "$DIR"
# 无论在哪一步停下，都不在服务器上留下没用完的上传目录和临时标签
trap 'rm -rf "$DIR/src.new" "$DIR/src.fail"; docker image rm bakablog:previous >/dev/null 2>&1 || true' EXIT

# 正在跑的版本先按名字另打一个标签，退回时用。要在构建之前打：同一个版本号重新部署时，构建会把这个名字挪到新镜像上。
# （按名字打，不按镜像 ID：这台服务器的 Docker 用 containerd 存镜像，容器详情里的 ID 不能直接拿来打标签）
PREVREF=""
if docker inspect bakablog >/dev/null 2>&1; then
  PREVREF="$(docker inspect --format '{{.Config.Image}}' bakablog)"
  docker tag "$PREVREF" bakablog:previous 2>/dev/null || PREVREF=""
fi

echo "· 构建镜像 bakablog:$VERSION"
docker build --quiet --tag "bakablog:$VERSION" src.new >/dev/null

echo "· 换上新容器"
rm -rf src.old
if [ -d src ]; then mv src src.old; fi
mv src.new src
BLOG_VERSION="$VERSION" docker compose -f src/compose.yaml up -d --no-build --remove-orphans

echo "· 检查"
ok=0
for _ in $(seq 1 40); do
  # 容器刚起来的一两秒会拒绝连接，所以不出声地重试
  if curl -fs -o /dev/null --max-time 3 http://127.0.0.1:8080/robots.txt \
     && curl -fs -o /dev/null --max-time 5 http://127.0.0.1:8080/ \
     && curl -fs -o /dev/null --max-time 5 http://127.0.0.1:8080/blog; then ok=1; break; fi
  sleep 1
done

if [ "$ok" != 1 ]; then
  echo "✗ 检查没通过，最近的日志："
  docker logs --tail 40 bakablog 2>&1 || true
  if [ -n "$PREVREF" ] && [ -d src.old ]; then
    mv src src.fail && mv src.old src
    docker tag bakablog:previous "$PREVREF"
    BLOG_VERSION="${PREVREF#bakablog:}" docker compose -f src/compose.yaml up -d --no-build
    # 新镜像要等坏容器换下来之后才删得掉
    [ "$PREVREF" = "bakablog:$VERSION" ] || docker image rm "bakablog:$VERSION" >/dev/null 2>&1 || true
    echo "已退回 $PREVREF"
  else
    docker compose -f src/compose.yaml down
    docker image rm "bakablog:$VERSION" >/dev/null 2>&1 || true
    echo "已停下（第一次部署，没有可退回的版本）"
  fi
  docker image prune --force --filter label=app=bakablog >/dev/null
  exit 1
fi

# 3. 收拾：旧源码、旧镜像都不留
rm -rf src.old
for tag in $(docker images bakablog --format '{{.Tag}}'); do
  [ "$tag" = "$VERSION" ] || [ "$tag" = previous ] || docker image rm "bakablog:$tag" >/dev/null 2>&1 || true
done
docker image rm bakablog:previous >/dev/null 2>&1 || true
docker image prune --force --filter label=app=bakablog >/dev/null
echo "✓ v$VERSION 已上线"
REMOTE
