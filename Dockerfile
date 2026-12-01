# sauのblog：一个容器跑整个站点。数据（数据库、图片、备份、密钥）都在挂载的 /data 里。
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    BLOG_DATA=/data

# 分享图里的中文要用的字体
RUN apt-get update \
 && apt-get install -y --no-install-recommends fonts-noto-cjk \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt ./
RUN pip install -r requirements.txt gunicorn==23.0.0

COPY app ./app
COPY wsgi.py CHANGELOG.md ./

RUN useradd --uid 1000 --no-create-home --shell /usr/sbin/nologin blog \
 && mkdir -p /data && chown blog:blog /data
USER blog

LABEL app=bakablog
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/robots.txt', timeout=4)"

# --preload：应用在主进程里只建一次（密钥、数据库迁移、安装口令），再分给各个工作进程
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "4", "--preload", \
     "--timeout", "120", "--access-logfile", "-", "--forwarded-allow-ips", "*", "wsgi:app"]
