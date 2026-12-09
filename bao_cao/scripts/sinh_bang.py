"""Sinh các bảng kết quả LaTeX (bao_cao/tables/*.tex) từ thư mục ket_qua/ do notebook 03 và 04 ghi ra.

Cách chạy (từ thư mục cao_phim):
    .venv/Scripts/python.exe bao_cao/scripts/sinh_bang.py
"""
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
RES, OUT = ROOT / "ket_qua", ROOT / "bao_cao" / "tables"
ORDER = ["Mean", "Naive", "SNaive24", "SNaive168", "LinearRegression", "RandomForest", "XGBoost"]
ML = ["LinearRegression", "RandomForest", "XGBoost"]
HS = [1, 6, 12, 24]
NAMES = {"LinearRegression": "Linear Regression", "RandomForest": "Random Forest", "XGBoost": "XGBoost",
         "Ridge": "Ridge", "Voting": "Voting (RF + XGBoost)"}


def num(x, d=3):
    """Số kiểu Việt Nam: dấu phẩy thập phân."""
    return f"{x:.{d}f}".replace(".", "{,}").replace("-", "$-$")


def write(name, text):
    (OUT / name).write_text(text, encoding="utf-8")
    print("đã ghi", name)


def tab_cv_summary():
    s = pd.read_csv(RES / "cv_summary.csv")
    rows = []
    for h in sorted(s.h.unique()):
        d = s[s.h == h].set_index("model").loc[ORDER]
        for i, (m, r) in enumerate(d.iterrows()):
            mae = f"{num(r.MAE_mean)} $\\pm$ {num(r.MAE_std)}"
            hcol = f"\\multirow{{7}}{{*}}{{{h}}}" if i == 0 else ""
            rows.append(f"{hcol} & {NAMES.get(m, m)} & {mae} & {num(r.RMSE_mean)} $\\pm$ {num(r.RMSE_std)} & "
                        f"{num(r.MAPE_mean, 1)} $\\pm$ {num(r.MAPE_std, 1)} \\\\")
            rows.append("\\cline{2-5}" if i < len(d) - 1 else "\\hline")
    body = "\n".join(rows)
    write("tab_cv_summary.tex", rf"""\begin{{table}}[htbp]
\centering
\caption{{Kết quả kiểm định chéo của mô hình ban đầu (trung bình $\pm$ độ lệch chuẩn qua 5 fold)}}
\label{{tab:cv_summary}}
\small
\begin{{tabular}}{{|c|l|c|c|c|}}
\hline
\textbf{{$h$}} & \textbf{{Mô hình}} & \textbf{{MAE (kWh)}} & \textbf{{RMSE (kWh)}} & \textbf{{MAPE (\%)}} \\
\hline
{body}
\end{{tabular}}
\end{{table}}
""")



def tab_train_val():
    t = pd.read_csv(RES / "cv_train_vs_val.csv")
    rows = []
    for h in sorted(t.h.unique()):
        d = t[t.h == h].set_index("model").loc[ML]
        cells = " & ".join(f"{num(r['MAE huấn luyện'])} & {num(r['MAE kiểm định'])} & {num(r['Kiểm định / Huấn luyện'], 2)}"
                           for _, r in d.iterrows())
        rows.append(f"{h} & {cells} \\\\ \\hline")
    body = "\n".join(rows)
    write("tab_train_val.tex", rf"""\begin{{table}}[htbp]
\centering
\caption{{MAE (kWh) trên phần huấn luyện (HL) và phần kiểm định (KĐ) của mô hình ban đầu}}
\label{{tab:train_val}}
\small
\begin{{tabular}}{{|c|c|c|c|c|c|c|c|c|c|}}
\hline
\multirow{{2}}{{*}}{{\textbf{{$h$}}}} & \multicolumn{{3}}{{c|}}{{\textbf{{Linear Regression}}}} & \multicolumn{{3}}{{c|}}{{\textbf{{Random Forest}}}} & \multicolumn{{3}}{{c|}}{{\textbf{{XGBoost}}}} \\
\cline{{2-10}}
 & HL & KĐ & KĐ/HL & HL & KĐ & KĐ/HL & HL & KĐ & KĐ/HL \\
\hline
{body}
\end{{tabular}}
\end{{table}}
""")



def table(name, caption, short, label, colspec, header, body, size=r"\small"):
    write(name, rf"""\begin{{table}}[htbp]
\centering
\caption{{{caption}}}
\label{{{label}}}
{size}
\begin{{tabular}}{{{colspec}}}
\hline
{header} \\
\hline
{body}
\end{{tabular}}
\end{{table}}
""")


def tab_feat_delta():
    d = pd.read_csv(RES / "toi_uu_feature_delta.csv")
    sets = {"SUB": "Công tơ phụ", "HOL": "Ngày lễ", "ALL": "Cả hai"}
    rows = []
    for mi, m in enumerate(ML):
        for si, (fs, label) in enumerate(sets.items()):
            s = d[(d.model == m) & (d.features == fs)].set_index("h")
            cells = " & ".join(f"{num(s.loc[h, 'Thay đổi (%)'], 1)} ({int(s.loc[h, 'Số fold tốt hơn BASE'])}/5)" for h in HS)
            mcol = f"\\multirow{{3}}{{*}}{{{NAMES[m]}}}" if si == 0 else ""
            rows.append(f"{mcol} & {label} & {cells} \\\\")
            rows.append("\\cline{2-6}" if si < 2 else "\\hline")
    table("tab_feat_delta.tex",
          "Thay đổi MAE (\\%) so với bộ BASE khi thêm đặc trưng; trong ngoặc là số fold có MAE thấp hơn",
          "Tác động của đặc trưng mới", "tab:feat_delta", "|l|l|c|c|c|c|",
          "\\textbf{Mô hình} & \\textbf{Đặc trưng thêm} & \\textbf{$h = 1$} & \\textbf{$h = 6$} & \\textbf{$h = 12$} & \\textbf{$h = 24$}",
          "\n".join(rows))


def tab_best_params():
    p = pd.read_csv(RES / "toi_uu_best_params.csv")
    cols = {"RandomForest": [("min_samples_leaf", "Số mẫu tối thiểu ở lá"), ("max_features", "Tỷ lệ đặc trưng mỗi lần tách"),
                             ("max_depth", "Độ sâu tối đa")],
            "XGBoost": [("n_estimators", "Số cây"), ("learning_rate", "Tốc độ học"), ("max_depth", "Độ sâu tối đa"),
                        ("min_child_weight", "Tổng trọng số tối thiểu ở lá"), ("subsample", "Tỷ lệ mẫu mỗi cây"),
                        ("colsample_bytree", "Tỷ lệ đặc trưng mỗi cây"), ("reg_lambda", "Hệ số phạt L2 ($\\lambda$)")],
            "Ridge": [("alpha", "$\\alpha$")]}
    rows = []
    for m, params in cols.items():
        for i, (c, label) in enumerate(params):
            s = p[p["Mô hình"] == m].set_index("h")
            vals = []
            for h in HS:
                v = s.loc[h, c]
                if c == "max_features" or c in ("learning_rate", "subsample", "colsample_bytree"):
                    vals.append(num(v, 2))
                elif c == "alpha" or c == "reg_lambda":
                    vals.append(num(v, 2) if v < 1 else str(int(v)))
                else:
                    vals.append("không giới hạn" if pd.isna(v) else str(int(v)))
            mcol = f"\\multirow{{{len(params)}}}{{*}}{{{NAMES[m]}}}" if i == 0 else ""
            rows.append(f"{mcol} & {label} & {' & '.join(vals)} \\\\")
            rows.append(f"\\cline{{2-6}}" if i < len(params) - 1 else "\\hline")
    table("tab_best_params.tex", "Siêu tham số tốt nhất trên bộ SUB",
          "Siêu tham số tối ưu", "tab:best_params", "|l|l|c|c|c|c|",
          "\\textbf{Mô hình} & \\textbf{Siêu tham số} & \\textbf{$h = 1$} & \\textbf{$h = 6$} & \\textbf{$h = 12$} & \\textbf{$h = 24$}",
          "\n".join(rows), size=r"\footnotesize\setlength{\tabcolsep}{4pt}")


def tab_ablation():
    a = pd.read_csv(RES / "toi_uu_ablation.csv")
    steps = [("Mô hình cơ sở", ["Naive", "SNaive168"]),
             ("A0. Bài kiểm tra 2", ML), ("A1. + đặc trưng mới", ML),
             ("A2. + tối ưu siêu tham số", ["Ridge", "RandomForest", "XGBoost"]), ("A3. + tổ hợp Voting", ["Voting"])]
    labels = {"Mô hình cơ sở": "Cơ sở", "A0. Bài kiểm tra 2": "A0", "A1. + đặc trưng mới": "A1",
              "A2. + tối ưu siêu tham số": "A2", "A3. + tổ hợp Voting": "A3"}
    best = {h: a[(a.h == h) & (a.step != "Mô hình cơ sở")].MAE_mean.min() for h in HS}
    rows = []
    for step, models in steps:
        for i, m in enumerate(models):
            cells = []
            for h in HS:
                r = a[(a.h == h) & (a.step == step) & (a.model == m)].iloc[0]
                cells.append(f"{num(r.MAE_mean)} $\\pm$ {num(r.MAE_std)}")
            scol = f"\\multirow{{{len(models)}}}{{*}}{{{labels[step]}}}" if i == 0 else ""
            rows.append(f"{scol} & {NAMES.get(m, m)} & {' & '.join(cells)} \\\\")
            rows.append("\\cline{2-6}" if i < len(models) - 1 else "\\hline")
    table("tab_ablation.tex",
          "MAE kiểm định chéo (kWh) qua các bước cải tiến (trung bình $\\pm$ độ lệch chuẩn qua 5 fold)",
          "So sánh trước và sau cải tiến (ablation)", "tab:ablation", "|c|l|c|c|c|c|",
          "\\textbf{Bước} & \\textbf{Mô hình} & \\textbf{$h = 1$} & \\textbf{$h = 6$} & \\textbf{$h = 12$} & \\textbf{$h = 24$}",
          "\n".join(rows), size=r"\footnotesize\setlength{\tabcolsep}{4pt}")


def tab_test():
    t = pd.read_csv(RES / "test_metrics.csv")
    order = [("Mean", "Mean"), ("Naive", "Naive"), ("SNaive24", "SNaive24"), ("SNaive168", "SNaive168"),
             ("A0 LinearRegression", "Linear Regression (A0)"), ("A0 RandomForest", "Random Forest (A0)"),
             ("A0 XGBoost", "XGBoost (A0)"), ("A2/A3 Ridge", "Ridge (A2)"), ("A2/A3 RandomForest", "Random Forest (A2)"),
             ("A2/A3 XGBoost", "XGBoost (A2, mô hình cuối)"), ("A2/A3 Voting", "Voting (A3)")]
    rows = []
    for key, label in order:
        s = t[t.model == key].set_index("h")
        rows.append(f"{label} & " + " & ".join(num(s.loc[h, 'MAE']) for h in HS) + " \\\\ \\hline")
    table("tab_test.tex",
          "MAE (kWh) trên tập kiểm tra năm 2010 (7.227 giờ cho mỗi tầm dự báo)",
          "Kết quả trên tập kiểm tra", "tab:test", "|l|c|c|c|c|",
          "\\textbf{Mô hình} & \\textbf{$h = 1$} & \\textbf{$h = 6$} & \\textbf{$h = 12$} & \\textbf{$h = 24$}",
          "\n".join(rows))


def tab_cv_test():
    c = pd.read_csv(RES / "test_cv_vs_test.csv").set_index("h")
    rows = []
    for h in HS:
        r = c.loc[h]
        rows.append(f"{h} & {num(r['MAE kiểm định chéo'])} & {num(r['MAE kiểm tra'])} & {num(r['RMSE kiểm tra'])} & "
                    f"{num(r['MAPE kiểm tra'], 1)} & {r['Baseline chọn trên CV']} ({num(r['MAE baseline đó (kiểm tra)'])}) & "
                    f"{num(r['Giảm MAE so với baseline chọn trên CV (%)'], 1)} \\\\ \\hline")
    table("tab_cv_test.tex",
          "Mô hình cuối trên kiểm định chéo (KĐC) và tập kiểm tra (KT), so với mô hình cơ sở được chọn trên kiểm định chéo",
          "Kiểm định chéo và tập kiểm tra của mô hình cuối", "tab:cv_test", "|c|c|c|c|c|c|c|",
          "\\textbf{$h$} & \\textbf{MAE KĐC} & \\textbf{MAE KT} & \\textbf{RMSE KT} & \\textbf{MAPE KT (\\%)} & \\textbf{Cơ sở (MAE KT)} & \\textbf{Giảm (\\%)}",
          "\n".join(rows), size=r"\footnotesize\setlength{\tabcolsep}{4pt}")


def tab_vs_baseline():
    c = pd.read_csv(RES / "cv_vs_baseline.csv")
    rows = []
    for h in HS:
        d = c[c.h == h]
        for i, (_, r) in enumerate(d.iterrows()):
            first = (f"\\multirow{{3}}{{*}}{{{h}}} & \\multirow{{3}}{{*}}{{{r['Baseline tốt nhất']} ({num(r['MAE baseline'])})}}"
                     if i == 0 else " & ")
            rows.append(f"{first} & {NAMES[r['Mô hình']]} & {num(r['MAE mô hình'])} & {num(r['Giảm MAE (%)'], 1)} & "
                        f"{int(r['Số fold tốt hơn'])}/5 \\\\")
            rows.append("\\cline{3-6}" if i < len(d) - 1 else "\\hline")
    table("tab_vs_baseline.tex",
          "So sánh mô hình học máy với mô hình cơ sở tốt nhất ở từng tầm dự báo (kiểm định chéo)",
          "", "tab:vs_baseline", "|c|c|l|c|c|c|",
          "\\textbf{$h$} & \\textbf{Cơ sở tốt nhất (MAE)} & \\textbf{Mô hình} & \\textbf{MAE} & \\textbf{Giảm MAE (\\%)} & \\textbf{Số fold tốt hơn}",
          "\n".join(rows))


def tab_error_conc():
    e = pd.read_csv(RES / "cv_error_concentration.csv")
    rows = []
    for _, r in e.iterrows():
        rows.append(f"{int(r.h)} & {NAMES[r['Mô hình']]} & {num(r['Sai lệch TB ở 5% giờ cao nhất (kWh)'])} & "
                    f"{num(r['Sai lệch TB ở 10% giờ thấp nhất (kWh)'])} & "
                    f"{num(r['Tỷ trọng sai số của 10% giờ sai nhiều nhất (%)'], 1)} \\\\ \\hline")
    table("tab_error_conc.tex",
          "Sai lệch trung bình (dự báo $-$ thực tế, kWh) ở nhóm giờ cao nhất, thấp nhất và tỷ trọng sai số của 10\\% số giờ sai nhiều nhất",
          "", "tab:error_conc", "|c|l|c|c|c|",
          "\\textbf{$h$} & \\textbf{Mô hình} & \\textbf{5\\% giờ cao nhất} & \\textbf{10\\% giờ thấp nhất} & \\textbf{Tỷ trọng (\\%)}",
          "\n".join(rows))


# ------------------------------------------------------------------ bảng phụ lục
def _fold_rows(df, groups):
    """groups: danh sách (nhãn nhóm, [(khóa lọc, tên hiển thị)]); df có cột fold, MAE, h và cột lọc 'key'."""
    rows = []
    for h in HS:
        items = [(k, lab) for _, its in groups for k, lab in its]
        for i, (k, lab) in enumerate(items):
            s = df[(df.h == h) & (df.key == k)].set_index("fold").MAE
            hcol = f"\\multirow{{{len(items)}}}{{*}}{{{h}}}" if i == 0 else ""
            rows.append(f"{hcol} & {lab} & " + " & ".join(num(s.loc[f]) for f in range(1, 6)) + " \\\\")
            rows.append("\\cline{2-7}" if i < len(items) - 1 else "\\hline")
    return "\n".join(rows)


FOLD_HEAD = ("\\textbf{$h$} & \\textbf{Mô hình} & \\textbf{Fold 1} & \\textbf{Fold 2} & \\textbf{Fold 3} & "
             "\\textbf{Fold 4} & \\textbf{Fold 5}")


def tab_folds_a0():
    s = pd.read_csv(RES / "cv_scores.csv")
    s = s[s.set == "val"].assign(key=lambda d: d.model)
    items = [(m, NAMES.get(m, m)) for m in ORDER]
    table("tab_folds_a0.tex", "MAE (kWh) trên phần kiểm định của từng fold ở bước A0",
          "", "tab:folds_a0", "|c|l|c|c|c|c|c|", FOLD_HEAD, _fold_rows(s, [("", items)]),
          size=r"\footnotesize")


def tab_folds_steps():
    a = pd.read_csv(RES / "toi_uu_ablation_scores.csv")
    a = a[a.set == "val"].assign(key=lambda d: d.step.str[:2] + " " + d.model)
    items = [("A1 LinearRegression", "Linear Regression (A1)"), ("A1 RandomForest", "Random Forest (A1)"),
             ("A1 XGBoost", "XGBoost (A1)"), ("A2 Ridge", "Ridge (A2)"), ("A2 RandomForest", "Random Forest (A2)"),
             ("A2 XGBoost", "XGBoost (A2)"), ("A3 Voting", "Voting (A3)")]
    table("tab_folds_steps.tex", "MAE (kWh) trên phần kiểm định của từng fold ở các bước A1--A3",
          "", "tab:folds_steps", "|c|l|c|c|c|c|c|", FOLD_HEAD, _fold_rows(a, [("", items)]),
          size=r"\footnotesize")


def tab_test_full():
    t = pd.read_csv(RES / "test_metrics.csv")
    order = [("Mean", "Mean"), ("Naive", "Naive"), ("SNaive24", "SNaive24"), ("SNaive168", "SNaive168"),
             ("A0 LinearRegression", "Linear Regression (A0)"), ("A0 RandomForest", "Random Forest (A0)"),
             ("A0 XGBoost", "XGBoost (A0)"), ("A2/A3 Ridge", "Ridge (A2)"), ("A2/A3 RandomForest", "Random Forest (A2)"),
             ("A2/A3 XGBoost", "XGBoost (A2)"), ("A2/A3 Voting", "Voting (A3)")]
    rows = []
    for key, label in order:
        s = t[t.model == key].set_index("h")
        rows.append(f"{label} & " + " & ".join(num(s.loc[h, 'RMSE']) for h in HS) + " & "
                    + " & ".join(num(s.loc[h, 'MAPE'], 1) for h in HS) + " \\\\ \\hline")
    header = ("\\multirow{2}{*}{\\textbf{Mô hình}} & \\multicolumn{4}{c|}{\\textbf{RMSE (kWh)}} & "
              "\\multicolumn{4}{c|}{\\textbf{MAPE (\\%)}} \\\\\n\\cline{2-9}\n"
              " & $h=1$ & $h=6$ & $h=12$ & $h=24$ & $h=1$ & $h=6$ & $h=12$ & $h=24$")
    table("tab_test_full.tex", "RMSE và MAPE trên tập kiểm tra năm 2010",
          "", "tab:test_full", "|l|c|c|c|c|c|c|c|c|", header, "\n".join(rows),
          size=r"\footnotesize\setlength{\tabcolsep}{4pt}")


def tab_seeds():
    s = pd.read_csv(RES / "test_seeds.csv").pivot(index="model", columns="h", values="MAE")
    rows = [f"{m.replace('seed', 'Hạt giống')} & " + " & ".join(num(s.loc[m, h], 4) for h in HS) + " \\\\ \\hline"
            for m in s.index]
    rows.append("Trung bình & " + " & ".join(num(s[h].mean(), 4) for h in HS) + " \\\\ \\hline")
    rows.append("Độ lệch chuẩn & " + " & ".join(num(s[h].std(), 4) for h in HS) + " \\\\ \\hline")
    table("tab_seeds.tex", "MAE (kWh) của mô hình cuối trên tập kiểm tra với 5 hạt giống ngẫu nhiên",
          "", "tab:seeds", "|l|c|c|c|c|",
          "\\textbf{Lần chạy} & \\textbf{$h = 1$} & \\textbf{$h = 6$} & \\textbf{$h = 12$} & \\textbf{$h = 24$}",
          "\n".join(rows))


def tab_fit_time():
    a = pd.read_csv(RES / "toi_uu_ablation_scores.csv")
    a = a[(a.set == "val") & a.fit_time.notna()]
    t = a.groupby(["step", "model", "h"]).fit_time.mean()
    items = [("A0. Bài kiểm tra 2", "LinearRegression", "Linear Regression (A0)"),
             ("A0. Bài kiểm tra 2", "RandomForest", "Random Forest (A0)"),
             ("A0. Bài kiểm tra 2", "XGBoost", "XGBoost (A0)"),
             ("A1. + đặc trưng mới", "LinearRegression", "Linear Regression (A1)"),
             ("A1. + đặc trưng mới", "RandomForest", "Random Forest (A1)"),
             ("A1. + đặc trưng mới", "XGBoost", "XGBoost (A1)"),
             ("A2. + tối ưu siêu tham số", "Ridge", "Ridge (A2)"),
             ("A2. + tối ưu siêu tham số", "RandomForest", "Random Forest (A2)"),
             ("A2. + tối ưu siêu tham số", "XGBoost", "XGBoost (A2)"),
             ("A3. + tổ hợp Voting", "Voting", "Voting (A3)")]
    rows = [f"{lab} & " + " & ".join(num(t.loc[(st, m, h)], 2) for h in HS) + " \\\\ \\hline" for st, m, lab in items]
    table("tab_fit_time.tex", "Thời gian huấn luyện trung bình mỗi fold (giây)",
          "", "tab:fit_time", "|l|c|c|c|c|",
          "\\textbf{Mô hình} & \\textbf{$h = 1$} & \\textbf{$h = 6$} & \\textbf{$h = 12$} & \\textbf{$h = 24$}",
          "\n".join(rows))


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    tab_cv_summary()
    tab_vs_baseline()
    tab_error_conc()
    tab_folds_a0()
    tab_folds_steps()
    tab_test_full()
    tab_seeds()
    tab_fit_time()
    tab_train_val()
    tab_feat_delta()
    tab_best_params()
    tab_ablation()
    tab_test()
    tab_cv_test()
