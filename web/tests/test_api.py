"""Kiểm API của web demo. Chạy từ thư mục cao_phim: .venv/Scripts/python -m unittest discover -s web/tests -v

Cần mo_hinh/ đã sinh bằng scripts/luu_mo_hinh.py.
"""
from __future__ import annotations

import json
import sys
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

import pandas as pd

WEB = Path(__file__).resolve().parents[1]
ROOT = WEB.parent
sys.path.insert(0, str(WEB))

from api import DuLieu, LoiDauVao  # noqa: E402
from server import make_handler  # noqa: E402

# Bốn giờ gợi ý trên trang Tổng quan (src/pages/tong-quan.ts).
GOI_Y = ["2010-01-15T18:00", "2010-03-07T09:00", "2010-07-14T12:00", "2010-10-20T07:00"]
TOL = 1e-6


class ApiTest(unittest.TestCase):
    data: DuLieu
    preds: pd.DataFrame

    @classmethod
    def setUpClass(cls):
        cls.data = DuLieu()
        cls.preds = pd.read_parquet(ROOT / "ket_qua" / "test_predictions.parquet")

    def _real(self, goc: str) -> dict:
        d = self.data.so_lieu_goc({"goc": goc})
        return {"goc": goc, "tong": d["tong"], "phu": d["phu"]}

    def test_goi_y_co_so_lieu(self):
        src = (WEB / "src" / "pages" / "tong-quan.ts").read_text(encoding="utf-8")
        for g in GOI_Y:
            self.assertIn(f'"{g}"', src, "danh sách gợi ý trong test lệch với trang Tổng quan")
            out = self.data.du_bao({"goc": g})
            self.assertTrue(all(r["trong_tap_kiem_tra"] for r in out["du_bao"]), g)

    def test_du_bao_khop_bao_cao(self):
        """Dự báo qua API trùng cột A2/A3 XGBoost trong ket_qua/test_predictions.parquet."""
        col = "A2/A3 XGBoost"
        sample = self.preds.reset_index()
        # Giao diện dự báo cả bốn tầm từ một gốc nên gốc sớm nhất là 23:00 31/12/2009 (tầm 1 giờ).
        sample = sample[sample["origin"] >= self.data.origin_min]
        for h in [1, 6, 12, 24]:
            rows = sample[sample["h"] == h].iloc[::97]           # khoảng 75 gốc mỗi tầm, trải đều năm 2010
            for _, r in rows.iterrows():
                out = self.data.du_bao({"goc": r["origin"].strftime("%Y-%m-%dT%H:%M")})
                item = next(x for x in out["du_bao"] if x["h"] == h)
                self.assertTrue(item["trong_tap_kiem_tra"])
                self.assertLessEqual(abs(item["du_bao"] - r[col]), TOL, (h, r["origin"]))
                self.assertLessEqual(abs(item["thuc_te"] - r["target"]), TOL)
                for b in ["Naive", "SNaive24", "SNaive168"]:
                    self.assertLessEqual(abs(item[b] - r[b]), TOL, b)

    def test_tu_nhap_giu_nguyen_bang_du_bao_goc(self):
        for g in GOI_Y:
            out = self.data.du_bao_tu_nhap(self._real(g))
            for a, b in zip(out["du_bao_moi"], out["du_bao_goc"]):
                self.assertLessEqual(abs(a["du_bao"] - b["du_bao"]), TOL, g)

    def test_tu_nhap_thay_doi_du_bao(self):
        body = self._real(GOI_Y[0])
        body["tong"]["0"] = 6.0
        out = self.data.du_bao_tu_nhap(body)
        self.assertNotAlmostEqual(out["du_bao_moi"][0]["du_bao"], out["du_bao_goc"][0]["du_bao"], places=3)
        self.assertEqual(out["ngoai_khoang_huan_luyen"], [])
        body["tong"]["0"] = 8.0
        self.assertEqual(self.data.du_bao_tu_nhap(body)["ngoai_khoang_huan_luyen"], ["0"])

    def test_loi_dau_vao(self):
        cases = [
            ({"goc": None}, "goc"),
            ({"goc": "abc"}, "goc"),
            ({"goc": "2010-01-15T18:30"}, "goc"),
            ({"goc": "2008-01-01T00:00"}, "goc"),
        ]
        for body, field in cases:
            with self.assertRaises(LoiDauVao) as cm:
                self.data.du_bao(body)
            self.assertEqual(cm.exception.truong, field)
        # Giờ thiếu số liệu trong năm 2010.
        missing = self.data.hourly.loc["2010-01-01":, "energy_kwh"]
        t = missing[missing.isna()].index[0].strftime("%Y-%m-%dT%H:%M")
        with self.assertRaises(LoiDauVao) as cm:
            self.data.du_bao({"goc": t})
        self.assertEqual(cm.exception.ma, 422)

        for val, field in [("-1", "tong.0"), ("x", "tong.0"), ("21", "tong.0"), (True, "tong.0"), ("nan", "tong.0")]:
            body = self._real(GOI_Y[0])
            body["tong"]["0"] = val
            with self.assertRaises(LoiDauVao) as cm:
                self.data.du_bao_tu_nhap(body)
            self.assertEqual(cm.exception.truong, field, val)
        body = self._real(GOI_Y[0])
        body["tong"]["1"] = 0.01                       # nhỏ hơn tổng ba công tơ phụ của t-1
        with self.assertRaises(LoiDauVao) as cm:
            self.data.du_bao_tu_nhap(body)
        self.assertEqual(cm.exception.truong, "tong.1")

    def test_ket_qua_khop_csv(self):
        csv = pd.read_csv(ROOT / "ket_qua" / "test_metrics.csv")
        rows = self.data.ket_qua()["dong"]
        self.assertEqual(len(rows), len(csv))
        finals = [r for r in rows if r["mo_hinh_cuoi"]]
        self.assertEqual(sorted(r["h"] for r in finals), [1, 6, 12, 24])
        self.assertTrue(all(r["mo_hinh"] == "XGBoost" and r["nhom"] == "A2/A3" for r in finals))

    def test_du_lieu_phan_trang(self):
        d = self.data.du_lieu("2010-01", "1")
        self.assertEqual(len(d["dong"]), 50)
        with self.assertRaises(LoiDauVao) as cm:
            self.data.du_lieu("2010-01", "999")
        self.assertEqual(cm.exception.ma, 404)
        with self.assertRaises(LoiDauVao) as cm:
            self.data.du_lieu("2030-01", "1")
        self.assertEqual(cm.exception.ma, 404)


class HttpTest(unittest.TestCase):
    """Gọi qua HTTP thật trên một cổng ngẫu nhiên."""

    @classmethod
    def setUpClass(cls):
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(DuLieu(), None))
        cls.base = f"http://127.0.0.1:{cls.srv.server_address[1]}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def req(self, path, body=None, raw=None):
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        r = urllib.request.Request(self.base + path, data=data, method="POST" if data is not None else "GET",
                                   headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(r) as resp:
                return resp.status, resp.headers, resp.read()
        except urllib.error.HTTPError as e:
            return e.code, e.headers, e.read()

    def test_tinh_va_spa(self):
        s, _, b = self.req("/")
        self.assertEqual(s, 200)
        self.assertIn(b'id="app"', b)
        s, _, b = self.req("/ket-qua")               # đường dẫn SPA trả index.html
        self.assertEqual(s, 200)
        self.assertIn(b'id="app"', b)
        self.assertEqual(self.req("/js/main.js")[0], 200)

    def test_api(self):
        s, h, b = self.req("/api/du-bao", {"goc": GOI_Y[0]})
        self.assertEqual(s, 200)
        self.assertEqual(h["Cache-Control"], "no-store")
        self.assertEqual(len(json.loads(b)["du_bao"]), 4)
        s, _, b = self.req("/api/du-bao", {"goc": "2008-01-01T00:00"})
        self.assertEqual(s, 422)
        self.assertEqual(json.loads(b)["truong"], "goc")
        self.assertEqual(self.req("/api/du-bao", raw=b"{")[0], 400)
        self.assertEqual(self.req("/api/khong-co")[0], 404)
        self.assertEqual(self.req("/api/du-bao")[0], 405)
        self.assertEqual(self.req("/api/du-bao", raw=b"x" * (65 * 1024))[0], 413)


if __name__ == "__main__":
    unittest.main()
