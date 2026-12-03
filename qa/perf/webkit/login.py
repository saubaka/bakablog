# Logs in to the QA site's admin with the QA account (data/qa-credentials.json) and writes the session's Cookie header
# to stdout, for the proxy to send with every request (UP_COOKIE), so the admin can be recorded in WebKit too. The
# value is a login: hand it straight to the proxy, do not show or keep it.
#   UP_COOKIE="$(.venv/bin/python qa/perf/webkit/login.py [upstream])" START='/admin/#/posts' qa/perf/webkit/run.sh ...
import http.cookiejar
import json
import os
import re
import sys
import urllib.parse
import urllib.request

UP = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:5410'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
cred = json.load(open(os.path.join(ROOT, 'data', 'qa-credentials.json')))
jar = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
page = op.open(UP + '/admin/login').read().decode()
m = re.search(r'name="csrf" value="([^"]*)"', page)
form = {'username': cred['username'], 'password': cred['password']}
if m:
    form['csrf'] = m.group(1)
r = op.open(UP + '/admin/login', urllib.parse.urlencode(form).encode())
if r.geturl().rstrip('/').endswith('/login') or not any(True for _ in jar):
    sys.exit('login failed')
print('; '.join(f'{c.name}={c.value}' for c in jar))
