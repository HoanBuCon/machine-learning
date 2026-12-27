// Form: sửa số liệu của vài giờ gần nhất tại một thời điểm gốc có thật rồi dự báo lại.
// Các giờ trước t − 3 và mọi giá trị khác giữ số liệu thực; máy chủ dựng lại đặc trưng bằng src/features.py.
import { api, ApiError } from "../api.js";
import { h } from "../dom.js";
import { addHours, dt, num, signed } from "../fmt.js";
import * as store from "../store.js";
import { adaptiveTable, button, errorView, list2, field, loading, note, originPicker, stateView, table } from "../ui.js";
const LAGS = ["0", "1", "2", "3"];
const SUB_LAGS = ["0", "1"];
const SUBS = ["sub1_kwh", "sub2_kwh", "sub3_kwh"];
const MAX = 20;
const FORM_ID = "f-so-lieu";
export function pageThuSoLieu(ctx) {
    const load = () => {
        ctx.content.replaceChildren(loading());
        api.tongQuan().then((tq) => layout(ctx, tq), (e) => ctx.content.replaceChildren(errorView(e, load)));
    };
    load();
}
function layout(ctx, tq) {
    const main = h("div", { class: "rec-main" });
    const picker = originPicker(tq.goc_nho_nhat, tq.goc_lon_nhat, store.get("goc") ?? null, () => loadReal());
    const loadBtn = button("Tải số liệu thực", { kind: "secondary", type: "submit" });
    const gocForm = h("form", { class: "pn-sec", novalidate: true, "aria-labelledby": "p-goc" }, h("h2", { class: "pn-title", id: "p-goc" }, "Thời điểm gốc"), picker.root, h("div", {}, loadBtn));
    gocForm.addEventListener("submit", (e) => { e.preventDefault(); loadReal(); });
    const submit = button("Dự báo với số liệu này", { kind: "primary", type: "submit", disabled: true });
    submit.setAttribute("form", FORM_ID);
    const reset = button("Đặt lại số liệu thực", { kind: "text", icon: "reset", disabled: true });
    const result = h("section", { class: "pn-sec", "aria-labelledby": "p-kq" }, h("h2", { class: "pn-title", id: "p-kq" }, "Dự báo"), h("div", { class: "fld-row" }, submit, reset), h("div", { class: "pn-out", "aria-live": "polite" }, h("p", { class: "small muted" }, "Sửa các ô số liệu rồi bấm “Dự báo với số liệu này”.")));
    const panel = h("aside", { class: "rec-panel on-panel cuon", "aria-label": "Thời điểm gốc và dự báo" }, gocForm, result);
    ctx.content.replaceChildren(h("div", { class: "rec" }, main, panel));
    const loadReal = () => {
        const v = picker.value();
        if (!v) {
            picker.setError("Chọn ngày gốc.");
            picker.focus();
            return;
        }
        picker.setError(null);
        store.set("goc", v);
        main.replaceChildren(loading("Đang tải số liệu thực"));
        api.soLieuGoc(v).then((d) => { if (!ctx.signal.aborted)
            drawForm(main, result, d, submit, reset); }, (e) => {
            if (ctx.signal.aborted)
                return;
            if (e instanceof ApiError && e.field === "goc") {
                picker.setError(e.message);
                picker.focus();
                main.replaceChildren(stateView("empty", "Chưa có số liệu", "Sửa thời điểm gốc rồi bấm Tải số liệu thực."));
            }
            else
                main.replaceChildren(errorView(e, loadReal));
        });
    };
    if (store.get("goc"))
        loadReal();
    else
        main.replaceChildren(stateView("empty", "Chưa chọn thời điểm gốc", "Chọn ngày và giờ ở mục Thời điểm gốc rồi bấm Tải số liệu thực. Số liệu thực sẽ được điền sẵn để bạn sửa."));
}
function numberInput(value) {
    return h("input", { class: "inp inp-num", type: "text", inputmode: "decimal", autocomplete: "off",
        value: value === null ? "" : num(value, 3).replace(/\./g, "") });
}
function parseNum(s) {
    const t = s.trim().replace(/\s/g, "").replace(",", ".");
    if (!/^\d+(\.\d+)?$/.test(t))
        return null;
    return Number(t);
}
function drawForm(main, result, d, submit, reset) {
    const fields = new Map();
    const fsets = LAGS.map((k) => {
        const t = addHours(d.goc, -Number(k));
        const head = k === "0" ? "Giờ gốc t" : `Giờ t − ${k}`;
        const children = [];
        const f = field("Điện năng tổng (kWh)", numberInput(d.tong[k] ?? null));
        fields.set(`tong.${k}`, f);
        children.push(f.root);
        if (SUB_LAGS.includes(k)) {
            for (const c of SUBS) {
                const fs = field(`${d.ten_cong_to[c] ?? c} (kWh)`, numberInput(d.phu[c]?.[k] ?? null));
                fields.set(`phu.${c}.${k}`, fs);
                children.push(fs.root);
            }
        }
        return h("fieldset", { class: "hour-col" }, h("legend", {}, head, h("span", { class: "legend-date" }, dt(t))), ...children);
    });
    const [lo, hi] = d.khoang_huan_luyen;
    submit.disabled = false;
    reset.disabled = false;
    const out = result.querySelector(".pn-out");
    out.replaceChildren(h("p", { class: "small muted" }, "Sửa các ô số liệu rồi bấm “Dự báo với số liệu này”."));
    const form = h("form", { class: "form-col", id: FORM_ID, novalidate: true, "aria-labelledby": "f-title" }, h("div", {}, h("h2", { class: "sec-title", id: "f-title" }, `Số liệu đến ${dt(d.goc)}`), h("p", { class: "sec-sub small" }, `Điện năng tổng trong tập huấn luyện nằm trong khoảng ${num(lo)}–${num(hi)} kWh mỗi giờ. Ba công tơ phụ là một phần của điện năng tổng trong cùng giờ.`)), 
    // Mỗi giờ là một cột; hết chỗ thì cột xuống hàng dưới.
    h("div", { class: "hour-grid" }, ...fsets));
    main.replaceChildren(h("div", { class: "sec" }, form));
    reset.onclick = () => {
        for (const [key, f] of fields) {
            const [kind, a, b] = key.split(".");
            const v = kind === "tong" ? d.tong[a ?? ""] : d.phu[a ?? ""]?.[b ?? ""];
            f.control.value = v === null || v === undefined ? "" : num(v, 3).replace(/\./g, "");
            f.setError(null);
        }
    };
    form.addEventListener("submit", (e) => {
        e.preventDefault();
        let firstBad = null;
        const values = new Map();
        for (const [key, f] of fields) {
            const raw = f.control.value;
            const v = parseNum(raw);
            let msg = null;
            if (raw.trim() === "")
                msg = "Nhập giá trị, có thể là 0.";
            else if (v === null)
                msg = "Nhập một số không âm, ví dụ 1,25.";
            else if (v > MAX)
                msg = `Tối đa ${MAX} kWh mỗi giờ.`;
            f.setError(msg);
            if (msg && !firstBad)
                firstBad = f;
            if (v !== null)
                values.set(key, v);
        }
        for (const k of SUB_LAGS) {
            const total = values.get(`tong.${k}`);
            const sum = SUBS.reduce((acc, c) => acc + (values.get(`phu.${c}.${k}`) ?? 0), 0);
            const f = fields.get(`tong.${k}`);
            if (total !== undefined && sum > total + 1e-9 && !f.control.hasAttribute("aria-invalid")) {
                f.setError(`Nhỏ hơn tổng ba công tơ phụ (${num(sum)} kWh).`);
                if (!firstBad)
                    firstBad = f;
            }
        }
        if (firstBad) {
            firstBad.control.focus();
            return;
        }
        const body = { tong: {}, phu: {} };
        for (const [key, v] of values) {
            const [kind, a, b] = key.split(".");
            if (kind === "tong")
                body.tong[a] = String(v);
            else
                (body.phu[a] ??= {})[b] = String(v);
        }
        submit.disabled = true;
        out.replaceChildren(loading("Đang dự báo"));
        api.duBaoTuNhap(d.goc, body).then((r) => drawResult(out, r), (err) => {
            out.replaceChildren();
            if (err instanceof ApiError && err.field && fields.has(err.field)) {
                const f = fields.get(err.field);
                f.setError(err.message);
                f.control.focus();
            }
            else {
                out.append(errorView(err, () => form.requestSubmit()));
            }
        }).finally(() => { submit.disabled = false; });
    });
}
function drawResult(out, r) {
    const rows = r.du_bao_moi.map((m, i) => ({
        h: m.h, t: m.thoi_diem, moi: m.du_bao, goc: r.du_bao_goc[i]?.du_bao ?? NaN, thuc: m.thuc_te,
    }));
    const cols = [
        { key: "h", label: "Tầm", rowHeader: true, cell: (p) => `${p.h} giờ` },
        { key: "g", label: "Gốc", num: true, cell: (p) => num(p.goc) },
        { key: "m", label: "Sau sửa", num: true, cell: (p) => num(p.moi) },
        { key: "c", label: "Chênh", num: true, cell: (p) => signed(p.moi - p.goc) },
    ];
    const cap = "Dự báo với số liệu gốc và sau khi sửa (kWh)";
    out.replaceChildren(adaptiveTable(table(cap, cols, rows, { inPanel: true }), list2(cap, rows, (p) => [`${p.h} giờ`, `Sau sửa ${num(p.moi)}`], (p) => [`Gốc ${num(p.goc)}`, `Chênh ${signed(p.moi - p.goc)}`])));
    if (r.ngoai_khoang_huan_luyen.length) {
        out.append(note(`Có giá trị ngoài khoảng ${num(r.khoang_huan_luyen[0])}–${num(r.khoang_huan_luyen[1])} kWh của tập huấn luyện; dự báo ở vùng này kém tin cậy hơn.`, "warn"));
    }
    out.append(note("Dự báo với số liệu tự nhập chưa được kiểm chứng: sai số trong báo cáo chỉ đo trên số liệu thực năm 2010."));
}
