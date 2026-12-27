// Danh sách: điện năng theo giờ (data/processed/hourly.parquet), lọc theo tháng, phân trang phía máy chủ.
import { api, ApiError } from "../api.js";
import { h } from "../dom.js";
import { dt, int, month, num } from "../fmt.js";
import * as store from "../store.js";
import { adaptiveTable, errorView, field, list2, loading, pagination, select, stateView, status, table } from "../ui.js";
export function pageDuLieu(ctx) {
    const saved = store.get("duLieu") ?? { thang: null, trang: 1 };
    const body = h("div", {});
    const head = h("div", {});
    ctx.content.replaceChildren(head, body);
    let months = [];
    const load = (thang, trang) => {
        body.replaceChildren(loading());
        api.duLieu(thang, trang).then((d) => {
            if (ctx.signal.aborted)
                return;
            store.set("duLieu", { thang: d.thang, trang: d.trang });
            if (!months.length) {
                months = d.cac_thang;
                head.replaceChildren(filters(d));
            }
            draw(d);
        }, (e) => {
            if (ctx.signal.aborted)
                return;
            // Tháng hoặc trang lưu từ lần trước không còn hợp lệ: về tháng mặc định thay vì kẹt ở trang lỗi.
            if (e instanceof ApiError && e.status === 404 && (thang !== null || trang !== 1)) {
                store.set("duLieu", { thang: null, trang: 1 });
                load(null, 1);
                return;
            }
            body.replaceChildren(errorView(e, () => load(thang, trang)));
        });
    };
    const filters = (d) => {
        const sel = select([...months].reverse().map((m) => ({ value: m, label: month(m) })), d.thang);
        sel.el.addEventListener("change", () => load(sel.el.value, 1));
        return h("div", { class: "filters", role: "search", "aria-label": "Lọc dữ liệu" }, field("Tháng", sel.el, { wrap: sel.wrap }).root, h("p", { class: "filters-meta", id: "dl-meta", "aria-live": "polite" }));
    };
    const draw = (d) => {
        const meta = document.getElementById("dl-meta");
        if (meta) {
            meta.textContent = `${int(d.tong_so_dong)} giờ · ${int(d.so_gio_thieu)} giờ thiếu số liệu · ${d.tap === "kiem_tra" ? "tập kiểm tra" : "tập huấn luyện"}`;
        }
        if (!d.dong.length) {
            body.replaceChildren(stateView("empty", "Tháng này chưa có dữ liệu", "Chọn tháng khác."));
            return;
        }
        const kwh = (r) => r.kwh === null ? status("warn", "Thiếu số liệu") : num(r.kwh);
        const cols = [
            { key: "t", label: "Giờ", rowHeader: true, cell: (r) => h("time", { datetime: r.t }, dt(r.t)) },
            { key: "kwh", label: "Điện năng (kWh)", num: true, cell: kwh },
            { key: "s1", label: "Khu bếp", num: true, cell: (r) => num(r.sub1) },
            { key: "s2", label: "Phòng giặt", num: true, cell: (r) => num(r.sub2) },
            { key: "s3", label: "Nước nóng và điều hòa", num: true, cell: (r) => num(r.sub3) },
            { key: "k", label: "Thiết bị khác", num: true, cell: (r) => num(r.khac) },
            { key: "p", label: "Số phút có đo", num: true, cell: (r) => String(r.so_phut) },
        ];
        const from = (d.trang - 1) * 50 + 1, to = from + d.dong.length - 1;
        body.replaceChildren(adaptiveTable(table(`Điện năng theo giờ, tháng ${month(d.thang)}`, cols, d.dong), list2(`Điện năng theo giờ, tháng ${month(d.thang)}`, d.dong, (r) => [dt(r.t), kwh(r)], (r) => [`Bếp ${num(r.sub1)}`, `Giặt ${num(r.sub2)}`, `Nước nóng ${num(r.sub3)}`, `${r.so_phut} phút có đo`])), pagination(d.trang, d.so_trang, `${from}–${to} trong ${int(d.tong_so_dong)} giờ`, (p) => load(d.thang, p)));
    };
    load(saved.thang, saved.trang);
}
