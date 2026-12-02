# A local proxy in front of the QA site for the WebKit recordings (run.sh). Full page loads get one more script,
# /__h.js, that waits 5 s and then plays the steps: each step clicks a selector, or scrolls it into view when it starts
# with "!", or follows a link to the path after "@" (made on the page for it, as a missing page has no link), or scrolls
# the page by "~<px>" (smoothly) or to "#<px>", and waits the given ms. The script reports the window's place and each step to /__log, written to the log.
# python proxy.py <port> <upstream> <steps json> <log file>
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT, UP, STEPS, LOG = int(sys.argv[1]), sys.argv[2], sys.argv[3], open(sys.argv[4], 'a')
JS = """
(() => {
  const log = (m) => fetch('/__log', { method: 'POST', body: JSON.stringify({ m, t: Date.now() }) })
  log({ x: screenX, y: screenY, ow: outerWidth, oh: outerHeight, iw: innerWidth, ih: innerHeight, sdt: CSS.supports('animation-timeline: view()') })
  const steps = %s
  let i = 0
  setTimeout(function next() {
    if (i >= steps.length) { log('done'); return }
    const [sel, wait] = steps[i++]
    /* "~600" scrolls 600 px further, smoothly ("~-600" back up); "#0" jumps to that place */
    if (sel[0] === '~' || sel[0] === '#') {
      log('scrollby ' + sel)
      if (sel[0] === '~') scrollBy({ top: +sel.slice(1), behavior: 'smooth' }); else scrollTo(0, +sel.slice(1))
      setTimeout(next, wait); return
    }
    const scroll = sel[0] === '!'
    let el
    if (sel[0] === '@') { el = document.createElement('a'); el.href = sel.slice(1); document.querySelector('#view').append(el) }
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
        self.forward('GET', None)

    def forward(self, method, body):
        req = urllib.request.Request(UP + self.path, data=body, method=method)
        for k, v in self.headers.items():
            if k.lower() not in ('host', 'connection', 'accept-encoding'):
                req.add_header(k, v)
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
                self.send_header(k, v)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
