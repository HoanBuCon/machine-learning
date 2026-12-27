"""Huấn luyện lại mô hình cuối theo cấu hình đã chốt, lưu ra file và đối chiếu với kết quả của báo cáo.

Quy trình giống hệt notebook 04, mục 9 (ô đánh giá trên tập kiểm tra):
- dữ liệu: data/processed/hourly.parquet do notebook 01 tạo ra;
- đặc trưng: make_features(..., submeter=True, holiday=True), rồi chỉ lấy các cột ghi trong cau_hinh_cuoi.json;
- chia: train_test_tables(df, "2010-01-01"), chỉ huấn luyện trên phần trước 2010;
- mô hình: hàm tạo trong src/models.py với siêu tham số trong cau_hinh_cuoi.json, random_state = 42;
- tập mẫu đánh giá: common_sample_mask, như evaluate_test.

Script không chọn lại gì và không dùng tập kiểm tra để huấn luyện. Nó chỉ dựng lại đúng mô hình đã chọn,
rồi kiểm tra rằng dự báo trên tập kiểm tra trùng với ket_qua/test_predictions.parquet và chỉ số trùng với
ket_qua/test_metrics.csv. Nếu lệch quá ngưỡng, script dừng với mã lỗi 1 và không ghi file nào.

Chạy trong thư mục cao_phim:  python scripts/luu_mo_hinh.py
Kết quả: thư mục mo_hinh/ gồm một file mô hình cho mỗi tầm dự báo và mo_hinh/thong_tin.json.
"""
import argparse
import json
import platform
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
import xgboost

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.evaluation import common_sample_mask, metrics  # noqa: E402
from src.features import load_hourly_frame, make_features, train_test_tables  # noqa: E402
from src.models import RANDOM_STATE, make_random_forest, make_ridge, make_voting, make_xgboost  # noqa: E402

TEST_START = "2010-01-01"                 # giống notebook 04, ô tham số
PRED_TOL = 1e-6                           # ngưỡng lệch tuyệt đối cho từng dự báo (kWh)
METRIC_TOL = 1e-9                         # ngưỡng lệch cho MAE, RMSE (kWh) và MAPE (%)
REQUIRED_VERSIONS = {"scikit-learn": "1.9.1", "xgboost": "3.1.1"}   # theo requirements.txt


def build_model(name: str, params: dict, cols: list[str]):
    """Dựng mô hình đúng như TUNED trong notebook 04."""
    if name == "XGBoost":
        return make_xgboost(cols, **params)
    if name == "RandomForest":
        return make_random_forest(cols, **params)
    if name == "Ridge":
        return make_ridge(cols, **params)
    if name == "Voting":
        return make_voting(cols, params["RandomForest"], params["XGBoost"])
    raise ValueError(f"Không biết mô hình {name}")


def save_model(model, name: str, cols: list[str], path_stem: Path) -> Path:
    """XGBoost: lưu Booster bằng định dạng JSON của chính thư viện. Không gọi XGBRegressor.save_model vì
    với xgboost 3.1.1 + scikit-learn 1.9.1 hàm này báo lỗi `_estimator_type undefined`.
    Mô hình khác (không dùng trong cấu hình cuối hiện tại) lưu bằng joblib."""
    if name == "XGBoost":
        path = path_stem.with_suffix(".json")
        booster = model.get_booster()
        # Với pandas 3, XGBRegressor nhận dữ liệu dưới dạng ma trận nên Booster không giữ tên cột.
        # Ghi tên cột (đúng thứ tự lúc huấn luyện) vào file để lúc nạp lại kiểm tra được đầu vào.
        if booster.feature_names is None:
            booster.feature_names = list(cols)
        booster.save_model(path)
    else:
        import joblib
        path = path_stem.with_suffix(".joblib")
        joblib.dump(model, path)
    return path


def load_saved(path: Path):
    """Nạp mô hình đã lưu; trả về hàm dự báo nhận DataFrame đặc trưng (đúng thứ tự cột đã lưu)."""
    path = Path(path)
    if path.suffix == ".json":
        booster = xgboost.Booster(model_file=str(path))

        def predict(X: pd.DataFrame):
            # Booster.inplace_predict chưa nhận DataFrame của pandas 3; chuyển sang ma trận số, kiểm tên cột.
            if list(X.columns) != booster.feature_names:
                raise ValueError("Cột đặc trưng không đúng thứ tự đã lưu trong mô hình")
            return booster.predict(xgboost.DMatrix(X.to_numpy(dtype=float), feature_names=list(X.columns)))
        return predict
    import joblib
    model = joblib.load(path)
    return model.predict


def main() -> int:
    ap = argparse.ArgumentParser(description="Huấn luyện lại, lưu và đối chiếu mô hình cuối.")
    ap.add_argument("--out", default=str(ROOT / "mo_hinh"), help="thư mục ghi mô hình")
    args = ap.parse_args()

    versions = {"python": platform.python_version(), "numpy": np.__version__, "pandas": pd.__version__,
                "scikit-learn": sklearn.__version__, "xgboost": xgboost.__version__}
    for lib, want in REQUIRED_VERSIONS.items():
        if versions[lib] != want:
            print(f"Cảnh báo: {lib} {versions[lib]} khác bản {want} trong requirements.txt; kết quả có thể lệch.")

    config = json.loads((ROOT / "ket_qua" / "cau_hinh_cuoi.json").read_text(encoding="utf-8"))
    feats = config["dac_trung"]
    ref_pred = pd.read_parquet(ROOT / "ket_qua" / "test_predictions.parquet")
    ref_metrics = pd.read_csv(ROOT / "ket_qua" / "test_metrics.csv")

    hourly = load_hourly_frame(ROOT / "data" / "processed" / "hourly.parquet")
    out = Path(args.out)
    models, report, ok = {}, {}, True
    t0 = time.time()
    for h_str, spec in config["mo_hinh"].items():
        h, name, params = int(h_str), spec["ten"], spec["sieu_tham_so"]
        df = make_features(hourly, h, submeter=True, holiday=True)
        train, test = train_test_tables(df, TEST_START)
        test = test[common_sample_mask(test)]

        model = build_model(name, params, feats)
        model.fit(train[feats], train["target"])
        pred = pd.Series(model.predict(test[feats]), index=test.index)

        # 1) từng dự báo so với dự báo đã lưu của báo cáo
        ref = ref_pred[ref_pred["h"] == h]
        col = f"A2/A3 {name}"
        same_index = ref.index.equals(test.index)
        max_diff = float(np.abs(pred.to_numpy() - ref[col].to_numpy()).max()) if same_index else float("inf")
        # 2) chỉ số so với bảng chỉ số của báo cáo
        got = {k: float(v) for k, v in metrics(test["target"], pred).items()}
        row = ref_metrics[(ref_metrics["h"] == h) & (ref_metrics["model"] == col)].iloc[0]
        metric_diff = {k: abs(got[k] - float(row[k])) for k in ("MAE", "RMSE", "MAPE")}
        passed = (same_index and max_diff <= PRED_TOL and bool(row["Mô hình cuối"])
                  and all(v <= METRIC_TOL for v in metric_diff.values()))
        ok &= passed

        print(f"h = {h:2d} | {name} | {len(test):,} giờ kiểm tra | lệch dự báo lớn nhất {max_diff:.2e} kWh | "
              f"MAE {got['MAE']:.6f} (báo cáo {row['MAE']:.6f}) | {'KHỚP' if passed else 'LỆCH'} "
              f"({time.time() - t0:.0f} s)", flush=True)
        models[h] = (model, name, test[feats], pred.to_numpy())
        report[h_str] = {
            "mo_hinh": name, "sieu_tham_so": params, "so_mau_huan_luyen": int(len(train)),
            "khoang_huan_luyen": [str(train["target_time"].min()), str(train["target_time"].max())],
            "so_mau_kiem_tra": int(len(test)),
            "khoang_kiem_tra": [str(test["target_time"].min()), str(test["target_time"].max())],
            "chi_so_kiem_tra": got, "chi_so_bao_cao": {k: float(row[k]) for k in ("MAE", "RMSE", "MAPE")},
            "lech_du_bao_lon_nhat_kwh": max_diff, "khop": passed,
        }

    if not ok:
        print("Không khớp với kết quả của báo cáo: không ghi mô hình. Kiểm tra phiên bản thư viện và dữ liệu.")
        return 1

    out.mkdir(parents=True, exist_ok=True)
    for h, (model, name, X_test, pred) in models.items():
        path = save_model(model, name, feats, out / f"h{h:02d}")
        # 3) nạp lại file vừa ghi và dự báo lại: phải trùng với dự báo của mô hình trong bộ nhớ
        reload_diff = float(np.abs(load_saved(path)(X_test) - pred).max())
        print(f"h = {h:2d} | nạp lại {path.name}: lệch lớn nhất {reload_diff:.2e} kWh")
        if reload_diff > PRED_TOL:
            print("File mô hình nạp lại cho dự báo khác: dừng.")
            return 1
        report[str(h)]["file"] = path.name
        report[str(h)]["lech_khi_nap_lai_kwh"] = reload_diff
    info = {
        "mo_ta": "Mô hình cuối của báo cáo, huấn luyện lại bằng scripts/luu_mo_hinh.py từ cau_hinh_cuoi.json.",
        "thoi_diem_tao": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "random_state": RANDOM_STATE, "moc_kiem_tra": TEST_START,
        "bo_dac_trung": config["bo_dac_trung"], "dac_trung": feats,
        "nguong_lech_du_bao_kwh": PRED_TOL, "nguong_lech_chi_so": METRIC_TOL,
        "phien_ban": versions, "tam_du_bao": report,
    }
    (out / "thong_tin.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Đã ghi {len(models)} mô hình và thong_tin.json vào {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
