"""Loopback-only owner signing console. It cannot send transactions itself."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
from threading import Lock

HOST = "127.0.0.1"
PORT = 4186
ORIGIN = f"http://{HOST}:{PORT}"
RECORD_LOCK = Lock()
STAGE1 = ("deploy", "locked", "limited")
STAGE1_FEES = ("75000000000018429", "100000000000021017", "100000000000021017")
STAGE2 = ("fund", "limited-delivery", "over-cap", "restored", "restored-delivery", "downgrade", "ambiguous")
STAGE2_FEES = tuple(STAGE1_FEES[1] if step in ("restored", "ambiguous") else STAGE1_FEES[0] for step in STAGE2)
STAGE2_FACILITY = "0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68"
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
        elif self.path == "/session" and PORT in (4187, 4188):
            with RECORD_LOCK:
                self.reply(RECORD.read_bytes() if RECORD.exists() else b"null", "application/json")
        else:
            self.send_error(404)

    def do_POST(self):
        if (self.path != "/record" or self.headers.get("Origin") != ORIGIN
                or self.headers.get("Host") != f"{HOST}:{PORT}"):
            self.send_error(403)
            return
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= 10_000_000:
            self.send_error(413)
            return
        body = self.rfile.read(length)
        try:
            incoming = json.loads(body)
        except ValueError:
            self.send_error(400)
            return
        if not isinstance(incoming, dict) or incoming.get("schema") != 1:
            self.send_error(400)
            return
        with RECORD_LOCK:
            if PORT in (4187, 4188):
                saved = json.loads(RECORD.read_bytes()) if RECORD.exists() else {"steps": []}
                if not can_record_stage(saved, incoming, self.headers.get("X-Sluvara-Reserve") == "1", stage=PORT - 4186):
                    self.send_error(409)
                    return
            pending = RECORD.with_suffix(".tmp")
            pending.write_bytes(body + b"\n")
            pending.replace(RECORD)
        self.reply(b'{"recorded":true}', "application/json")


def can_record_stage(saved, incoming, reserve, stage):
    ids, fees = (STAGE1, STAGE1_FEES) if stage == 1 else (STAGE2, STAGE2_FEES)
    if incoming.get("phase") != f"v3-stage{stage}" or incoming.get("chainId") != 61999:
        return False
    if stage == 2 and incoming.get("contract") != STAGE2_FACILITY:
        return False
    old = saved["steps"]
    steps = incoming.get("steps")
    if not isinstance(steps, list) or not len(old) <= len(steps) <= min(len(ids), len(old) + 1):
        return False
    if reserve != (len(steps) > len(old)):
        return False
    if not all(isinstance(step, dict) for step in steps):
        return False
    if saved.get("halted"):
        return incoming == saved
    if len(steps) > len(old) and any(not step.get("final") for step in old):
        return False
    for index, step in enumerate(steps):
        if step.get("id") != ids[index]:
            return False
        quote = step.get("quote") or {}
        principal = "10000000000000" if step["id"] == "fund" else "0"
        if quote.get("feeWei") != fees[index] or quote.get("userWei") != principal:
            return False
        if index < len(old):
            previous = old[index]
            if previous.get("final") and step != previous:
                return False
            if previous.get("parent") and previous["parent"] != step.get("parent"):
                return False
    return True


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[3] == "--stage1":
        PORT = 4187
        ORIGIN = f"http://{HOST}:{PORT}"
        HTML = HTML.replace(b"Sluvara owner signing", b"Sluvara Stage 1 owner signing")
        HTML = HTML.replace(b"The approved recipient is", b"Zero principal. Only deploy, April review, and May review are enabled. The configured recipient is")
    if len(sys.argv) == 4 and sys.argv[3] == "--stage2":
        PORT = 4188
        ORIGIN = f"http://{HOST}:{PORT}"
        HTML = HTML.replace(b"Sluvara owner signing", b"Sluvara Stage 2 owner signing")
        HTML = HTML.replace(b"The approved recipient is", b"Only seven approved actions on the verified facility are enabled. The approved recipient is")
    BUNDLE = Path(sys.argv[1]).read_bytes()
    RECORD = Path(sys.argv[2])
    RECORD.parent.mkdir(exist_ok=True)
    with ThreadingHTTPServer((HOST, PORT), Handler) as server:
        print(ORIGIN, flush=True)
        server.serve_forever()
