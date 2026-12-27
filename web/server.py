"""Máy chủ web demo, chỉ dùng thư viện chuẩn của Python.

Chạy trong thư mục cao_phim (cần mo_hinh/ do scripts/luu_mo_hinh.py tạo và data/processed/hourly.parquet):
    python web/server.py            # http://127.0.0.1:8765
    python web/server.py --port 9000

API (JSON):
    GET  /api/tong-quan
    POST /api/du-bao            {"goc": "2010-01-15T18:00"}
    POST /api/so-lieu-goc       {"goc": ...}
    POST /api/du-bao-tu-nhap    {"goc": ..., "tong": {"0": 1.2, ...}, "phu": {"sub1_kwh": {"0": 0.1, "1": 0}, ...}}
    GET  /api/ket-qua
    GET  /api/du-lieu?thang=2010-01&trang=1
    GET  /api/mo-hinh
Số liệu người dùng gõ chỉ đi trong thân POST, không nằm trên URL.
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import sys
import traceback
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
from api import DuLieu, LoiDauVao  # noqa: E402

STATIC = Path(__file__).resolve().parent / "static"
MAX_BODY = 64 * 1024
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("font/ttf", ".ttf")


def make_handler(data: DuLieu | None, load_error: str | None):
    class Handler(SimpleHTTPRequestHandler):
        server_version = "DuBaoDienNang/1.0"

        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(STATIC), **kwargs)

        def log_message(self, format, *args):  # noqa: A002  # gọn hơn mặc định, bỏ chuỗi truy vấn
            sys.stderr.write(f"{self.command} {urlparse(self.path).path} -> {args[1] if len(args) > 1 else ''}\n")

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            super().end_headers()

        def _json(self, status: int, payload: dict):
            body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _api(self, method: str):
            url = urlparse(self.path)
            q = {k: v[0] for k, v in parse_qs(url.query).items()}
            if data is None:
                return self._json(503, {"loi": load_error or "Máy chủ chưa sẵn sàng."})
            routes = {
                ("GET", "/api/tong-quan"): lambda b: data.tong_quan(),
                ("GET", "/api/ket-qua"): lambda b: data.ket_qua(),
                ("GET", "/api/mo-hinh"): lambda b: data.mo_hinh(),
                ("GET", "/api/du-lieu"): lambda b: data.du_lieu(q.get("thang"), q.get("trang")),
                ("POST", "/api/du-bao"): data.du_bao,
                ("POST", "/api/so-lieu-goc"): data.so_lieu_goc,
                ("POST", "/api/du-bao-tu-nhap"): data.du_bao_tu_nhap,
            }
            fn = routes.get((method, url.path))
            if fn is None:
                known = {p for _, p in routes}
                if url.path in known:
                    return self._json(405, {"loi": "Phương thức không được hỗ trợ."})
                return self._json(404, {"loi": "Không có địa chỉ API này."})
            body = {}
            if method == "POST":
                length = int(self.headers.get("Content-Length") or 0)
                if length > MAX_BODY:
                    return self._json(413, {"loi": "Dữ liệu gửi lên quá lớn."})
                try:
                    body = json.loads(self.rfile.read(length) or b"{}")
                except json.JSONDecodeError:
                    return self._json(400, {"loi": "Dữ liệu gửi lên không phải JSON hợp lệ."})
                if not isinstance(body, dict):
                    return self._json(400, {"loi": "Dữ liệu gửi lên không đúng cấu trúc."})
            try:
                return self._json(200, fn(body))
            except LoiDauVao as e:
                return self._json(e.ma, {"loi": e.thong_bao, "truong": e.truong})
            except Exception:  # lỗi không lường trước: ghi log, không lộ chi tiết ra giao diện
                traceback.print_exc()
                return self._json(500, {"loi": "Máy chủ gặp lỗi khi xử lý yêu cầu."})

        def do_GET(self):
            path = urlparse(self.path).path
            if path.startswith("/api/"):
                return self._api("GET")
            target = (STATIC / path.lstrip("/")).resolve()
            if path != "/" and target.is_file() and STATIC in target.parents:
                return super().do_GET()
            if "." in path.rsplit("/", 1)[-1]:      # tệp tĩnh không tồn tại
                return self.send_error(HTTPStatus.NOT_FOUND)
            self.path = "/index.html"                # ứng dụng một trang: mọi đường dẫn khác trả index.html
            return super().do_GET()

        def do_POST(self):
            if urlparse(self.path).path.startswith("/api/"):
                return self._api("POST")
            return self.send_error(HTTPStatus.METHOD_NOT_ALLOWED)

    return Handler


def main() -> int:
    ap = argparse.ArgumentParser(description="Máy chủ web demo dự báo điện năng")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8765)
    args = ap.parse_args()
    try:
        data, err = DuLieu(), None
    except FileNotFoundError as e:
        data, err = None, str(e)
        print(f"Cảnh báo: {err}", file=sys.stderr)
    srv = ThreadingHTTPServer((args.host, args.port), make_handler(data, err))
    print(f"Đang chạy: http://{args.host}:{args.port}", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
