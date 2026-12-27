"""Logic dữ liệu của web demo. Không chứa logic mô hình mới: mọi đặc trưng tính bằng src/features.py,
mô hình cơ sở bằng src/models.py, mô hình cuối nạp từ mo_hinh/ (do scripts/luu_mo_hinh.py tạo và đối chiếu).

Các hàm trả về dict sẵn sàng chuyển sang JSON. Lỗi đầu vào báo bằng LoiDauVao (HTTP 400/404/422).
"""
from __future__ import annotations

import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))

from luu_mo_hinh import TEST_START, load_saved  # noqa: E402
from src.evaluation import common_sample_mask  # noqa: E402
from src.features import SUBMETERS, load_hourly_frame, make_features  # noqa: E402
from src.models import baseline_predict  # noqa: E402

HORIZONS = [1, 6, 12, 24]
EDIT_LAGS = [0, 1, 2, 3]            # giờ t, t-1, t-2, t-3 của điện năng tổng được phép sửa
EDIT_SUB_LAGS = [0, 1]              # công tơ phụ tại t và t-1 (đúng các đặc trưng sub*_lag_0, sub*_lag_1)
WINDOW_BACK = 200                   # số giờ lịch sử đủ cho lag 167 và cửa sổ 168 giờ
HARD_MAX_KWH = 20.0                 # chặn giá trị vô lý (cao gấp 3 lần mức lớn nhất trong dữ liệu)
PAGE_SIZE = 50
SUB_NAMES = {"sub1_kwh": "Khu bếp", "sub2_kwh": "Phòng giặt", "sub3_kwh": "Bình nước nóng và điều hòa"}
BASELINE_NAMES = ["Naive", "SNaive24", "SNaive168"]


@dataclass
class LoiDauVao(Exception):
    thong_bao: str
    ma: int = 400
    truong: str | None = None


def _f(x) -> float | None:
    """Số thực cho JSON; NaN thành None."""
    if x is None:
        return None
    x = float(x)
    return None if math.isnan(x) else x


def _t(ts: pd.Timestamp) -> str:
    return ts.strftime("%Y-%m-%dT%H:%M")


class DuLieu:
    def __init__(self, root: Path = ROOT):
        info_path = root / "mo_hinh" / "thong_tin.json"
        if not info_path.exists():
            raise FileNotFoundError("Chưa có mo_hinh/thong_tin.json. Chạy: python scripts/luu_mo_hinh.py")
        self.info = json.loads(info_path.read_text(encoding="utf-8"))
        self.feats: list[str] = self.info["dac_trung"]
        self.predict = {int(h): load_saved(root / "mo_hinh" / v["file"])
                        for h, v in self.info["tam_du_bao"].items()}
        self.hourly = load_hourly_frame(root / "data" / "processed" / "hourly.parquet")
        self.tables = {h: make_features(self.hourly, h, submeter=True, holiday=True) for h in HORIZONS}
        self.metrics = pd.read_csv(root / "ket_qua" / "test_metrics.csv")
        self.test_start = pd.Timestamp(TEST_START)
        self.origin_min = self.test_start - pd.Timedelta(hours=1)   # gốc đầu tiên có mục tiêu thuộc 2010
        self.origin_max = self.hourly.index.max()
        train = self.hourly.loc[: self.test_start - pd.Timedelta(hours=1), "energy_kwh"]
        self.train_range = (float(train.min()), float(train.max()))

    # ------------------------------------------------------------------ tổng quan
    def tong_quan(self) -> dict:
        khop = sum(1 for v in self.info["tam_du_bao"].values() if v["khop"])
        return {
            "du_lieu_tu": _t(self.hourly.index.min()), "du_lieu_den": _t(self.hourly.index.max()),
            "moc_kiem_tra": TEST_START, "goc_nho_nhat": _t(self.origin_min), "goc_lon_nhat": _t(self.origin_max),
            "tam_du_bao": HORIZONS, "so_tam_khop": khop, "so_tam": len(self.info["tam_du_bao"]),
            "mo_hinh": sorted({v["mo_hinh"] for v in self.info["tam_du_bao"].values()}),
        }

    # ------------------------------------------------------------------ dự báo tại một thời điểm gốc
    def parse_goc(self, s) -> pd.Timestamp:
        if not isinstance(s, str):
            raise LoiDauVao("Thiếu thời điểm gốc.", 400, "goc")
        try:
            ts = pd.Timestamp(s)
        except (ValueError, TypeError):
            raise LoiDauVao("Thời điểm gốc không đúng định dạng.", 400, "goc") from None
        if ts != ts.floor("h"):
            raise LoiDauVao("Thời điểm gốc phải tròn giờ.", 400, "goc")
        if ts < self.origin_min or ts > self.origin_max:
            raise LoiDauVao(f"Chọn thời điểm từ {self.origin_min:%H:%M %d/%m/%Y} đến "
                            f"{self.origin_max:%H:%M %d/%m/%Y}.", 422, "goc")
        if pd.isna(self.hourly.at[ts, "energy_kwh"]):
            raise LoiDauVao("Giờ này thiếu số liệu đo, mô hình không có giá trị hiện tại để dự báo. "
                            "Chọn giờ khác.", 422, "goc")
        return ts

    def _predict_rows(self, rows: dict[int, pd.DataFrame]) -> list[dict]:
        out = []
        for h in HORIZONS:
            row = rows[h]
            target_time = row["target_time"].iloc[0]
            actual = self.hourly["energy_kwh"].get(target_time)
            pred = float(self.predict[h](row[self.feats])[0])
            item = {"h": h, "thoi_diem": _t(target_time), "du_bao": pred, "thuc_te": _f(actual),
                    "trong_tap_kiem_tra": bool(target_time >= self.test_start and common_sample_mask(row).iloc[0]
                                               and actual is not None and not pd.isna(actual))}
            for name in BASELINE_NAMES:
                item[name] = _f(baseline_predict(name, None, row).iloc[0])
            out.append(item)
        return out

    def du_bao(self, body: dict) -> dict:
        goc = self.parse_goc(body.get("goc"))
        rows = {h: self.tables[h].loc[[goc]] for h in HORIZONS}
        e = self.hourly["energy_kwh"]
        lich_su = e.loc[goc - pd.Timedelta(hours=47): goc]
        sau = e.loc[goc + pd.Timedelta(hours=1): goc + pd.Timedelta(hours=24)]
        return {
            "goc": _t(goc),
            "lich_su": [{"t": _t(t), "kwh": _f(v)} for t, v in lich_su.items()],
            "thuc_te_sau": [{"t": _t(t), "kwh": _f(v)} for t, v in sau.items()],
            "du_bao": self._predict_rows(rows),
            "dac_trung": {c: _f(rows[1][c].iloc[0]) for c in self.feats},
        }

    # ------------------------------------------------------------------ dự báo với số liệu tự nhập
    def so_lieu_goc(self, body: dict) -> dict:
        goc = self.parse_goc(body.get("goc"))
        tong = {str(k): _f(self.hourly.at[goc - pd.Timedelta(hours=k), "energy_kwh"]) for k in EDIT_LAGS}
        phu = {c: {str(k): _f(self.hourly.at[goc - pd.Timedelta(hours=k), c]) for k in EDIT_SUB_LAGS}
               for c in SUBMETERS}
        return {"goc": _t(goc), "tong": tong, "phu": phu, "ten_cong_to": SUB_NAMES,
                "khoang_huan_luyen": list(self.train_range)}

    def _read_number(self, raw, field: str) -> float:
        if isinstance(raw, bool) or not isinstance(raw, (int, float, str)):
            raise LoiDauVao("Nhập một số.", 422, field)
        try:
            v = float(str(raw).replace(",", "."))
        except ValueError:
            raise LoiDauVao("Nhập một số, ví dụ 1,25.", 422, field) from None
        if not math.isfinite(v):
            raise LoiDauVao("Nhập một số hữu hạn.", 422, field)
        if v < 0:
            raise LoiDauVao("Điện năng không âm.", 422, field)
        if v > HARD_MAX_KWH:
            raise LoiDauVao(f"Tối đa {HARD_MAX_KWH:g} kWh mỗi giờ.", 422, field)
        return v

    def du_bao_tu_nhap(self, body: dict) -> dict:
        goc = self.parse_goc(body.get("goc"))
        tong, phu = body.get("tong") or {}, body.get("phu") or {}
        if not isinstance(tong, dict) or not isinstance(phu, dict):
            raise LoiDauVao("Dữ liệu gửi lên không đúng cấu trúc.", 400)
        start = goc - pd.Timedelta(hours=WINDOW_BACK)
        end = goc + pd.Timedelta(hours=max(HORIZONS))
        win = self.hourly.loc[start:end].copy()
        edited = {"tong": {}, "phu": {c: {} for c in SUBMETERS}}
        for k in EDIT_LAGS:
            t = goc - pd.Timedelta(hours=k)
            v = self._read_number(tong.get(str(k)), f"tong.{k}")
            win.at[t, "energy_kwh"] = v
            edited["tong"][str(k)] = v
        for c in SUBMETERS:
            vals = phu.get(c) or {}
            for k in EDIT_SUB_LAGS:
                t = goc - pd.Timedelta(hours=k)
                v = self._read_number(vals.get(str(k)) if isinstance(vals, dict) else None, f"phu.{c}.{k}")
                win.at[t, c] = v
                edited["phu"][c][str(k)] = v
        for k in EDIT_SUB_LAGS:   # ba công tơ phụ là một phần của điện năng tổng trong cùng giờ
            t = goc - pd.Timedelta(hours=k)
            s = sum(win.at[t, c] for c in SUBMETERS)
            if s > win.at[t, "energy_kwh"] + 1e-9:
                raise LoiDauVao(f"Tổng ba công tơ phụ ({s:.3f} kWh) lớn hơn điện năng tổng của giờ này.", 422,
                                f"tong.{k}")
        rows = {h: make_features(win, h, submeter=True, holiday=True).loc[[goc]] for h in HORIZONS}
        goc_rows = {h: self.tables[h].loc[[goc]] for h in HORIZONS}
        lo, hi = self.train_range
        ngoai = [k for k, v in edited["tong"].items() if v < lo or v > hi]
        return {
            "goc": _t(goc), "so_lieu": edited,
            "du_bao_moi": self._predict_rows(rows), "du_bao_goc": self._predict_rows(goc_rows),
            "ngoai_khoang_huan_luyen": ngoai, "khoang_huan_luyen": [lo, hi],
        }

    # ------------------------------------------------------------------ kết quả kiểm tra
    def ket_qua(self) -> dict:
        rows = []
        for r in self.metrics.to_dict("records"):
            name = r["model"]
            if name.startswith("A2/A3 "):
                group, label = "A2/A3", name.removeprefix("A2/A3 ")
            elif name.startswith("A0 "):
                group, label = "A0", name.removeprefix("A0 ")
            else:
                group, label = "co_so", name
            rows.append({"mo_hinh": label, "nhom": group, "h": int(r["h"]), "MAE": float(r["MAE"]),
                         "RMSE": float(r["RMSE"]), "MAPE": float(r["MAPE"]), "so_gio": int(r["n"]),
                         "mo_hinh_cuoi": bool(r["Mô hình cuối"])})
        return {"dong": rows}

    # ------------------------------------------------------------------ dữ liệu theo giờ
    def du_lieu(self, thang: str | None, trang: str | None) -> dict:
        months = sorted({t.strftime("%Y-%m") for t in self.hourly.index})
        thang = thang or months[-1]
        if thang not in months:
            raise LoiDauVao("Không có dữ liệu cho tháng này.", 404, "thang")
        try:
            page = int(trang or 1)
        except ValueError:
            raise LoiDauVao("Số trang không hợp lệ.", 400, "trang") from None
        df = self.hourly.loc[thang]
        total = len(df)
        pages = max(1, math.ceil(total / PAGE_SIZE))
        if page < 1 or page > pages:
            raise LoiDauVao("Không có trang này.", 404, "trang")
        part = df.iloc[(page - 1) * PAGE_SIZE: page * PAGE_SIZE]
        rows = [{"t": _t(t), "kwh": _f(r.energy_kwh), "sub1": _f(r.sub1_kwh), "sub2": _f(r.sub2_kwh),
                 "sub3": _f(r.sub3_kwh), "khac": _f(r.other_kwh), "so_phut": int(r.n_valid)}
                for t, r in part.iterrows()]
        return {"thang": thang, "cac_thang": months, "trang": page, "so_trang": pages, "tong_so_dong": total,
                "so_gio_thieu": int(df["energy_kwh"].isna().sum()), "dong": rows,
                "tap": "kiem_tra" if pd.Timestamp(thang + "-01") >= self.test_start else "huan_luyen"}

    # ------------------------------------------------------------------ mô hình
    def mo_hinh(self) -> dict:
        keep = ("mo_ta", "thoi_diem_tao", "random_state", "moc_kiem_tra", "bo_dac_trung", "dac_trung",
                "nguong_lech_du_bao_kwh", "phien_ban", "tam_du_bao")
        return {k: self.info[k] for k in keep}
