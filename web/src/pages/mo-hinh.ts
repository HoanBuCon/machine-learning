// Trang bản ghi: mô hình đã lưu và kết quả đối chiếu với báo cáo (mo_hinh/thong_tin.json).

import { api, type TamMoHinh, type ThongTinMoHinh } from "../api.js";
import { h } from "../dom.js";
import { dt, int, num, plain, sci } from "../fmt.js";
import { featLabel, paramLabel } from "../labels.js";
import type { Ctx } from "../main.js";
import { adaptiveTable, disclosure, errorView, list2, loading, status, table, type Column } from "../ui.js";

export function pageMoHinh(ctx: Ctx): void {
  const load = () => {
    ctx.content.replaceChildren(loading());
    api.moHinh().then((d) => draw(ctx, d), (e) => ctx.content.replaceChildren(errorView(e, load)));
  };
  load();
}

type Row = TamMoHinh & { h: string };

function draw(ctx: Ctx, d: ThongTinMoHinh): void {
  const rows: Row[] = Object.entries(d.tam_du_bao).map(([k, v]) => ({ ...v, h: k }));
  const khop = (r: Row) => r.khop ? status("ok", "Khớp") : status("err", "Lệch");
  const cols: Column<Row>[] = [
    { key: "h", label: "Tầm", rowHeader: true, cell: (r) => `${r.h} giờ` },
    { key: "m", label: "Mô hình", cell: (r) => r.mo_hinh },
    { key: "mae", label: "MAE tính lại", num: true, cell: (r) => num(r.chi_so_kiem_tra.MAE, 6) },
    { key: "bc", label: "MAE báo cáo", num: true, cell: (r) => num(r.chi_so_bao_cao.MAE, 6) },
    { key: "lech", label: "Lệch dự báo lớn nhất (kWh)", num: true, cell: (r) => sci(r.lech_du_bao_lon_nhat_kwh) },
    { key: "nl", label: "Lệch khi nạp lại", num: true, cell: (r) => sci(r.lech_khi_nap_lai_kwh) },
    { key: "k", label: "Đối chiếu", cell: khop },
  ];
  const ORDER = ["n_estimators", "learning_rate", "max_depth", "min_child_weight", "subsample", "colsample_bytree", "reg_lambda"];
  const params = Object.keys(rows[0]?.sieu_tham_so ?? {}).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  type P = { k: string };
  const pcols: Column<P>[] = [
    { key: "k", label: "Siêu tham số", rowHeader: true, cell: (p) => paramLabel(p.k) },
    ...rows.map((r) => ({ key: r.h, label: `${r.h} giờ`, num: true, cell: (p: P) => plain(r.sieu_tham_so[p.k]) })),
  ];
  const main = h("div", { class: "rec-main" },
    h("section", { "aria-labelledby": "s-dc" },
      h("div", { class: "sec" }, h("h2", { class: "sec-title", id: "s-dc" }, "Đối chiếu với báo cáo"),
        h("p", { class: "sec-sub small" },
          `Mô hình được huấn luyện lại từ cấu hình đã chốt rồi dự báo lại ${int(rows[0]?.so_mau_kiem_tra ?? 0)} giờ của năm 2010. ` +
          `“Khớp” nghĩa là mọi dự báo lệch không quá ${sci(d.nguong_lech_du_bao_kwh, 0)} kWh so với kết quả lưu trong báo cáo, và MAE, RMSE, MAPE trùng nhau.`)),
      adaptiveTable(table("Đối chiếu với báo cáo", cols, rows),
      list2("Đối chiếu với báo cáo", rows, (r) => [`${r.h} giờ · ${r.mo_hinh}`, khop(r)],
        (r) => [`MAE ${num(r.chi_so_kiem_tra.MAE, 6)}`, `Báo cáo ${num(r.chi_so_bao_cao.MAE, 6)}`, `Lệch ${sci(r.lech_du_bao_lon_nhat_kwh)}`]))),
    h("section", { "aria-labelledby": "s-ts" },
      h("div", { class: "sec" }, h("h2", { class: "sec-title", id: "s-ts" }, "Siêu tham số")),
      adaptiveTable(table("Siêu tham số theo tầm", pcols, params.map((k) => ({ k }))),
        list2("Siêu tham số theo tầm", params.map((k) => ({ k })), (p) => [paramLabel(p.k), ""],
          (p) => rows.map((r) => `${r.h} giờ: ${plain(r.sieu_tham_so[p.k])}`)))));

  const first = rows[0];
  const props = h("dl", { class: "props" },
    h("dt", {}, "Bộ đặc trưng"), h("dd", {}, `${d.bo_dac_trung}, ${d.dac_trung.length} đặc trưng`),
    h("dt", {}, "Huấn luyện"), h("dd", {}, first ? `${dt(first.khoang_huan_luyen[0])} đến ${dt(first.khoang_huan_luyen[1])}` : "–"),
    h("dt", {}, "Kiểm tra"), h("dd", {}, first ? `${dt(first.khoang_kiem_tra[0])} đến ${dt(first.khoang_kiem_tra[1])}` : "–"),
    h("dt", {}, "Seed"), h("dd", {}, String(d.random_state)),
    h("dt", {}, "Tạo lúc"), h("dd", {}, new Date(d.thoi_diem_tao).toLocaleString("vi-VN")));
  const versions = h("dl", { class: "props" }, Object.entries(d.phien_ban).flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));
  const feats = h("ol", { class: "small" }, d.dac_trung.map((f) => h("li", {}, featLabel(f))));
  const panel = h("aside", { class: "rec-panel on-panel cuon", "aria-label": "Thuộc tính mô hình" },
    h("section", { class: "pn-sec", "aria-labelledby": "p-tt" }, h("h2", { class: "pn-title", id: "p-tt" }, "Thuộc tính"), props),
    h("section", { class: "pn-sec" },
      disclosure(`Danh sách ${d.dac_trung.length} đặc trưng`, feats),
      disclosure("Phiên bản thư viện", versions)));
  ctx.content.replaceChildren(h("div", { class: "rec" }, main, panel));
}
