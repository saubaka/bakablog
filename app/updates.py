"""GitHub release and changelog update checker for the admin About page."""
import json
import re
import urllib.error
import urllib.request

from .timeutil import local, now

DEFAULT_REPO = 'saubaka/bakablog'
REPO_RE = re.compile(r'^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$')
_VER_HEAD_RE = re.compile(r'^##\s+(v[\d.]+)\s*(?:·\s*(.*))?$')


def parse_version(v: str) -> tuple[int, ...]:
    """Parse a tag or version string like 'v0.3.21' into a tuple of ints."""
    s = str(v or '').strip().lstrip('vV')
    m = re.match(r'^(\d+(?:\.\d+)*)', s)
    if not m:
        return (0,)
    return tuple(int(x) for x in m.group(1).split('.'))


def _clean_ver(v: str) -> str:
    t = parse_version(v)
    return '.'.join(str(x) for x in t) if t != (0,) else str(v or '').strip().lstrip('vV')


def parse_changelog(text: str) -> list[dict]:
    """Parse markdown CHANGELOG sections into [{'version', 'date', 'items'}]."""
    out, cur = [], None
    for line in str(text or '').splitlines():
        m = _VER_HEAD_RE.match(line.strip())
        if m:
            cur = {'version': m.group(1), 'date': (m.group(2) or '').strip(), 'items': []}
            out.append(cur)
        elif cur is not None:
            s = line.strip()
            if s.startswith('- '):
                item = s[2:].strip()
                if item:
                    cur['items'].append(item)
    return out


def _parse_body_items(body: str) -> list[str]:
    bullets, lines = [], []
    for raw in str(body or '').splitlines():
        s = raw.strip()
        if not s or s.startswith('#'):
            continue
        if re.match(r'^[-*•]\s+', s):
            item = re.sub(r'^[-*•]\s+', '', s).strip()[:240]
            if item:
                bullets.append(item)
        else:
            lines.append(s[:240])
    picked = bullets or lines
    return picked[:12]


def _fetch(url: str, headers: dict | None = None, timeout: float = 6.0) -> tuple[int, str]:
    req = urllib.request.Request(url, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            return getattr(resp, 'status', 200), raw.decode('utf-8', errors='replace')
    except urllib.error.HTTPError as e:
        return int(e.code), ''


def _fetch_remote_changelog(repo: str, headers: dict, timeout: float) -> list[dict]:
    for branch in ('HEAD', 'main'):
        code, text = _fetch(f'https://raw.githubusercontent.com/{repo}/{branch}/CHANGELOG.md', headers, timeout)
        if code == 200 and text.strip():
            parsed = parse_changelog(text)
            if parsed:
                return parsed
    return []


def check_github(current_version: str, repo: str = DEFAULT_REPO, timeout: float = 6.0) -> dict:
    """Check GitHub Releases (with CHANGELOG.md fallback) for newer versions."""
    repo = str(repo or DEFAULT_REPO).strip()
    current = str(current_version or '').strip().lstrip('vV')
    meta = {
        'repo': repo,
        'repo_url': f'https://github.com/{repo}',
        'releases_url': f'https://github.com/{repo}/releases',
        'checked_at': local(now()).strftime('%Y-%m-%d %H:%M'),
        'checked_for': current,
    }
    if not REPO_RE.match(repo):
        return {**meta, 'ok': False, 'status': 'error', 'error': '仓库格式不对', 'has_update': False, 'latest': current, 'pending': []}

    ua = f'BakaBlog/{current or "0"}'
    api_headers = {'Accept': 'application/vnd.github+json', 'User-Agent': ua}
    raw_headers = {'User-Agent': ua}

    entries = []
    source = 'releases'
    api_code = 0
    net_err = ''

    try:
        api_code, api_body = _fetch(f'https://api.github.com/repos/{repo}/releases?per_page=20', api_headers, timeout)
        if api_code == 200 and api_body:
            data = json.loads(api_body)
            if isinstance(data, list):
                for r in data:
                    if not isinstance(r, dict) or r.get('draft'):
                        continue
                    tag = str(r.get('tag_name') or r.get('name') or '').strip()
                    ver_t = parse_version(tag)
                    if ver_t == (0,):
                        continue
                    ver_num = _clean_ver(tag)
                    pub = str(r.get('published_at') or r.get('created_at') or '')[:10].replace('-', '.')
                    entries.append({
                        'version': 'v' + ver_num,
                        'date': pub,
                        'items': _parse_body_items(r.get('body') or ''),
                        'url': str(r.get('html_url') or meta['releases_url']),
                        'prerelease': bool(r.get('prerelease')),
                    })
    except (OSError, TimeoutError, json.JSONDecodeError, ValueError) as e:
        net_err = str(e)

    need_cl = (not entries) or any(not e['items'] for e in entries)
    cl_entries: list[dict] = []
    if need_cl and api_code != 403:
        try:
            cl_entries = _fetch_remote_changelog(repo, raw_headers, timeout)
        except (OSError, TimeoutError, ValueError) as e:
            if not net_err:
                net_err = str(e)

    if not entries and cl_entries:
        source = 'changelog'
        cl_url = f'{meta["repo_url"]}/blob/HEAD/CHANGELOG.md'
        entries = [{**c, 'url': cl_url, 'prerelease': False} for c in cl_entries if parse_version(c['version']) != (0,)]
    elif entries and cl_entries:
        by_ver = {parse_version(c['version']): c for c in cl_entries}
        for e in entries:
            if not e['items']:
                m = by_ver.get(parse_version(e['version']))
                if m and m.get('items'):
                    e['items'] = list(m['items'])
                    if not e['date'] and m.get('date'):
                        e['date'] = m['date']

    if not entries:
        if api_code == 403:
            msg = 'GitHub 请求太频繁，请稍后再试'
        elif api_code == 404:
            msg = '仓库暂无发布记录或未公开'
        elif net_err or api_code == 0:
            msg = '连不上 GitHub，请检查网络'
        elif api_code == 200:
            msg = '仓库暂无已发布版本'
        else:
            msg = f'检查更新失败（{api_code}）'
        return {**meta, 'ok': False, 'status': 'error', 'error': msg, 'has_update': False, 'latest': current, 'pending': []}

    entries.sort(key=lambda e: parse_version(e['version']), reverse=True)
    dedup, seen = [], set()
    for e in entries:
        vt = parse_version(e['version'])
        if vt not in seen:
            seen.add(vt)
            dedup.append(e)

    cur_t = parse_version(current)
    latest_ver = _clean_ver(dedup[0]['version']) if dedup else current
    pending = [e for e in dedup if parse_version(e['version']) > cur_t]
    has_update = bool(pending)
    return {
        **meta,
        'ok': True,
        'status': 'update' if has_update else 'latest',
        'source': source,
        'latest': latest_ver,
        'has_update': has_update,
        'pending': pending,
        'error': '',
    }
