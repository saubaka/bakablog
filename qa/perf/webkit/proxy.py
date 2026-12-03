# A local proxy in front of the QA site for the WebKit recordings (run.sh). Full page loads get one more script,
# /__h.js, that waits 5 s and then plays the steps: each step clicks a selector, or scrolls it into view when it starts
# with "!", or follows a link to the path after "@" (made on the page for it, as a missing page has no link), or scrolls
# the page by "~<px>" (smoothly) or to "#<px>", or reloads the whole page with "R" (the steps go on after it), and
# waits the given ms. The script reports the window's place and each step to /__log, written to the log.
# Every picture (/media/) that reaches the proxy is written to the log too ({"media": path}): one the browser had in its
# cache never gets here. SLOW_MEDIA=<ms> holds each picture back that long, to see pictures on their way.
# UP_COOKIE=<Cookie header> is sent upstream with every request instead of the browser's own (login.py makes one for
# the admin). START=<path> in run.sh opens that page first, e.g. '/admin/#/posts'; "@<path>" steps work there too.
# python proxy.py <port> <upstream> <steps json> <log file>
import json
import os
import sys
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT, UP, STEPS, LOG = int(sys.argv[1]), sys.argv[2], sys.argv[3], open(sys.argv[4], 'a')
SLOW = int(os.environ.get('SLOW_MEDIA') or 0) / 1000
JS = """
(() => {
  const log = (m) => fetch('/__log', { method: 'POST', body: JSON.stringify({ m, t: Date.now() }) })
  log({ x: screenX, y: screenY, ow: outerWidth, oh: outerHeight, iw: innerWidth, ih: innerHeight, sdt: CSS.supports('animation-timeline: view()') })
  const steps = %s
  /* after a reload ("R") the steps go on from the next one */
  let i = +(sessionStorage.getItem('__step') || 0)
  setTimeout(function next() {
    if (i >= steps.length) { log('done'); return }
    const [sel, wait] = steps[i++]
    if (sel === 'R') { log('reload'); sessionStorage.setItem('__step', i); location.reload(); return }
    /* "~600" scrolls 600 px further, smoothly ("~-600" back up); "#0" jumps to that place */
    if (sel[0] === '~' || sel[0] === '#') {
      log('scrollby ' + sel)
      if (sel[0] === '~') scrollBy({ top: +sel.slice(1), behavior: 'smooth' }); else scrollTo(0, +sel.slice(1))
      setTimeout(next, wait); return
    }
    const scroll = sel[0] === '!'
    let el
    if (sel[0] === '@') { el = document.createElement('a'); el.href = sel.slice(1); (document.querySelector('#view') || document.body).append(el) }
    else el = document.querySelector(scroll ? sel.slice(1) : sel)
    log((scroll ? 'scroll ' : 'click ') + sel + (el ? '' : ' MISSING'))
    if (el) { if (scroll) el.scrollIntoView({ block: 'center' }); else el.click() }
    setTimeout(next, wait)
  }, 5000)
})()
"""
# the site's content security policy allows scripts from itself only, so the steps come as a file, not inline
INJECT = b'<script src="/__h.js"></script>'


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if self.path == '/__log':
            LOG.write(body.decode() + '\n')
            LOG.flush()
            self.send_response(204)
            self.end_headers()
            return
        self.forward('POST', body)

    def do_GET(self):
        if self.path == '/__h.js':
            data = (JS % STEPS).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        # FAIL_FETCH=<part of a path>: the site's own page changes to such a path get a 502 that is not a page of the site
        # (as from Cloudflare with the server down), to see how a page that does not open looks
        fail = os.environ.get('FAIL_FETCH')
        if fail and fail in self.path and self.headers.get('X-Requested-With'):
            data = b'<html><body>Bad gateway</body></html>'
            self.send_response(502)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        # OLD_DIR=<folder with another site.css / site.js / admin.css / admin.js> serves those instead, to compare a change with what was before
        old = os.environ.get('OLD_DIR')
        name = self.path.split('?')[0].rsplit('/', 1)[-1]
        if old and self.path.startswith('/static/') and name in ('site.css', 'site.js', 'admin.css', 'admin.js'):
            data = open(os.path.join(old, name), 'rb').read()
            self.send_response(200)
            self.send_header('Content-Type', 'text/css; charset=utf-8' if name.endswith('.css') else 'text/javascript; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(data)
            return
        self.forward('GET', None)

    def forward(self, method, body):
        media = self.path.startswith('/media/')
        if media:
            # a revalidation (If-None-Match / If-Modified-Since) is answered 304 without the picture; a plain one is a download
            asks = {k: self.headers.get(k) for k in ('If-None-Match', 'If-Modified-Since', 'Cache-Control', 'Pragma') if self.headers.get(k)}
            LOG.write(json.dumps({'media': self.path, 't': int(time.time() * 1000), 'asks': asks}) + '\n')
            LOG.flush()
            if SLOW:
                time.sleep(SLOW)
        req = urllib.request.Request(UP + self.path, data=body, method=method)
        cookie = os.environ.get('UP_COOKIE')
        for k, v in self.headers.items():
            if k.lower() not in ('host', 'connection', 'accept-encoding') and not (cookie and k.lower() == 'cookie'):
                req.add_header(k, v)
        if cookie:
            req.add_header('Cookie', cookie)
        try:
            r = urllib.request.urlopen(req)
        except urllib.error.HTTPError as e:
            r = e
        data = r.read()
        # only whole pages: the site's own page changes fetch #view with X-Requested-With and keep the first script
        if 'text/html' in r.headers.get('Content-Type', '') and not self.headers.get('X-Requested-With') and b'</body>' in data:
            data = data.replace(b'</body>', INJECT + b'</body>', 1)
        self.send_response(r.status)
        for k, v in r.headers.items():
            if k.lower() not in ('content-length', 'transfer-encoding', 'connection', 'content-encoding'):
                # MEDIA_CC=<value> answers pictures with another Cache-Control, to compare how the browser keeps them
                if media and k.lower() == 'cache-control' and os.environ.get('MEDIA_CC'):
                    v = os.environ['MEDIA_CC']
                self.send_header(k, v)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)
        if media:
            LOG.write(json.dumps({'media_done': self.path, 't': int(time.time() * 1000), 'status': r.status, 'bytes': len(data)}) + '\n')
            LOG.flush()


ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
