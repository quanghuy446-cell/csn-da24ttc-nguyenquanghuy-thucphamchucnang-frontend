#!/usr/bin/env python3
"""
Local static + payOS VietQR bridge server for An Tam Mart.
Zero external dependencies (Python 3 stdlib only).

Usage:
    python3 src/payos_server.py
Then open:
    http://localhost:8000/src/html/thanhtoan.html
"""

import hashlib
import hmac
import http.server
import json
import os
import socketserver
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_FILE = os.path.join(ROOT_DIR, ".env.payos")
PAYOS_BASE = "https://api-merchant.payos.vn"
PORT = int(os.environ.get("PORT", "8000"))


def load_env_file(path):
    cfg = {}
    if not os.path.exists(path):
        return cfg
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            cfg[k.strip()] = v.strip().strip('"').strip("'")
    return cfg


ENV_CFG = load_env_file(ENV_FILE)
CLIENT_ID = os.environ.get("PAYOS_CLIENT_ID") or ENV_CFG.get("PAYOS_CLIENT_ID", "")
API_KEY = os.environ.get("PAYOS_API_KEY") or ENV_CFG.get("PAYOS_API_KEY", "")
CHECKSUM_KEY = os.environ.get("PAYOS_CHECKSUM_KEY") or ENV_CFG.get("PAYOS_CHECKSUM_KEY", "")


def make_payos_signature(amount, cancel_url, description, order_code, return_url):
    raw = (
        f"amount={amount}"
        f"&cancelUrl={cancel_url}"
        f"&description={description}"
        f"&orderCode={order_code}"
        f"&returnUrl={return_url}"
    )
    return hmac.new(
        CHECKSUM_KEY.encode("utf-8"),
        raw.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def call_payos(method, path, payload=None):
    url = PAYOS_BASE + path
    headers = {
        "x-client-id": CLIENT_ID,
        "x-api-key": API_KEY,
        "Content-Type": "application/json",
        "User-Agent": "AnTamMart-PayOS-Bridge/1.0",
    }
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=15, context=ctx) as resp:
            body = resp.read().decode("utf-8")
            return resp.status, json.loads(body)
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(err_body)
        except Exception:
            parsed = {"code": str(e.code), "desc": err_body}
        return e.code, parsed
    except Exception as e:
        return 502, {"code": "502", "desc": str(e)}


class PayOSHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def _send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, status_code, obj):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/payos/health":
            self._send_json(200, {
                "ok": bool(CLIENT_ID and API_KEY and CHECKSUM_KEY),
                "configured": bool(CLIENT_ID and API_KEY and CHECKSUM_KEY),
            })
            return

        if parsed.path == "/api/payos/status":
            qs = urllib.parse.parse_qs(parsed.query)
            order_code = (qs.get("orderCode") or [""])[0].strip()
            if not order_code.isdigit():
                self._send_json(400, {"code": "400", "desc": "orderCode không hợp lệ"})
                return
            status, res = call_payos("GET", f"/v2/payment-requests/{order_code}")
            self._send_json(status, res)
            return

        # Block direct download of secret .env files
        if os.path.basename(parsed.path).startswith(".env"):
            self.send_error(403, "Forbidden")
            return

        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/payos/create":
            self._send_json(404, {"code": "404", "desc": "Not found"})
            return

        if not (CLIENT_ID and API_KEY and CHECKSUM_KEY):
            self._send_json(500, {"code": "500", "desc": "Thiếu cấu hình .env.payos"})
            return

        length = int(self.headers.get("Content-Length", "0") or "0")
        raw_body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
        try:
            body = json.loads(raw_body)
        except Exception:
            self._send_json(400, {"code": "400", "desc": "JSON không hợp lệ"})
            return

        amount = int(round(float(body.get("amount", 0))))
        if amount < 2000:
            self._send_json(400, {"code": "400", "desc": "Số tiền tối thiểu payOS là 2.000đ"})
            return

        order_code = int(body.get("orderCode") or (int(time.time() * 1000) % 900000000 + 100000000))
        description = str(body.get("description") or f"DH{order_code}")[:25].strip()
        base_url = f"http://localhost:{PORT}/src/html/thanhtoan.html"
        return_url = str(body.get("returnUrl") or base_url)
        cancel_url = str(body.get("cancelUrl") or base_url)
        expired_at = int(time.time()) + 15 * 60

        signature = make_payos_signature(amount, cancel_url, description, order_code, return_url)
        payload = {
            "orderCode": order_code,
            "amount": amount,
            "description": description,
            "cancelUrl": cancel_url,
            "returnUrl": return_url,
            "expiredAt": expired_at,
            "signature": signature,
        }

        status, res = call_payos("POST", "/v2/payment-requests", payload)
        self._send_json(status, res)


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    print(f"An Tam Mart + payOS Server dang chay tai: http://localhost:{PORT}")
    print(f"Trang thanh toan: http://localhost:{PORT}/src/html/thanhtoan.html")
    print("Nhan Ctrl+C de dung server.")
    with ReusableTCPServer(("127.0.0.1", PORT), PayOSHandler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nDa dung server.")
