// Danh sách: chỉ số trên tập kiểm tra 2010 (ket_qua/test_metrics.csv). Bộ lọc một hàng, bảng, phân trang.

import { api, type DongKetQua } from "../api.js";
import { h } from "../dom.js";
import { int, num } from "../fmt.js";
import { groupLabel, groupShort } from "../labels.js";
import type { Ctx } from "../main.js";
import * as store from "../store.js";
import { adaptiveTable, errorView, field, list2, loading, pagination, select, stateView, status, table, type Column } from "../ui.js";

const PAGE = 20;

export function pageKetQua(ctx: Ctx): void {
  const load = () => {
    ctx.content.replaceChildren(loading());
    api.ketQua().then((d) => draw(ctx, d.dong), (e) => ctx.content.replaceChildren(errorView(e, load)));
  };
  load();
}

function draw(ctx: Ctx, all: DongKetQua[]): void {
  const saved = store.get("ketQua") ?? { tam: "", nhom: "", trang: 1 };
  const tam = select([{ value: "", label: "Tất cả" }, ...[1, 6, 12, 24].map((x) => ({ value: String(x), label: `${x} giờ` }))], saved.tam);
  const nhom = select([{ value: "", label: "Tất cả" },
    ...(["co_so", "A0", "A2/A3"] as const).map((g) => ({ value: g, label: groupLabel(g) }))], saved.nhom);
  const meta = h("p", { class: "filters-meta", "aria-live": "polite" });
  const filters = h("div", { class: "filters", role: "search", "aria-label": "Lọc kết quả" },
    field("Tầm dự báo", tam.el, { wrap: tam.wrap }).root, field("Nhóm mô hình", nhom.el, { wrap: nhom.wrap }).root, meta);
  const body = h("div", {});
  ctx.content.replaceChildren(h("p", { class: "sec small muted" },
    "MAE, RMSE tính bằng kWh trên cùng 7.227 giờ của năm 2010 cho mọi mô hình. A0 là cấu hình ban đầu, A2/A3 là sau cải tiến. Mô hình cuối được chọn bằng kiểm định chéo trước khi chạm tập kiểm tra."),
  filters, body);

  let page = saved.trang;
  const render = () => {
    const rows = all.filter((r) => (!tam.el.value || String(r.h) === tam.el.value) && (!nhom.el.value || r.nhom === nhom.el.value));
    store.set("ketQua", { tam: tam.el.value, nhom: nhom.el.value, trang: page });
    meta.textContent = `${int(rows.length)} dòng`;
    if (!rows.length) {
      body.replaceChildren(stateView("filtered", "Không có dòng nào khớp bộ lọc", "Đổi tầm dự báo hoặc nhóm mô hình.",
        { label: "Xóa bộ lọc", onClick: () => { tam.el.value = ""; nhom.el.value = ""; page = 1; render(); } }));
      return;
    }
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    page = Math.min(Math.max(1, page), pages);
    const part = rows.slice((page - 1) * PAGE, page * PAGE);
    const name = (r: DongKetQua) => r.mo_hinh_cuoi
      ? h("span", {}, r.mo_hinh, h("span", { class: "cell-extra" }, status("ok", "Mô hình cuối")))
      : r.mo_hinh;
    const cols: Column<DongKetQua>[] = [
      { key: "m", label: "Mô hình", rowHeader: true, cell: name },
      { key: "g", label: "Nhóm", cell: (r) => groupShort(r.nhom) },
      { key: "h", label: "Tầm", num: true, cell: (r) => `${r.h} giờ` },
      { key: "mae", label: "MAE", num: true, cell: (r) => num(r.MAE) },
      { key: "rmse", label: "RMSE", num: true, cell: (r) => num(r.RMSE) },
      { key: "mape", label: "MAPE (%)", num: true, cell: (r) => num(r.MAPE, 1) },
      { key: "n", label: "Số giờ", num: true, cell: (r) => int(r.so_gio) },
    ];
    const from = (page - 1) * PAGE + 1, to = from + part.length - 1;
    body.replaceChildren(
      adaptiveTable(table("Kết quả trên tập kiểm tra 2010", cols, part),
      list2("Kết quả trên tập kiểm tra 2010", part, (r) => [name(r), `MAE ${num(r.MAE)}`],
        (r) => [`${r.h} giờ`, groupLabel(r.nhom), `RMSE ${num(r.RMSE)}`, `MAPE ${num(r.MAPE, 1)}%`])),
      pagination(page, pages, `${from}–${to} trong ${int(rows.length)} dòng`, (p) => { page = p; render(); }));
  };
  const onFilter = () => { page = 1; render(); };
  tam.el.addEventListener("change", onFilter);
  nhom.el.addEventListener("change", onFilter);
  render();
}
