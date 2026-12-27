// Trang bản ghi: kết quả dự báo tại một thời điểm gốc. Trái: biểu đồ và bảng. Phải: thao tác, thuộc tính.

import { api, ApiError, type KetQuaDuBao, type ThongTinMoHinh, type TongQuan } from "../api.js";
import { h } from "../dom.js";
import { addHours, dt, dtShort, num, signed } from "../fmt.js";
import { featLabel } from "../labels.js";
import type { Ctx } from "../main.js";
import * as store from "../store.js";
import { adaptiveTable, disclosure,
  button, errorView, lineChart, list2, loading, note, originPicker, status, table, type Column,
} from "../ui.js";

export function pageDuBao(ctx: Ctx): void {
  const load = () => {
    ctx.content.replaceChildren(loading());
    Promise.all([api.tongQuan(), api.moHinh()]).then(([tq, mh]) => layout(ctx, tq, mh),
      (e) => ctx.content.replaceChildren(errorView(e, load)));
  };
  load();
}

function layout(ctx: Ctx, tq: TongQuan, mh: ThongTinMoHinh): void {
  const main = h("div", { class: "rec-main" });
  const goc = store.get("goc") ?? null;
  const picker = originPicker(tq.goc_nho_nhat, tq.goc_lon_nhat, goc, () => run());
  const runBtn = button("Dự báo", { kind: "primary", type: "submit" });
  const tryLink = h("a", { class: "btn btn-text", href: "/thu-so-lieu" }, "Thử sửa số liệu tại giờ này");
  const form = h("form", { class: "pn-sec", novalidate: true, "aria-labelledby": "pn-goc" },
    h("h2", { class: "pn-title", id: "pn-goc" }, "Thời điểm gốc"), picker.root,
    h("div", { class: "fld-row" }, runBtn, tryLink));
  form.addEventListener("submit", (e) => { e.preventDefault(); run(); });

  const tam = Object.entries(mh.tam_du_bao);
  const train = tam[0]?.[1].khoang_huan_luyen;
  const props = h("dl", { class: "props" },
    h("dt", {}, "Mô hình"), h("dd", {}, `${[...new Set(tam.map(([, v]) => v.mo_hinh))].join(", ")}, một mô hình cho mỗi tầm`),
    h("dt", {}, "Đặc trưng"), h("dd", {}, `Bộ ${mh.bo_dac_trung}, ${mh.dac_trung.length} đặc trưng`),
    h("dt", {}, "Huấn luyện"), h("dd", {}, train ? `Mục tiêu từ ${dt(train[0])} đến ${dt(train[1])}` : "–"),
    h("dt", {}, "MAE kiểm tra"), h("dd", {}, tam.map(([k, v]) => `h = ${k}: ${num(v.chi_so_kiem_tra.MAE)}`).join("; ") + " kWh"));
  const panel = h("aside", { class: "rec-panel on-panel cuon", "aria-label": "Thao tác và thuộc tính" },
    form,
    h("section", { class: "pn-sec", "aria-labelledby": "pn-tt" }, h("h2", { class: "pn-title", id: "pn-tt" }, "Thuộc tính"), props),
    h("section", { class: "pn-sec", id: "pn-dt" }));
  ctx.content.replaceChildren(h("div", { class: "rec" }, main, panel));

  const run = () => {
    const v = picker.value();
    if (!v) { picker.setError("Chọn ngày gốc."); picker.focus(); return; }
    picker.setError(null);
    store.set("goc", v);
    fetchAndDraw(v);
  };

  const fetchAndDraw = (v: string) => {
    main.replaceChildren(loading("Đang dự báo"));
    runBtn.disabled = true;
    api.duBao(v).then((d) => {
      if (ctx.signal.aborted) return;
      drawResult(ctx, main, panel, d);
    }, (e) => {
      if (ctx.signal.aborted) return;
      if (e instanceof ApiError && e.field === "goc") {
        picker.setError(e.message);
        picker.focus();
        main.replaceChildren(emptyMain("Chưa có kết quả", "Sửa thời điểm gốc ở mục Thời điểm gốc rồi bấm Dự báo."));
      } else {
        main.replaceChildren(errorView(e, () => fetchAndDraw(v)));
      }
    }).finally(() => { runBtn.disabled = false; });
  };

  if (goc) fetchAndDraw(goc);
  else {
    ctx.setTitle("Dự báo");
    main.replaceChildren(emptyMain("Chưa chọn thời điểm gốc", "Chọn ngày và giờ ở mục Thời điểm gốc rồi bấm Dự báo."));
  }
}

function emptyMain(title: string, text: string): HTMLElement {
  return h("div", { class: "state" }, h("h2", { class: "state-title" }, title), h("p", { class: "state-text" }, text));
}

type Row = KetQuaDuBao["du_bao"][number];

function drawResult(ctx: Ctx, main: HTMLElement, panel: HTMLElement, d: KetQuaDuBao): void {
  ctx.setTitle(`Dự báo từ ${dt(d.goc)}`);
  const start = addHours(d.goc, -47);
  const chart = lineChart({
    start, hours: 71, origin: d.goc,
    actual: [...d.lich_su, ...d.thuc_te_sau],
    forecast: d.du_bao.map((r) => ({ t: r.thoi_diem, kwh: r.du_bao })),
    label: `Điện năng theo giờ từ ${dt(start)} đến ${dt(addHours(d.goc, 24))}, cùng dự báo ở 4 tầm. Số liệu chi tiết ở bảng bên dưới.`,
  });

  const err = (r: Row) => (r.thuc_te === null ? null : r.thuc_te - r.du_bao);
  const actualCell = (r: Row): string | Node => r.thuc_te === null ? status("muted", "Chưa có số liệu") : num(r.thuc_te);
  const cols: Column<Row>[] = [
    { key: "h", label: "Tầm", rowHeader: true, cell: (r) => `${r.h} giờ` },
    { key: "t", label: "Thời điểm mục tiêu", cell: (r) => h("time", { datetime: r.thoi_diem }, dt(r.thoi_diem)) },
    { key: "p", label: "Dự báo (kWh)", num: true, cell: (r) => num(r.du_bao) },
    { key: "a", label: "Thực tế (kWh)", num: true, cell: actualCell },
    { key: "e", label: "Thực tế − dự báo", num: true, cell: (r) => signed(err(r)) },
    { key: "n", label: "Naive", num: true, cell: (r) => num(r.Naive) },
    { key: "s24", label: "SNaive24", num: true, cell: (r) => num(r.SNaive24) },
    { key: "s168", label: "SNaive168", num: true, cell: (r) => num(r.SNaive168) },
  ];
  const outside = d.du_bao.filter((r) => !r.trong_tap_kiem_tra);
  main.replaceChildren(
    h("section", { class: "sec", "aria-labelledby": "s-chart" },
      h("h2", { class: "sec-title", id: "s-chart" }, "48 giờ trước và 24 giờ sau giờ gốc"), chart),
    h("section", { "aria-labelledby": "s-tbl" },
      h("div", { class: "sec" }, h("h2", { class: "sec-title", id: "s-tbl" }, "Dự báo theo tầm"),
        h("p", { class: "sec-sub small" }, "Naive, SNaive24, SNaive168 là ba mô hình cơ sở của báo cáo, đặt cạnh để so sánh."),
        outside.length ? note(`${outside.length} tầm có mục tiêu nằm ngoài tập mẫu đánh giá của báo cáo (thiếu số liệu thực tế hoặc giá trị quá khứ).`, "warn") : null),
      adaptiveTable(table("Dự báo theo tầm", cols, d.du_bao),
      list2("Dự báo theo tầm", d.du_bao, (r) => [`${r.h} giờ · ${dtShort(r.thoi_diem)}`, `${num(r.du_bao)} kWh`],
        (r) => [h("span", {}, "Thực tế ", actualCell(r)), `Thực tế − dự báo ${signed(err(r))}`, `Naive ${num(r.Naive)}`, `SNaive24 ${num(r.SNaive24)}`, `SNaive168 ${num(r.SNaive168)}`]))));

  const box = panel.querySelector("#pn-dt") as HTMLElement;
  const featRows = Object.entries(d.dac_trung);
  box.replaceChildren(disclosure("Giá trị đặc trưng đầu vào (tầm 1 giờ)",
    h("dl", { class: "props" }, featRows.flatMap(([k, v]) => [h("dt", {}, featLabel(k)), h("dd", {}, num(v))]))));
}
