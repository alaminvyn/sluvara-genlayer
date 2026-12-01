"""Loopback-only owner signing console. It cannot send transactions itself."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys

HOST = "127.0.0.1"
PORT = 4186
ORIGIN = f"http://{HOST}:{PORT}"
HTML = b"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Sluvara owner signing</title></head><body>
<h1>Sluvara owner signing</h1>
<p>Hosted Studionet 61999. All amounts are simulated GEN. Confirm only in MetaMask.</p>
<p>The approved recipient is <code>0xD62c747bC929025ea2b337Da8dfFf8c95d84A265</code>.</p>
<label>Wallet provider <select id="wallet"></select></label>
<button id="connect">Connect or reauthorize</button>
<p><button id="prepare">Review fee</button> <button id="sign">Open MetaMask to sign</button>
<button id="resume">Check recorded transaction</button></p>
<pre id="quote"></pre><p id="status" role="status"></p><ol id="steps"></ol>
<script type="module" src="/operator.mjs"></script></body></html>"""


class Handler(BaseHTTPRequestHandler):
    def reply(self, body, content_type):
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != f"{HOST}:{PORT}":
            self.send_error(403)
        elif self.path == "/":
            self.reply(HTML, "text/html; charset=utf-8")
        elif self.path == "/operator.mjs":
            self.reply(BUNDLE, "text/javascript; charset=utf-8")
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path != "/record" or self.headers.get("Origin") != ORIGIN:
            self.send_error(403)
            return
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= 10_000_000:
            self.send_error(413)
            return
        body = self.rfile.read(length)
        if json.loads(body).get("schema") != 1:
            self.send_error(400)
            return
        pending = RECORD.with_suffix(".tmp")
        pending.write_bytes(body + b"\n")
        pending.replace(RECORD)
        self.reply(b'{"recorded":true}', "application/json")


if __name__ == "__main__":
    BUNDLE = Path(sys.argv[1]).read_bytes()
    RECORD = Path(sys.argv[2])
    RECORD.parent.mkdir(exist_ok=True)
    with ThreadingHTTPServer((HOST, PORT), Handler) as server:
        print(ORIGIN, flush=True)
        server.serve_forever()
